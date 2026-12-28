import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as Config from "../config";
import { EMBEDDING_DIMENSIONS } from "../config";
import { AiUnavailableError } from "../errors";
import { cleanExtractedPageText, extractPdfPages, PdfExtractError } from "./extract";
import {
  CHUNK_INSERT_BATCH_SIZE,
  EMBED_BATCH_SIZE,
  EMBED_BUSY_WAITS_MS,
  embedInBatches,
  MAX_PDF_PAGES,
  MAX_RESOURCE_CHUNKS,
  processResource,
} from "./ingest";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/env", () => ({ env: {} }));

const mockLoadingTaskDestroy = vi.fn(async () => {});
const mockGetDocumentProxy = vi.fn();
const mockExtractText = vi.fn();

vi.mock("unpdf", () => ({
  getDocumentProxy: (...args: unknown[]) => mockGetDocumentProxy(...args),
  extractText: (...args: unknown[]) => mockExtractText(...args),
}));

const mockIsAiConfigured = vi.fn<() => boolean>();
vi.mock("../config", async () => {
  const actual = await vi.importActual<typeof Config>("../config");
  return {
    ...actual,
    isAiConfigured: () => mockIsAiConfigured(),
  };
});

const mockEmbedDocuments = vi.fn<
  (items: { title: string; content: string }[]) => Promise<number[][]>
>();
vi.mock("./embed", () => ({
  embedDocuments: (items: { title: string; content: string }[]) => mockEmbedDocuments(items),
}));

vi.mock("@/lib/storage/presign", () => ({
  presignUrl: ({ key }: { key: string }) => `https://storage.test/get/${key}`,
}));

const mockClaimReturning = vi.fn();
const mockUpdateSetCalls: Array<Record<string, unknown>> = [];
const mockUpdate = vi.fn(() => ({
  set: (values: Record<string, unknown>) => {
    mockUpdateSetCalls.push(values);
    return {
      where: () => ({
        kind: "update",
        values,
        returning: () => mockClaimReturning(),
        then: (
          onFulfilled?: (v: unknown) => unknown,
          onRejected?: (e: unknown) => unknown,
        ) => Promise.resolve([]).then(onFulfilled, onRejected),
      }),
    };
  },
}));

const mockDelete = vi.fn(() => ({
  where: () => ({ kind: "delete" }),
}));

const mockInsert = vi.fn(() => ({
  values: (rows: unknown[]) => ({ kind: "insert", rows }),
}));

const mockBatchCalls: unknown[][] = [];
const mockBatch = vi.fn(async (statements: unknown[]) => {
  mockBatchCalls.push(statements);
  return statements;
});

vi.mock("@/lib/db", () => ({
  db: {
    update: () => mockUpdate(),
    delete: () => mockDelete(),
    insert: () => mockInsert(),
    batch: (statements: unknown[]) => mockBatch(statements),
  },
}));

const RESOURCE_ID = "77777777-7777-4777-8777-777777777771";
const FILE_KEY = "materials/11111111-1111-4111-8111-111111111111/55555555-5555-4555-8555-555555555555/slides.pdf";

function makePdfBytes(text = "%PDF-1.7\n"): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new TextEncoder().encode(text));
}

function makeVector(seed = 0.25): number[] {
  return Array.from({ length: EMBEDDING_DIMENSIONS }, () => seed);
}

