import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { isValidMaterialFileKey, MAX_PDF_BYTES } from "@/lib/storage/validation";
import {
  createMaterial,
  createMaterialUploadUrl,
  deleteMaterial,
  retryMaterial,
  updateMaterial,
} from "./facultyMaterials";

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

const mockProcessResource = vi.fn<(id: string) => Promise<void>>();
vi.mock("@/lib/ai/rag/ingest", () => ({
  STALE_PROCESSING_MS: 10 * 60 * 1000,
  processResource: (id: string) => mockProcessResource(id),
}));

const mockPresignUrl = vi.fn(({ method, key }: { method: string; key: string }) => {
  return `https://storage.test/${method.toLowerCase()}/${key}`;
});
vi.mock("@/lib/storage/presign", () => ({
  presignUrl: (input: { method: string; key: string }) => mockPresignUrl(input),
}));

const mockSelectLimit = vi.fn();
const mockSelect = vi.fn(() => ({
  from: () => ({
    where: () => ({
      limit: () => mockSelectLimit(),
    }),
  }),
}));

const mockInsertValuesCalls: unknown[] = [];
const mockInsert = vi.fn(() => ({
  values: (rows: unknown) => {
    mockInsertValuesCalls.push(rows);
    return { kind: "insert", rows };
  },
}));

const mockUpdateSetCalls: unknown[] = [];
const mockUpdateWhereCalls: unknown[] = [];
const mockUpdateReturning = vi.fn();
const mockUpdate = vi.fn(() => ({
  set: (values: unknown) => {
    mockUpdateSetCalls.push(values);
    return {
      where: (cond: unknown) => {
        mockUpdateWhereCalls.push(cond);
        return {
          kind: "update",
          values,
          returning: () => mockUpdateReturning(),
        };
      },
    };
  },
}));

const mockDeleteWhereCalls: unknown[] = [];
const mockDeleteReturning = vi.fn();
const mockDelete = vi.fn(() => ({
  where: (cond: unknown) => {
    mockDeleteWhereCalls.push(cond);
    return {
      kind: "delete",
      returning: () => mockDeleteReturning(),
    };
  },
}));

const mockBatch = vi.fn(async (statements: unknown[]) => statements);

