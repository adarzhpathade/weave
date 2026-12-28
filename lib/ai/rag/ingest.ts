import "server-only";
import { and, eq, isNull, lte, ne, or } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/lib/db";
import { resourceChunks, resources } from "@/lib/db/schema";
import { presignUrl } from "@/lib/storage/presign";
import { isPdfMagicBytes, MAX_PDF_BYTES } from "@/lib/storage/validation";
import { isAiConfigured } from "../config";
import { AiUnavailableError, getSafeAiErrorSummary } from "../errors";
import { chunkPages } from "./chunk";
import { embedDocuments } from "./embed";
import { extractPdfPages, PdfExtractError } from "./extract";

export type ResourceErrorCode =
  | "no_text"
  | "too_long"
  | "unreadable"
  | "not_configured"
  | "busy"
  | "failed";

export const MAX_PDF_PAGES = 300;
export const MAX_RESOURCE_CHUNKS = 500;
export const MIN_AVG_CHARS_PER_PAGE = 40;
export const CHUNK_INSERT_BATCH_SIZE = 50;
export const EMBED_BATCH_SIZE = 40;
/** Waits between tries when the provider's per-minute limit is hit; together below the 300 s function limit. */
export const EMBED_BUSY_WAITS_MS: readonly number[] = [15_000, 30_000, 60_000, 60_000];
export const STALE_PROCESSING_MS = 10 * 60 * 1000;

const DOWNLOAD_TTL_SECONDS = 300;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class ResourceIngestError extends Error {
  constructor(
    readonly errorCode: ResourceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ResourceIngestError";
  }
}