describe("lib/ai/rag/extract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("drops NUL bytes, rejoins hyphenated line breaks, and tidies whitespace", () => {
    const raw =
      "  Operating\0   Systems \r\n\r\n\r\n  Virtual\u00AD\n  mem-\n  ory  page\t\ttable  \n  ";
    expect(cleanExtractedPageText(raw)).toBe(
      "Operating Systems\n\nVirtualmemory page table",
    );

    const hyphenated = "This algo-\nrithm handles DISTRIBUTED-\nSYSTEMS and well-known cases.";
    expect(cleanExtractedPageText(hyphenated)).toBe(
      "This algorithm handles DISTRIBUTEDSYSTEMS and well-known cases.",
    );
  });

  it("destroys loadingTask and extracts cleaned pages", async () => {
    const proxy = { numPages: 2, loadingTask: { destroy: mockLoadingTaskDestroy } };
    mockGetDocumentProxy.mockResolvedValueOnce(proxy);
    mockExtractText.mockResolvedValueOnce({
      totalPages: 2,
      text: ["Page 1:\0  intro-\nduction  ", "Page 2:   memory   frames\r\n\r\n\r\ndetails"],
    });

    const pages = await extractPdfPages(makePdfBytes());

    expect(pages).toEqual(["Page 1: introduction", "Page 2: memory frames\n\ndetails"]);
    expect(mockLoadingTaskDestroy).toHaveBeenCalledTimes(1);
  });

  it("throws PdfExtractError('too_long') before extracting text when page count exceeds maxPages", async () => {
    const proxy = { numPages: 301, loadingTask: { destroy: mockLoadingTaskDestroy } };
    mockGetDocumentProxy.mockResolvedValueOnce(proxy);

    await expect(extractPdfPages(makePdfBytes(), { maxPages: 300 })).rejects.toMatchObject({
      name: "PdfExtractError",
      reason: "too_long",
    });

    expect(mockExtractText).not.toHaveBeenCalled();
    expect(mockLoadingTaskDestroy).toHaveBeenCalledTimes(1);
  });

  it("throws PdfExtractError('unreadable') on PasswordException or empty bytes", async () => {
    await expect(extractPdfPages(new Uint8Array(0))).rejects.toBeInstanceOf(PdfExtractError);

    const pwdError = new Error("Password required");
    pwdError.name = "PasswordException";
    mockGetDocumentProxy.mockRejectedValueOnce(pwdError);

    await expect(extractPdfPages(makePdfBytes())).rejects.toMatchObject({
      name: "PdfExtractError",
      reason: "unreadable",
    });
  });
});