vi.mock("@/lib/db", () => ({
  db: {
    select: () => mockSelect(),
    insert: () => mockInsert(),
    update: () => mockUpdate(),
    delete: () => mockDelete(),
    batch: (statements: unknown[]) => mockBatch(statements),
  },
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "99999999-9999-4999-8999-999999999999";
const FILE_UUID = "55555555-5555-4555-8555-555555555555";
const VALID_FILE_KEY = `materials/${USER_ID}/${FILE_UUID}/Unit-2-Notes.pdf`;
const SUBJECT_CN = "22222222-2222-4222-8222-222222222222";
const SUBJECT_OS = "22222222-2222-4222-8222-222222222223";
const UNIT_2 = "66666666-6666-4666-8666-666666666662";
const DIV_CSIT_1 = "33333333-3333-4333-8333-333333333331";
const DIV_CSIT_2 = "33333333-3333-4333-8333-333333333332";
const DIV_CY = "33333333-3333-4333-8333-333333333333";
const RES_1 = "77777777-7777-4777-8777-777777777771";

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

describe("facultyMaterials actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    scheduledAfterCallbacks.length = 0;
    mockInsertValuesCalls.length = 0;
    mockUpdateSetCalls.length = 0;
    mockUpdateWhereCalls.length = 0;
    mockDeleteWhereCalls.length = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("createMaterialUploadUrl", () => {
    it("refuses unauthenticated calls", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);

      const res = await createMaterialUploadUrl({ fileName: "notes.pdf", size: 1024 });

      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });
      expect(mockPresignUrl).not.toHaveBeenCalled();
    });

    it("refuses non-PDF files and invalid sizes", async () => {
      mockGetSessionFaculty.mockResolvedValue(FACULTY);

      const nonPdf = await createMaterialUploadUrl({ fileName: "notes.docx", size: 1024 });
      expect(nonPdf.ok).toBe(false);
      if (!nonPdf.ok) {
        expect(nonPdf.error.code).toBe("NOT_A_PDF");
      }

      const empty = await createMaterialUploadUrl({ fileName: "notes.pdf", size: 0 });
      expect(empty.ok).toBe(false);
      if (!empty.ok) {
        expect(empty.error.code).toBe("INVALID_SIZE");
      }

      const tooLarge = await createMaterialUploadUrl({
        fileName: "notes.pdf",
        size: MAX_PDF_BYTES + 1,
      });
      expect(tooLarge.ok).toBe(false);
      if (!tooLarge.ok) {
        expect(tooLarge.error.code).toBe("FILE_TOO_LARGE");
      }

      expect(mockPresignUrl).not.toHaveBeenCalled();
    });

    it("returns a 5-minute presigned PUT URL under materials/<userId>/", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

      const res = await createMaterialUploadUrl({ fileName: "Unit 2 Notes.pdf", size: 4096 });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(isValidMaterialFileKey(res.data.fileKey, USER_ID)).toBe(true);
        expect(res.data.fileKey.endsWith("/Unit-2-Notes.pdf")).toBe(true);
        expect(mockPresignUrl).toHaveBeenCalledWith({
          method: "PUT",
          key: res.data.fileKey,
          expiresInSeconds: 300,
        });
      }
    });
  });

  describe("createMaterial", () => {
    it("refuses unauthenticated calls", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);

      const res = await createMaterial({
        title: "Unit 2 Notes",
        subjectId: SUBJECT_CN,
        unitId: UNIT_2,
        divisionIds: [DIV_CSIT_1],
        fileKey: VALID_FILE_KEY,
        fileName: "Unit 2 Notes.pdf",
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });
      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("refuses when not teaching the subject or any selected division", async () => {
      mockGetSessionFaculty.mockResolvedValue(FACULTY);

      const wrongSubject = await createMaterial({
        title: "OS Notes",
        subjectId: SUBJECT_OS,
        unitId: null,
        divisionIds: [DIV_CSIT_1],
        fileKey: VALID_FILE_KEY,
        fileName: "OS.pdf",
      });
      expect(wrongSubject).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });

      const oneWrongDiv = await createMaterial({
        title: "CN Notes",
        subjectId: SUBJECT_CN,
        unitId: null,
        divisionIds: [DIV_CSIT_1, DIV_CY],
        fileKey: VALID_FILE_KEY,
        fileName: "CN.pdf",
      });
      expect(oneWrongDiv).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });

      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("refuses a foreign fileKey or announcement prefix without touching storage", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValue(FACULTY);

      for (const badKey of [
        `materials/${OTHER_USER_ID}/${FILE_UUID}/Unit-2-Notes.pdf`,
        `announcements/${USER_ID}/${FILE_UUID}/Unit-2-Notes.pdf`,
        `materials/${USER_ID}/../${FILE_UUID}/Unit-2-Notes.pdf`,
      ]) {
        const res = await createMaterial({
          title: "CN Notes",
          subjectId: SUBJECT_CN,
          unitId: null,
          divisionIds: [DIV_CSIT_1],
          fileKey: badKey,
          fileName: "Unit 2 Notes.pdf",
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
      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("refuses when unitId does not belong to the subject", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockSelectLimit.mockResolvedValueOnce([]);

      const res = await createMaterial({
        title: "CN Notes",
        subjectId: SUBJECT_CN,
        unitId: UNIT_2,
        divisionIds: [DIV_CSIT_1],
        fileKey: VALID_FILE_KEY,
        fileName: "Unit 2 Notes.pdf",
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Selected unit does not belong to this subject.",
        },
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("deletes rejected non-PDF uploads and refuses creation", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, { status: 200, headers: { "content-length": "2048" } }),
        )
        .mockResolvedValueOnce(new Response("<html>not-pdf</html>", { status: 206 }))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockSelectLimit.mockResolvedValueOnce([{ id: UNIT_2 }]);

      const res = await createMaterial({
        title: "CN Notes",
        subjectId: SUBJECT_CN,
        unitId: UNIT_2,
        divisionIds: [DIV_CSIT_1],
        fileKey: VALID_FILE_KEY,
        fileName: "Unit 2 Notes.pdf",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("BAD_FILE");
      }
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: "DELETE" });
      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("verifies PDF, batches resource + divisions, revalidates, and schedules processResource", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(null, { status: 200, headers: { "content-length": "8192" } }),
        )
        .mockResolvedValueOnce(new Response("%PDF-", { status: 206 }));
      vi.stubGlobal("fetch", fetchMock);
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockSelectLimit.mockResolvedValueOnce([{ id: UNIT_2 }]);
      mockProcessResource.mockResolvedValueOnce();

      const res = await createMaterial({
        title: "  Unit 2 Data Link Notes  ",
        subjectId: SUBJECT_CN,
        unitId: UNIT_2,
        divisionIds: [DIV_CSIT_1, DIV_CSIT_2],
        fileKey: VALID_FILE_KEY,
        fileName: "Unit 2 Notes.pdf",
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.id).toMatch(/^[0-9a-f-]{36}$/i);
        expect(mockBatch).toHaveBeenCalledTimes(1);
        expect(mockInsertValuesCalls[0]).toMatchObject({
          id: res.data.id,
          subjectId: SUBJECT_CN,
          unitId: UNIT_2,
          uploadedBy: USER_ID,
          title: "Unit 2 Data Link Notes",
          fileKey: VALID_FILE_KEY,
          fileName: "Unit 2 Notes.pdf",
          sizeBytes: 8192,
          status: "processing",
        });
        expect(mockInsertValuesCalls[1]).toEqual([
          expect.objectContaining({ resourceId: res.data.id, divisionId: DIV_CSIT_1 }),
          expect.objectContaining({ resourceId: res.data.id, divisionId: DIV_CSIT_2 }),
        ]);
        expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty/materials");
        expect(mockRevalidatePath).toHaveBeenCalledWith("/materials");
        expect(mockAfter).toHaveBeenCalledTimes(1);

        await scheduledAfterCallbacks[0]?.();
        expect(mockProcessResource).toHaveBeenCalledWith(res.data.id);
      }
    });
  });

  describe("updateMaterial", () => {
    it("refuses unauthenticated calls", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);

      const res = await updateMaterial({
        id: RES_1,
        title: "Updated title",
        unitId: null,
        divisionIds: [DIV_CSIT_1],
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });
    });

    it("returns NOT_FOUND when material is missing or uploaded by someone else", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockSelectLimit.mockResolvedValueOnce([]);

      const res = await updateMaterial({
        id: RES_1,
        title: "Updated title",
        unitId: null,
        divisionIds: [DIV_CSIT_1],
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Material not found." },
      });
      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("refuses updating with a division not taught or wrong unit", async () => {
      mockGetSessionFaculty.mockResolvedValue(FACULTY);
      mockSelectLimit.mockResolvedValueOnce([{ id: RES_1, subjectId: SUBJECT_CN }]);

      const badDiv = await updateMaterial({
        id: RES_1,
        title: "Updated title",
        unitId: null,
        divisionIds: [DIV_CSIT_1, DIV_CY],
      });
      expect(badDiv).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });

      mockSelectLimit
        .mockResolvedValueOnce([{ id: RES_1, subjectId: SUBJECT_CN }])
        .mockResolvedValueOnce([]);

      const badUnit = await updateMaterial({
        id: RES_1,
        title: "Updated title",
        unitId: UNIT_2,
        divisionIds: [DIV_CSIT_1],
      });
      expect(badUnit).toEqual({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Selected unit does not belong to this subject.",
        },
      });
      expect(mockBatch).not.toHaveBeenCalled();
    });

    it("updates resource and replaces divisions in one batch", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockSelectLimit
        .mockResolvedValueOnce([{ id: RES_1, subjectId: SUBJECT_CN }])
        .mockResolvedValueOnce([{ id: UNIT_2 }]);

      const res = await updateMaterial({
        id: RES_1,
        title: "  Updated Notes  ",
        unitId: UNIT_2,
        divisionIds: [DIV_CSIT_2],
      });

      expect(res).toEqual({ ok: true, data: null });
      expect(mockBatch).toHaveBeenCalledTimes(1);
      expect(mockUpdateSetCalls[0]).toMatchObject({
        title: "Updated Notes",
        unitId: UNIT_2,
      });
      expect(mockInsertValuesCalls[0]).toEqual([
        expect.objectContaining({ resourceId: RES_1, divisionId: DIV_CSIT_2 }),
      ]);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty/materials");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/materials");
    });
  });

  describe("retryMaterial", () => {
    it("refuses unauthenticated calls", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);

      const res = await retryMaterial({ id: RES_1 });

      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });
    });

    it("returns NOT_FOUND when not owned or missing, and CANNOT_RETRY when fresh processing or ready", async () => {
      mockGetSessionFaculty.mockResolvedValue(FACULTY);

      mockUpdateReturning.mockResolvedValueOnce([]);
      mockSelectLimit.mockResolvedValueOnce([]);
      const missing = await retryMaterial({ id: RES_1 });
      expect(missing).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Material not found." },
      });

      mockUpdateReturning.mockResolvedValueOnce([]);
      mockSelectLimit.mockResolvedValueOnce([{ status: "ready" }]);
      const ready = await retryMaterial({ id: RES_1 });
      expect(ready).toEqual({
        ok: false,
        error: { code: "CANNOT_RETRY", message: "This material is already ready." },
      });

      mockUpdateReturning.mockResolvedValueOnce([]);
      mockSelectLimit.mockResolvedValueOnce([{ status: "processing" }]);
      const freshProcessing = await retryMaterial({ id: RES_1 });
      expect(freshProcessing).toEqual({
        ok: false,
        error: { code: "CANNOT_RETRY", message: "This material is still being processed." },
      });
      expect(mockAfter).not.toHaveBeenCalled();
    });

    it("resets status, revalidates, and schedules processResource on eligible retry", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockUpdateReturning.mockResolvedValueOnce([{ id: RES_1 }]);
      mockProcessResource.mockResolvedValueOnce();

      const res = await retryMaterial({ id: RES_1 });

      expect(res).toEqual({ ok: true, data: null });
      expect(mockUpdateSetCalls[0]).toMatchObject({
        status: "processing",
        errorCode: null,
        processingStartedAt: null,
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty/materials");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/materials");
      expect(mockAfter).toHaveBeenCalledTimes(1);

      await scheduledAfterCallbacks[0]?.();
      expect(mockProcessResource).toHaveBeenCalledWith(RES_1);
    });
  });

  describe("deleteMaterial", () => {
    it("refuses unauthenticated calls and foreign materials", async () => {
      mockGetSessionFaculty.mockResolvedValueOnce(null);
      const unauth = await deleteMaterial({ id: RES_1 });
      expect(unauth).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      });

      mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([]);
      const foreign = await deleteMaterial({ id: RES_1 });
      expect(foreign).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Material not found." },
      });
      expect(mockDeleteWhereCalls).toHaveLength(1);
    });

    it("deletes DB row first, deletes stored file, and hides failed storage deletes", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(new Response(null, { status: 500 }));
      vi.stubGlobal("fetch", fetchMock);

      mockGetSessionFaculty.mockResolvedValue(FACULTY);
      mockDeleteReturning.mockResolvedValueOnce([{ id: RES_1, fileKey: VALID_FILE_KEY }]);

      const okRes = await deleteMaterial({ id: RES_1 });
      expect(okRes).toEqual({ ok: true, data: null });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: "DELETE" });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/faculty/materials");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/materials");

      // Storage delete failure is logged, not returned to user.
      mockDeleteReturning.mockResolvedValueOnce([{ id: RES_1, fileKey: VALID_FILE_KEY }]);
      const hiddenErrRes = await deleteMaterial({ id: RES_1 });
      expect(hiddenErrRes).toEqual({ ok: true, data: null });
      expect(errorSpy).toHaveBeenCalled();

      // Seeded/non-owned key skips storage delete.
      mockDeleteReturning.mockResolvedValueOnce([
        { id: RES_1, fileKey: "materials/seeded/demo.pdf" },
      ]);
      const seededRes = await deleteMaterial({ id: RES_1 });
      expect(seededRes).toEqual({ ok: true, data: null });
      expect(fetchMock).toHaveBeenCalledTimes(2);

      errorSpy.mockRestore();
    });
  });
});
