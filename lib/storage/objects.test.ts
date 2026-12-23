import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PDF_BYTES } from "./validation";
import { verifyStoredPdf } from "./objects";

vi.mock("server-only", () => ({}));

const mockPresignUrl = vi.fn(({ method, key }: { method: string; key: string }) => {
  return `https://storage.test/${method.toLowerCase()}/${key}`;
});
vi.mock("./presign", () => ({
  presignUrl: (input: { method: string; key: string }) => mockPresignUrl(input),
}));

const SAMPLE_KEY = "announcements/11111111-1111-4111-8111-111111111111/55555555-5555-4555-8555-555555555555/slides.pdf";

describe("verifyStoredPdf", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns ok with byte size when HEAD and ranged GET confirm a PDF", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 200, headers: { "content-length": "4096" } }),
      )
      .mockResolvedValueOnce(new Response("%PDF-", { status: 206 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES);

    expect(res).toEqual({ ok: true, size: 4096 });
  });

  it("returns missing with shouldDelete false when HEAD returns 404", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES);

    expect(res).toEqual({ ok: false, reason: "missing", shouldDelete: false });
  });

  it("returns error with shouldDelete false when HEAD fails or throws", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new Error("network down"));
    vi.stubGlobal("fetch", fetchMock);

    expect(await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES)).toEqual({
      ok: false,
      reason: "error",
      shouldDelete: false,
    });
    expect(await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES)).toEqual({
      ok: false,
      reason: "error",
      shouldDelete: false,
    });
  });

  it("returns invalid_size with shouldDelete true when size is out of bounds", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 200,
        headers: { "content-length": String(MAX_PDF_BYTES + 1) },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES);

    expect(res).toEqual({ ok: false, reason: "invalid_size", shouldDelete: true });
  });

  it("returns not_pdf with shouldDelete true when header bytes are not %PDF-", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 200, headers: { "content-length": "1024" } }),
      )
      .mockResolvedValueOnce(new Response("<html>not pdf</html>", { status: 206 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES);

    expect(res).toEqual({ ok: false, reason: "not_pdf", shouldDelete: true });
  });

  it("returns error with shouldDelete false when ranged GET fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 200, headers: { "content-length": "2048" } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES);

    expect(res).toEqual({ ok: false, reason: "error", shouldDelete: false });
  });

  it("returns error with shouldDelete false when ranged GET throws", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(null, { status: 200, headers: { "content-length": "2048" } }),
      )
      .mockRejectedValueOnce(new Error("socket timeout"));
    vi.stubGlobal("fetch", fetchMock);

    const res = await verifyStoredPdf(SAMPLE_KEY, MAX_PDF_BYTES);

    expect(res).toEqual({ ok: false, reason: "error", shouldDelete: false });
  });
});