describe("lib/ai/rag/ingest processResource", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateSetCalls.length = 0;
    mockBatchCalls.length = 0;
    mockIsAiConfigured.mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns silently for invalid UUID or when row is already actively claimed", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(processResource("not-a-uuid")).resolves.toBeUndefined();
    expect(mockUpdate).not.toHaveBeenCalled();

    mockClaimReturning.mockResolvedValueOnce([]);
    await expect(processResource(RESOURCE_ID)).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockBatch).not.toHaveBeenCalled();
    expect(mockUpdateSetCalls).toHaveLength(1);
  });

  it("marks failed with errorCode 'not_configured' when AI is not configured", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "Unit 1", fileKey: FILE_KEY },
    ]);
    mockIsAiConfigured.mockReturnValueOnce(false);

    await expect(processResource(RESOURCE_ID)).resolves.toBeUndefined();

    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "not_configured",
      processingStartedAt: null,
    });
    vi.restoreAllMocks();
  });

  it("marks failed with 'unreadable' for non-PDF magic bytes or PasswordException", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("not-a-pdf", { status: 200 }))
      .mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "Unit 1", fileKey: FILE_KEY },
    ]);
    await processResource(RESOURCE_ID);
    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "unreadable",
      processingStartedAt: null,
    });

    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "Unit 1", fileKey: FILE_KEY },
    ]);
    const pwdErr = new Error("No password");
    pwdErr.name = "PasswordException";
    mockGetDocumentProxy.mockRejectedValueOnce(pwdErr);
    await processResource(RESOURCE_ID);
    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "unreadable",
      processingStartedAt: null,
    });

    vi.restoreAllMocks();
  });

  it("marks failed with 'no_text' when average extracted characters per page is below 40", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 })),
    );
    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "Scanned Lecture", fileKey: FILE_KEY },
    ]);
    mockGetDocumentProxy.mockResolvedValueOnce({
      numPages: 2,
      loadingTask: { destroy: mockLoadingTaskDestroy },
    });
    mockExtractText.mockResolvedValueOnce({
      totalPages: 2,
      text: ["Page 1", "   2   "],
    });

    await processResource(RESOURCE_ID);

    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "no_text",
      processingStartedAt: null,
    });
    expect(mockEmbedDocuments).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("marks failed with 'too_long' when page count > 300 or chunk count > 500", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 }))
      .mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    // > 300 pages
    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "Huge Book", fileKey: FILE_KEY },
    ]);
    mockGetDocumentProxy.mockResolvedValueOnce({
      numPages: MAX_PDF_PAGES + 1,
      loadingTask: { destroy: mockLoadingTaskDestroy },
    });
    await processResource(RESOURCE_ID);
    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "too_long",
    });

    // > 500 chunks across <= 300 pages
    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "Dense Book", fileKey: FILE_KEY },
    ]);
    mockGetDocumentProxy.mockResolvedValueOnce({
      numPages: 251,
      loadingTask: { destroy: mockLoadingTaskDestroy },
    });
    const densePage = `${"Computer networks transmit packets across routers and switches. ".repeat(45)}`;
    mockExtractText.mockResolvedValueOnce({
      totalPages: 251,
      text: Array.from({ length: 251 }, () => densePage),
    });
    await processResource(RESOURCE_ID);
    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "too_long",
    });
    expect(mockEmbedDocuments).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("marks failed with 'busy' or 'failed' when embedding fails without throwing", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 }))
      .mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const validPage =
      "Paging separates logical memory from physical frames using a page table and TLB.";

    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "OS Unit 4", fileKey: FILE_KEY },
    ]);
    mockGetDocumentProxy.mockResolvedValueOnce({
      numPages: 1,
      loadingTask: { destroy: mockLoadingTaskDestroy },
    });
    mockExtractText.mockResolvedValueOnce({ totalPages: 1, text: [validPage] });
    for (let i = 0; i <= EMBED_BUSY_WAITS_MS.length; i += 1) {
      mockEmbedDocuments.mockRejectedValueOnce(new AiUnavailableError("busy"));
    }

    vi.useFakeTimers();
    const run = processResource(RESOURCE_ID);
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    await expect(run).resolves.toBeUndefined();
    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "busy",
      processingStartedAt: null,
    });

    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "OS Unit 4", fileKey: FILE_KEY },
    ]);
    mockGetDocumentProxy.mockResolvedValueOnce({
      numPages: 1,
      loadingTask: { destroy: mockLoadingTaskDestroy },
    });
    mockExtractText.mockResolvedValueOnce({ totalPages: 1, text: [validPage] });
    mockEmbedDocuments.mockRejectedValueOnce(new Error("boom"));

    await expect(processResource(RESOURCE_ID)).resolves.toBeUndefined();
    expect(mockUpdateSetCalls.at(-1)).toMatchObject({
      status: "failed",
      errorCode: "failed",
      processingStartedAt: null,
    });
    vi.restoreAllMocks();
  });

  it("batches delete, chunk inserts of at most 50 rows, and ready status in one db.batch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response(makePdfBytes(), { status: 200 })),
    );
    mockClaimReturning.mockResolvedValueOnce([
      { id: RESOURCE_ID, title: "CN Full Notes", fileKey: FILE_KEY },
    ]);

    const pageCount = 115;
    mockGetDocumentProxy.mockResolvedValueOnce({
      numPages: pageCount,
      loadingTask: { destroy: mockLoadingTaskDestroy },
    });
    const pageText =
      "Transmission Control Protocol guarantees ordered reliable delivery with flow and congestion control.";
    mockExtractText.mockResolvedValueOnce({
      totalPages: pageCount,
      text: Array.from({ length: pageCount }, () => pageText),
    });

    mockEmbedDocuments.mockImplementation(async (items) =>
      items.map((_, index) => makeVector(index * 0.001)),
    );

    await expect(processResource(RESOURCE_ID)).resolves.toBeUndefined();

    expect(mockBatch).toHaveBeenCalledTimes(1);
    const statements = mockBatchCalls[0] as Array<{
      kind: string;
      rows?: unknown[];
      values?: Record<string, unknown>;
    }>;

    // 1 delete + ceil(115 / 50) = 3 inserts + 1 update = 5 statements
    expect(statements[0]?.kind).toBe("delete");
    const insertStatements = statements.filter((s) => s.kind === "insert");
    expect(insertStatements).toHaveLength(3);
    expect(insertStatements[0]?.rows).toHaveLength(CHUNK_INSERT_BATCH_SIZE);
    expect(insertStatements[1]?.rows).toHaveLength(CHUNK_INSERT_BATCH_SIZE);
    expect(insertStatements[2]?.rows).toHaveLength(15);

    const lastStatement = statements.at(-1);
    expect(lastStatement?.kind).toBe("update");
    expect(lastStatement?.values).toMatchObject({
      status: "ready",
      pageCount,
      errorCode: null,
      processingStartedAt: null,
    });
    expect(MAX_RESOURCE_CHUNKS).toBe(500);
  });

  it("embeds in small batches and repeats only the batch that was busy", async () => {
    const items = Array.from({ length: EMBED_BATCH_SIZE + 5 }, (_, i) => ({ title: "T", content: String(i) }));
    const embedItems = async (batch: { content: string }[]) => batch.map((item) => [Number(item.content)]);
    mockEmbedDocuments
      .mockImplementationOnce(embedItems)
      .mockRejectedValueOnce(new AiUnavailableError("busy"))
      .mockImplementationOnce(embedItems);
    const wait = vi.fn(async () => {});

    const vectors = await embedInBatches(items, wait);

    expect(vectors.map(([first]) => first)).toEqual(items.map((_, i) => i));
    expect(wait).toHaveBeenCalledTimes(1);
    expect(EMBED_BUSY_WAITS_MS.reduce((sum, ms) => sum + ms, 0)).toBeLessThan(200_000);
  });
});
