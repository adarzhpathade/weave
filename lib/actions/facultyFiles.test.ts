import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { isValidAnnouncementFileKey, MAX_PDF_BYTES } from "@/lib/storage/validation";
import { createUploadUrl } from "./facultyFiles";

vi.mock("server-only", () => ({}));

const mockGetSessionFaculty = vi.fn<() => Promise<SessionFaculty | null>>();
vi.mock("@/lib/auth/faculty", () => ({
  getSessionFaculty: () => mockGetSessionFaculty(),
}));

const mockPresignUrl = vi.fn();
vi.mock("@/lib/storage/presign", () => ({
  presignUrl: (input: unknown) => mockPresignUrl(input),
}));

const USER_ID = "11111111-1111-4111-8111-111111111111";

const FACULTY: SessionFaculty = {
  userId: USER_ID,
  name: "Prof. Meera Joshi",
  email: "demo.faculty@weave.test",
  teaching: [],
};

describe("facultyFiles actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refuses unauthenticated calls", async () => {
    mockGetSessionFaculty.mockResolvedValueOnce(null);

    const res = await createUploadUrl({ fileName: "slides.pdf", size: 1024 });

    expect(res).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in again." },
    });
    expect(mockPresignUrl).not.toHaveBeenCalled();
  });

  it("refuses non-PDF filenames", async () => {
    mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

    const res = await createUploadUrl({ fileName: "lecture.pptx", size: 1024 });

    expect(res).toEqual({
      ok: false,
      error: { code: "NOT_A_PDF", message: "Only PDF files can be attached." },
    });
    expect(mockPresignUrl).not.toHaveBeenCalled();
  });

  it("refuses double-extension non-PDF filenames", async () => {
    mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

    const res = await createUploadUrl({ fileName: "slides.pdf.exe", size: 1024 });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("NOT_A_PDF");
    }
    expect(mockPresignUrl).not.toHaveBeenCalled();
  });

  it("refuses empty (0 byte), negative, and non-integer file sizes", async () => {
    mockGetSessionFaculty.mockResolvedValue(FACULTY);

    for (const badSize of [0, -10, 12.5]) {
      const res = await createUploadUrl({ fileName: "slides.pdf", size: badSize });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_SIZE");
      }
    }
    expect(mockPresignUrl).not.toHaveBeenCalled();
  });

  it("refuses files larger than 20 MB", async () => {
    mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);

    const res = await createUploadUrl({ fileName: "slides.pdf", size: MAX_PDF_BYTES + 1 });

    expect(res).toEqual({
      ok: false,
      error: { code: "FILE_TOO_LARGE", message: "PDF must be 20 MB or smaller." },
    });
    expect(mockPresignUrl).not.toHaveBeenCalled();
  });

  it("accepts 1 byte and exact 20 MB boundaries and signs a 5-minute PUT URL", async () => {
    mockGetSessionFaculty.mockResolvedValue(FACULTY);
    mockPresignUrl.mockImplementation(({ key }: { key: string }) => `https://signed.test/${key}`);

    const minRes = await createUploadUrl({ fileName: "Unit 3 Slides (Final).PDF", size: 1 });
    expect(minRes.ok).toBe(true);
    if (minRes.ok) {
      expect(isValidAnnouncementFileKey(minRes.data.fileKey, USER_ID)).toBe(true);
      expect(minRes.data.fileKey.endsWith("/Unit-3-Slides-Final.pdf")).toBe(true);
      expect(minRes.data.url).toBe(`https://signed.test/${minRes.data.fileKey}`);
      expect(mockPresignUrl).toHaveBeenCalledWith({
        method: "PUT",
        key: minRes.data.fileKey,
        expiresInSeconds: 300,
      });
    }

    const maxRes = await createUploadUrl({ fileName: "handbook.pdf", size: MAX_PDF_BYTES });
    expect(maxRes.ok).toBe(true);
    if (maxRes.ok) {
      expect(isValidAnnouncementFileKey(maxRes.data.fileKey, USER_ID)).toBe(true);
    }
  });

  it("strips path traversal and caps sanitized filenames at 80 characters", async () => {
    mockGetSessionFaculty.mockResolvedValueOnce(FACULTY);
    mockPresignUrl.mockReturnValueOnce("https://signed.test/ok");

    const res = await createUploadUrl({
      fileName: `../../${"long-name-".repeat(12)}..pdf`,
      size: 2048,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.fileKey.includes("..")).toBe(false);
      expect(isValidAnnouncementFileKey(res.data.fileKey, USER_ID)).toBe(true);
      const fileNamePart = res.data.fileKey.split("/").pop() ?? "";
      expect(fileNamePart.length).toBeLessThanOrEqual(80);
    }
  });
});
