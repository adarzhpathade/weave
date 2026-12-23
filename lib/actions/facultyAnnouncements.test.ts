import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { MAX_PDF_BYTES } from "@/lib/storage/validation";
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

const mockPresignUrl = vi.fn(({ method, key }: { method: string; key: string }) => {
  return `https://storage.test/${method.toLowerCase()}/${key}`;
});
vi.mock("@/lib/storage/presign", () => ({
  presignUrl: (input: { method: string; key: string }) => mockPresignUrl(input),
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

const mockSelectLimit = vi.fn();
const mockSelect = vi.fn(() => ({
  from: () => ({
    where: () => ({
      limit: () => mockSelectLimit(),
    }),
  }),
}));

vi.mock("@/lib/db", () => ({
  db: {
    insert: () => mockInsert(),
    delete: () => mockDelete(),
    select: () => mockSelect(),
  },
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "99999999-9999-4999-8999-999999999999";
const FILE_UUID = "55555555-5555-4555-8555-555555555555";
const VALID_FILE_KEY = `announcements/${USER_ID}/${FILE_UUID}/Unit-3-Slides.pdf`;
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

  afterEach(() => {
    vi.unstubAllGlobals();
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

    it("refuses a fileKey with another teacher's prefix without calling storage", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "material",
        title: "Unit 3 slides",
        body: "Review before class.",
        fileKey: `announcements/${OTHER_USER_ID}/${FILE_UUID}/Unit-3-Slides.pdf`,
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code: "BAD_FILE",
          message: "That file isn't a PDF we can use. Choose another one.",
        },
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("refuses a fileKey with .. traversal or non-.pdf suffix", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValue(FACULTY);

      for (const badKey of [
        `announcements/${USER_ID}/../${OTHER_USER_ID}/slides.pdf`,
        `announcements/${USER_ID}/${FILE_UUID}/slides..pdf`,
        `announcements/${USER_ID}/${FILE_UUID}/slides.txt`,
      ]) {
        const res = await createAnnouncement({
          subjectId: SUBJECT_CN,
          divisionIds: [DIV_CSIT_1],
          kind: "material",
          title: "Unit 3 slides",
          body: "",
          fileKey: badKey,
        });
        expect(res).toEqual({
          ok: false,
          error: {
            code: "BAD_FILE",
            message: "That file isn't a PDF we can use. Choose another one.",
          },
        });
      }

      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("deletes and refuses a fake PDF whose first 5 bytes are not %PDF-", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, { status: 200, headers: { "content-length": "1024" } }),
        )
        .mockResolvedValueOnce(new Response("<html>fake</html>", { status: 206 }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "material",
        title: "Unit 3 slides",
        body: "See attached.",
        fileKey: VALID_FILE_KEY,
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code: "BAD_FILE",
          message: "That file isn't a PDF we can use. Choose another one.",
        },
      });
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "HEAD" });
      expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
        method: "GET",
        headers: { Range: "bytes=0-4" },
      });
      expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: "DELETE" });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("deletes and refuses an uploaded object exceeding 20 MB", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, {
            status: 200,
            headers: { "content-length": String(MAX_PDF_BYTES + 1) },
          }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "material",
        title: "Too large PDF",
        body: "",
        fileKey: VALID_FILE_KEY,
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code: "BAD_FILE",
          message: "That file isn't a PDF we can use. Choose another one.",
        },
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: "DELETE" });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("keeps the uploaded file and returns FILE_CHECK_FAILED when ranged GET fails or throws", async () => {
      for (const secondCall of [
        () => Promise.resolve(new Response(null, { status: 503 })),
        () => Promise.reject(new Error("socket hang up")),
      ]) {
        const fetchMock = vi
          .fn()
          .mockResolvedValueOnce(
            new Response(null, { status: 200, headers: { "content-length": "4096" } }),
          )
          .mockImplementationOnce(secondCall);
        vi.stubGlobal("fetch", fetchMock);
        mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

        const res = await createAnnouncement({
          subjectId: SUBJECT_CN,
          divisionIds: [DIV_CSIT_1],
          kind: "material",
          title: "Unit 3 slides",
          body: "See attached.",
          fileKey: VALID_FILE_KEY,
        });

        expect(res).toEqual({
          ok: false,
          error: {
            code: "FILE_CHECK_FAILED",
            message: "Couldn't check the file right now. Please try again.",
          },
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "HEAD" });
        expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
          method: "GET",
          headers: { Range: "bytes=0-4" },
        });
        expect(mockInsert).not.toHaveBeenCalled();
      }
    });

    it("keeps the uploaded file and returns FILE_CHECK_FAILED when HEAD fails", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 500 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1],
        kind: "material",
        title: "Unit 3 slides",
        body: "See attached.",
        fileKey: VALID_FILE_KEY,
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code: "FILE_CHECK_FAILED",
          message: "Couldn't check the file right now. Please try again.",
        },
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it("verifies a real PDF and shares fileKey across all division rows", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, { status: 200, headers: { "content-length": "4096" } }),
        )
        .mockResolvedValueOnce(new Response("%PDF-", { status: 206 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockInsertReturning.mockResolvedValueOnce([{ id: ANN_1 }, { id: ANN_2 }]);

      const res = await createAnnouncement({
        subjectId: SUBJECT_CN,
        divisionIds: [DIV_CSIT_1, DIV_CSIT_2],
        kind: "material",
        title: "Unit 3 slides",
        body: "Read before Monday.",
        fileKey: VALID_FILE_KEY,
      });

      expect(res).toEqual({ ok: true, data: { count: 2 } });
      expect(mockInsertValues).toHaveBeenCalledWith([
        {
          authorUserId: USER_ID,
          divisionId: DIV_CSIT_1,
          subjectId: SUBJECT_CN,
          kind: "material",
          title: "Unit 3 slides",
          body: "Read before Monday.",
          fileKey: VALID_FILE_KEY,
        },
        {
          authorUserId: USER_ID,
          divisionId: DIV_CSIT_2,
          subjectId: SUBJECT_CN,
          kind: "material",
          title: "Unit 3 slides",
          body: "Read before Monday.",
          fileKey: VALID_FILE_KEY,
        },
      ]);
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
      mockDeleteReturning.mockResolvedValueOnce([{ id: ANN_1, fileKey: null }]);

      const res = await deleteAnnouncement(ANN_1);

      expect(res).toEqual({ ok: true, data: null });
      expect(mockDelete).toHaveBeenCalledTimes(1);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/home");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty", "layout");
    });

    it("deletes the stored object when no other row references the teacher's fileKey", async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([{ id: ANN_1, fileKey: VALID_FILE_KEY }]);
      mockSelectLimit.mockResolvedValueOnce([]);

      const res = await deleteAnnouncement(ANN_1);

      expect(res).toEqual({ ok: true, data: null });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "DELETE" });
    });

    it("keeps the stored object when another division row still uses the same fileKey", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([{ id: ANN_1, fileKey: VALID_FILE_KEY }]);
      mockSelectLimit.mockResolvedValueOnce([{ id: ANN_2 }]);

      const res = await deleteAnnouncement(ANN_1);

      expect(res).toEqual({ ok: true, data: null });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("does not delete demo or non-owned keys and hides storage cleanup errors", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 500 }));
      vi.stubGlobal("fetch", fetchMock);

      // Demo key does not match teacher's pattern -> skipped
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([
        { id: ANN_1, fileKey: "materials/csit-502/unit-4-virtual-memory-sheet.pdf" },
      ]);
      const demoRes = await deleteAnnouncement(ANN_1);
      expect(demoRes).toEqual({ ok: true, data: null });
      expect(fetchMock).not.toHaveBeenCalled();

      // Own key where DELETE fails -> logged, still returns ok
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([{ id: ANN_2, fileKey: VALID_FILE_KEY }]);
      mockSelectLimit.mockResolvedValueOnce([]);
      const ownRes = await deleteAnnouncement(ANN_2);
      expect(ownRes).toEqual({ ok: true, data: null });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });
});
