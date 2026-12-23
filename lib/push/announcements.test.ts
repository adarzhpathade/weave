import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildAnnouncementPushPayload, notifyAnnouncement } from "./announcements";

vi.mock("server-only", () => ({}));

let nextRecipientRows: unknown = [];
let shouldRejectQuery = false;

function createThenableQuery(rows: unknown, reject: boolean) {
  const query = {
    from: vi.fn(() => query),
    leftJoin: vi.fn(() => query),
    innerJoin: vi.fn(() => query),
    where: vi.fn(() => query),
    then: (
      onFulfilled: (value: unknown) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) =>
      (reject ? Promise.reject(new Error("DB connection error")) : Promise.resolve(rows)).then(
        onFulfilled,
        onRejected,
      ),
  };
  return query;
}

const mockSelectDistinct = vi.fn(() => createThenableQuery(nextRecipientRows, shouldRejectQuery));

vi.mock("@/lib/db", () => ({
  db: {
    selectDistinct: () => mockSelectDistinct(),
  },
}));

vi.mock("@/lib/db/schema", () => ({
  announcements: {
    id: "a.id",
    title: "a.title",
    body: "a.body",
    subjectId: "a.subjectId",
    divisionId: "a.divisionId",
  },
  divisions: { id: "d.id" },
  pushSubscriptions: { userId: "ps.userId" },
  students: { id: "s.id", userId: "s.userId", divisionId: "s.divisionId", status: "s.status" },
  subjects: { id: "sub.id", shortName: "sub.shortName" },
}));

vi.mock("@/lib/db/queries/faculty/shared", () => ({
  takesSubject: vi.fn(() => "takes_subject_sql"),
}));

const mockSendPushToStudent = vi.fn();
vi.mock("./send", () => ({
  sendPushToStudent: (...args: unknown[]) => mockSendPushToStudent(...args),
}));

const ANN_1 = "11111111-1111-4111-8111-111111111111";

describe("announcement push notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nextRecipientRows = [];
    shouldRejectQuery = false;
  });

  describe("buildAnnouncementPushPayload", () => {
    it("formats title with subjectShort, url /home, and announcement tag", () => {
      const payload = buildAnnouncementPushPayload({
        id: ANN_1,
        title: "Class test moved",
        body: "Moved to Friday 10 AM in Lab 3.",
        subjectShort: "CN",
      });

      expect(payload).toEqual({
        title: "CN · Class test moved",
        body: "Moved to Friday 10 AM in Lab 3.",
        url: "/home",
        tag: `announcement-${ANN_1}`,
      });
    });

    it("truncates long bodies to ~120 characters and collapses whitespace", () => {
      const longBody = "Please bring your printed lab manuals.\n\n" + "word ".repeat(40);
      const payload = buildAnnouncementPushPayload({
        id: ANN_1,
        title: "Lab instructions",
        body: longBody,
        subjectShort: "OS",
      });

      expect(payload.body.length).toBeLessThanOrEqual(120);
      expect(payload.body.endsWith("…")).toBe(true);
      expect(payload.body).not.toContain("\n");
    });

    it("omits subject prefix when subjectShort is null", () => {
      const payload = buildAnnouncementPushPayload({
        id: ANN_1,
        title: "Department seminar",
        body: "",
        subjectShort: null,
      });

      expect(payload).toEqual({
        title: "Department seminar",
        body: "",
        url: "/home",
        tag: `announcement-${ANN_1}`,
      });
    });
  });

  describe("notifyAnnouncement", () => {
    it("returns zeros without querying when ids is empty", async () => {
      const result = await notifyAnnouncement([]);

      expect(result).toEqual({ sent: 0, failed: 0 });
      expect(mockSelectDistinct).not.toHaveBeenCalled();
      expect(mockSendPushToStudent).not.toHaveBeenCalled();
    });

    it("sends to recipients in parallel groups of 5", async () => {
      const recipients = Array.from({ length: 12 }, (_, idx) => ({
        announcementId: ANN_1,
        title: "Class test moved",
        body: "Moved to Friday.",
        subjectShort: "CN",
        studentId: `student-${idx + 1}`,
      }));
      nextRecipientRows = recipients;

      let inFlight = 0;
      let maxInFlight = 0;
      mockSendPushToStudent.mockImplementation(async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 5));
        inFlight -= 1;
        return { sent: 1, failed: 0 };
      });

      const result = await notifyAnnouncement([ANN_1]);

      expect(mockSelectDistinct).toHaveBeenCalledTimes(1);
      expect(mockSendPushToStudent).toHaveBeenCalledTimes(12);
      expect(maxInFlight).toBeLessThanOrEqual(5);
      expect(maxInFlight).toBeGreaterThan(1);
      expect(result).toEqual({ sent: 12, failed: 0 });
      expect(mockSendPushToStudent).toHaveBeenCalledWith("student-1", {
        title: "CN · Class test moved",
        body: "Moved to Friday.",
        url: "/home",
        tag: `announcement-${ANN_1}`,
      });
    });

    it("logs failures and never throws when sendPushToStudent fails or rejects", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      nextRecipientRows = [
        {
          announcementId: ANN_1,
          title: "Class test moved",
          body: "Check syllabus.",
          subjectShort: "CN",
          studentId: "s1",
        },
        {
          announcementId: ANN_1,
          title: "Class test moved",
          body: "Check syllabus.",
          subjectShort: "CN",
          studentId: "s2",
        },
        {
          announcementId: ANN_1,
          title: "Class test moved",
          body: "Check syllabus.",
          subjectShort: "CN",
          studentId: "s3",
        },
      ];

      mockSendPushToStudent
        .mockResolvedValueOnce({ sent: 1, failed: 0 })
        .mockResolvedValueOnce({ sent: 0, failed: 1 })
        .mockRejectedValueOnce(new Error("Unexpected push crash"));

      const result = await notifyAnnouncement([ANN_1]);

      expect(result).toEqual({ sent: 1, failed: 2 });
      expect(errorSpy).toHaveBeenCalledTimes(2);
      errorSpy.mockRestore();
    });

    it("logs and returns zeros without throwing if the DB query fails", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      shouldRejectQuery = true;

      const result = await notifyAnnouncement([ANN_1]);

      expect(result).toEqual({ sent: 0, failed: 0 });
      expect(errorSpy).toHaveBeenCalledTimes(1);
      errorSpy.mockRestore();
    });
  });
});
