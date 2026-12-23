import "server-only";
import { presignUrl } from "./presign";
import { isPdfMagicBytes, MAX_PDF_BYTES } from "./validation";

const INTERNAL_OP_TTL_SECONDS = 60;
const CONTENT_LENGTH_PATTERN = /^\d+$/;

export type HeadObjectResult =
  | { exists: true; contentLength: number | null; contentType: string | null }
  | { exists: false; status: number };

export type VerifyPdfResult =
  | { ok: true; size: number }
  | { ok: false; reason: "missing" | "invalid_size" | "not_pdf" | "error"; shouldDelete: boolean };

/** Issues a signed HEAD request to verify whether an object exists and read its size. */
export async function headStoredObject(key: string): Promise<HeadObjectResult> {
  const url = presignUrl({
    method: "HEAD",
    key,
    expiresInSeconds: INTERNAL_OP_TTL_SECONDS,
  });

  try {
    const response = await fetch(url, {
      method: "HEAD",
      cache: "no-store",
    });

    if (!response.ok) {
      return { exists: false, status: response.status };
    }

    const rawLength = response.headers.get("content-length");
    const parsedLength =
      rawLength !== null && CONTENT_LENGTH_PATTERN.test(rawLength.trim())
        ? Number.parseInt(rawLength.trim(), 10)
        : null;

    return {
      exists: true,
      contentLength:
        parsedLength !== null && Number.isSafeInteger(parsedLength) ? parsedLength : null,
      contentType: response.headers.get("content-type"),
    };
  } catch {
    return { exists: false, status: 0 };
  }
}

/**
 * Verifies that a stored object exists, has size in `1..maxBytes`, and begins
 * with the `%PDF-` header bytes (via a 5-byte ranged GET).
 */
export async function verifyStoredPdf(
  key: string,
  maxBytes: number = MAX_PDF_BYTES,
): Promise<VerifyPdfResult> {
  const head = await headStoredObject(key);
  if (!head.exists) {
    return {
      ok: false,
      reason: head.status === 404 ? "missing" : "error",
      shouldDelete: false,
    };
  }

  if (head.contentLength === null || head.contentLength < 1 || head.contentLength > maxBytes) {
    return {
      ok: false,
      reason: "invalid_size",
      shouldDelete: true,
    };
  }

  const url = presignUrl({
    method: "GET",
    key,
    expiresInSeconds: INTERNAL_OP_TTL_SECONDS,
  });

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-4" },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: "error",
        shouldDelete: false,
      };
    }

    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!isPdfMagicBytes(bytes)) {
      return {
        ok: false,
        reason: "not_pdf",
        shouldDelete: true,
      };
    }

    return { ok: true, size: head.contentLength };
  } catch {
    return {
      ok: false,
      reason: "error",
      shouldDelete: false,
    };
  }
}

/** Deletes an object via a signed DELETE request. Never throws or logs signed URLs. */
export async function deleteStoredObject(key: string): Promise<boolean> {
  try {
    const url = presignUrl({
      method: "DELETE",
      key,
      expiresInSeconds: INTERNAL_OP_TTL_SECONDS,
    });
    const response = await fetch(url, {
      method: "DELETE",
      cache: "no-store",
    });
    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}
