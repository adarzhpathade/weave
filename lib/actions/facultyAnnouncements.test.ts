import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { createAnnouncement, deleteAnnouncement } from "./facultyAnnouncements";

vi.mock("server-only", () => ({}));

const mockGetSessionFaculty = vi.fn<() => Promise<SessionFaculty | null>>();
vi.mock("@/lib/auth/faculty", () => ({
  getSessionFaculty: () => mockGetSessionFaculty(),
  canTeach: (f: Pick<SessionFaculty, "teaching">, subjectId: string, divisionId: string) =>
    f.teaching.some((cls) => cls.subjectId === subjectId && cls.divisionId === divisionId),
}));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

const scheduledAfterCallbacks: Array<() => void | Promise<void>> = [];
const mockAfter = vi.fn((cb: () => void | Promise<void>) => {
  scheduledAfterCallbacks.push(cb);
});
vi.mock("next/server", () => ({
  after: (cb: () => void | Promise<void>) => mockAfter(cb),
}));

const mockNotifyAnnouncement = vi.fn();
vi.mock("@/lib/push/announcements", () => ({
  notifyAnnouncement: (...args: unknown[]) => mockNotifyAnnouncement(...args),
}));

const mockInsertValues = vi.fn();
const mockInsertReturning = vi.fn();
const mockInsert = vi.fn(() => ({
  values: (rows: unknown) => {
    mockInsertValues(rows);
    return {
      returning: () => mockInsertReturning(),
    };
  },
}));

const mockDeleteWhere = vi.fn();
const mockDeleteReturning = vi.fn();
const mockDelete = vi.fn(() => ({
  where: (cond: unknown) => {
    mockDeleteWhere(cond);
    return {
      returning: () => mockDeleteReturning(),
    };
  },
}));

vi.mock("@/lib/db", () => ({
  db: {
    insert: () => mockInsert(),
    delete: () => mockDelete(),
  },
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const SUBJECT_CN = "22222222-2222-4222-8222-222222222222";
const SUBJECT_OS = "22222222-2222-4222-8222-222222222223";
const DIV_CSIT_1 = "33333333-3333-4333-8333-333333333331";
const DIV_CSIT_2 = "33333333-3333-4333-8333-333333333332";
const DIV_CY = "33333333-3333-4333-8333-333333333333";
const ANN_1 = "44444444-4444-4444-8444-444444444441";
const ANN_2 = "44444444-4444-4444-8444-444444444442";

const FACULTY: SessionFaculty = {
  userId: USER_ID,
  name: "Prof. Sharma",
  email: "sharma@college.edu",
  teaching: [
    {
      subjectId: SUBJECT_CN,
      subjectCode: "CSIT-501",
      subjectName: "Computer Networking",
      subjectShort: "CN",
      colorIndex: 1,
      divisionId: DIV_CSIT_1,
      divisionName: "CSIT-1",
      programCode: "CSIT",
      semester: 5,
    },
    {
      subjectId: SUBJECT_CN,
      subjectCode: "CSIT-501",
      subjectName: "Computer Networking",
      subjectShort: "CN",
      colorIndex: 1,
      divisionId: DIV_CSIT_2,
      divisionName: "CSIT-2",
      programCode: "CSIT",
      semester: 5,
    },
  ],
};

describe("facultyAnnouncements actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    scheduledAfterCallbacks.length = 0;
  });

  describe("createAnnouncement", () => {
    it("refuses unauthenticated calls", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "exam",
        title: "Class test moved",
        body: "Moved to Friday.",
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("refuses when the class is not taught by the faculty member", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_OS,
        divisionIds: [DIV_CSIT_1],
        kind: "class",
        title: "Extra lecture",
        body: "Room 302.",
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("refuses when one of two divisions is not taught by the faculty member", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1, DIV_CY],
        kind: "exam",
        title: "Midterm syllabus",
        body: "Units 1 to 3.",
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("refuses a bad kind", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const badInput = {
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "assignment" as unknown as "exam" | "class" | "material",
        title: "Valid title",
        body: "Body text",
      };

      const res = await createAnnouncement(badInput);

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("refuses a short title", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "material",
        title: "Hi",
        body: "Slides uploaded.",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("refuses duplicate divisions", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1, DIV_CSIT_1],
        kind: "class",
        title: "Lab timing update",
        body: "Starts at 2 PM.",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("inserts one row per division in a single insert, revalidates, and schedules push", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockInsertReturning.mockResolvedValueOnce([{ id: ANN_1 }, { id: ANN_2 }]);
      mockNotifyAnnouncement.mockResolvedValueOnce({ sent: 10, failed: 0 });

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1, DIV_CSIT_2],
        kind: "exam",
        title: "  Class test moved  ",
        body: "  Moved to Friday 10 AM.  ",
      });

      expect(res).toEqual({ ok: true, data: { count: 2 } });
      expect(mockInsert).toHaveBeenCalledTimes(1);
      expect(mockInsertValues).toHaveBeenCalledWith([
        {
          authorUserId: USER_ID,
          divisionId: DIV_CSIT_1,
          subjectId: SUBJECT_CN,
          kind: "exam",
          title: "Class test moved",
          body: "Moved to Friday 10 AM.",
        },
        {
          authorUserId: USER_ID,
          divisionId: DIV_CSIT_2,
          subjectId: SUBJECT_CN,
          kind: "exam",
          title: "Class test moved",
          body: "Moved to Friday 10 AM.",
        },
      ]);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/home");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty", "layout");
      expect(mockAfter).toHaveBeenCalledTimes(1);

      // Run the scheduled after callback
      await scheduledAfterCallbacks[0]?.();
      expect(mockNotifyAnnouncement).toHaveBeenCalledWith([ANN_1, ANN_2]);
    });

    it("still returns ok when push notification fails", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockInsertReturning.mockResolvedValueOnce([{ id: ANN_1 }]);
      mockNotifyAnnouncement.mockRejectedValueOnce(new Error("VAPID failed"));

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "class",
        title: "Room changed",
        body: "Meet in Lab 2.",
      });

      expect(res).toEqual({ ok: true, data: { count: 1 } });
      await expect(scheduledAfterCallbacks[0]?.()).resolves.toBeUndefined();
      expect(errorSpy).toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  describe("deleteAnnouncement", () => {
    it("refuses unauthenticated calls", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);

      const res = await deleteAnnouncement(ANN_1);

      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it("returns NOT_FOUND when attempting to delete an announcement owned by someone else", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([]);

      const res = await deleteAnnouncement(ANN_1);

      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Announcement not found." },
      });
      expect(mockDelete).toHaveBeenCalledTimes(1);
      expect(mockDeleteWhere).toHaveBeenCalledTimes(1);
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("deletes own announcement and revalidates paths", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([{ id: ANN_1 }]);

      const res = await deleteAnnouncement(ANN_1);

      expect(res).toEqual({ ok: true, data: null });
      expect(mockDelete).toHaveBeenCalledTimes(1);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/home");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty", "layout");
    });
  });
});