async function markResourceFailed(
  resourceId: string,
  errorCode: ResourceErrorCode,
): Promise<void> {
  try {
    await db
      .update(resources)
      .set({
        status: "failed",
        errorCode,
        processingStartedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(resources.id, resourceId));
  } catch (error) {
    console.error(
      `processResource failed to update failed status for ${resourceId}:`,
      getSafeAiErrorSummary(error),
    );
  }
}

async function downloadPdfBytes(fileKey: string): Promise<Uint8Array> {
  let response: Response;
  try {
    const signedUrl = presignUrl({
      method: "GET",
      key: fileKey,
      expiresInSeconds: DOWNLOAD_TTL_SECONDS,
    });
    response = await fetch(signedUrl, {
      method: "GET",
      cache: "no-store",
    });
  } catch (error) {
    throw new ResourceIngestError("failed", `Download failed (${getSafeAiErrorSummary(error)})`);
  }

  if (!response.ok) {
    throw new ResourceIngestError("failed", `Storage responded with ${response.status}`);
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_PDF_BYTES) {
    throw new ResourceIngestError("too_long", "PDF exceeds maximum file size.");
  }
  if (!isPdfMagicBytes(bytes)) {
    throw new ResourceIngestError("unreadable", "File does not have a valid PDF signature.");
  }

  return bytes;
}

/**
 * Embeds chunks in small sequential batches. A long PDF can pass the free tier's
 * per-minute limit, so a "busy" answer waits and repeats only that batch.
 */
export async function embedInBatches(
  items: { title: string; content: string }[],
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<number[][]> {
  const vectors: number[][] = [];
  let waitsUsed = 0;

  for (let start = 0; start < items.length; ) {
    try {
      vectors.push(...(await embedDocuments(items.slice(start, start + EMBED_BATCH_SIZE))));
      start += EMBED_BATCH_SIZE;
    } catch (error) {
      const delay = EMBED_BUSY_WAITS_MS[waitsUsed];
      if (!(error instanceof AiUnavailableError) || error.reason !== "busy" || delay === undefined) {
        throw error;
      }
      waitsUsed += 1;
      await wait(delay);
    }
  }

  return vectors;
}

function classifyFailure(error: unknown): ResourceErrorCode {
  if (error instanceof ResourceIngestError) {
    return error.errorCode;
  }
  if (error instanceof PdfExtractError) {
    return error.reason;
  }
  if (error instanceof AiUnavailableError) {
    return error.reason;
  }
  return "failed";
}

/**
 * Extracts, chunks, embeds, and stores vector chunks for a teacher resource PDF.
 * Claims the resource row atomically so concurrent runs cannot interleave chunks,
 * never throws, and never leaves a claimed row in `processing`.
 */
export async function processResource(resourceId: string): Promise<void> {
  if (!UUID_PATTERN.test(resourceId)) {
    return;
  }

  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_PROCESSING_MS);

  let claimed: { id: string; title: string; fileKey: string } | undefined;

  try {
    const rows = await db
      .update(resources)
      .set({
        status: "processing",
        errorCode: null,
        processingStartedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(resources.id, resourceId),
          or(
            ne(resources.status, "processing"),
            isNull(resources.processingStartedAt),
            lte(resources.processingStartedAt, staleBefore),
          ),
        ),
      )
      .returning({
        id: resources.id,
        title: resources.title,
        fileKey: resources.fileKey,
      });

    claimed = rows[0];
  } catch (error) {
    console.error(
      `processResource claim failed for ${resourceId}:`,
      getSafeAiErrorSummary(error),
    );
    return;
  }

  if (!claimed) {
    return;
  }

  const resource = claimed;

  try {
    if (!isAiConfigured()) {
      throw new ResourceIngestError("not_configured", "AI embeddings are not configured.");
    }

    const bytes = await downloadPdfBytes(resource.fileKey);
    const pages = await extractPdfPages(bytes, { maxPages: MAX_PDF_PAGES });

    if (pages.length === 0) {
      throw new ResourceIngestError("unreadable", "PDF has no readable pages.");
    }
    if (pages.length > MAX_PDF_PAGES) {
      throw new ResourceIngestError("too_long", "PDF exceeds page limit.");
    }

    const totalChars = pages.reduce((sum, page) => sum + page.trim().length, 0);
    if (totalChars === 0 || totalChars / pages.length < MIN_AVG_CHARS_PER_PAGE) {
      throw new ResourceIngestError("no_text", "PDF appears to be scanned with little text.");
    }

    const chunks = chunkPages(pages);
    if (chunks.length === 0) {
      throw new ResourceIngestError("no_text", "No text chunks could be extracted.");
    }
    if (chunks.length > MAX_RESOURCE_CHUNKS) {
      throw new ResourceIngestError("too_long", "PDF produces too many chunks.");
    }

    const embeddings = await embedInBatches(
      chunks.map((chunk) => ({
        title: resource.title,
        content: chunk.content,
      })),
    );

    const completedAt = new Date();
    const chunkRows = chunks.map((chunk, index) => ({
      resourceId: resource.id,
      chunkIndex: index,
      page: chunk.page,
      content: chunk.content,
      embedding: embeddings[index]!,
      createdAt: completedAt,
      updatedAt: completedAt,
    }));

    const deleteQuery = db
      .delete(resourceChunks)
      .where(eq(resourceChunks.resourceId, resource.id));

    const insertQueries: BatchItem<"pg">[] = [];
    for (let i = 0; i < chunkRows.length; i += CHUNK_INSERT_BATCH_SIZE) {
      const batch = chunkRows.slice(i, i + CHUNK_INSERT_BATCH_SIZE);
      insertQueries.push(db.insert(resourceChunks).values(batch));
    }

    const updateQuery = db
      .update(resources)
      .set({
        status: "ready",
        pageCount: pages.length,
        errorCode: null,
        processingStartedAt: null,
        updatedAt: completedAt,
      })
      .where(eq(resources.id, resource.id));

    const statements: [BatchItem<"pg">, ...BatchItem<"pg">[]] = [
      deleteQuery,
      ...insertQueries,
      updateQuery,
    ];

    await db.batch(statements);
  } catch (error) {
    const errorCode = classifyFailure(error);
    console.warn(
      `processResource failed for ${resource.id} (${errorCode}):`,
      getSafeAiErrorSummary(error),
    );
    await markResourceFailed(resource.id, errorCode);
  }
}
