export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const MAX_SAFE_FILE_NAME_LENGTH = 80;
export const UPLOAD_URL_TTL_SECONDS = 300;
export const DOWNLOAD_URL_TTL_SECONDS = 60;

const UUID_SEGMENT_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Safe filename: letters, digits, dash, dot; starts and ends stem with alphanumeric; ends with .pdf.
const SAFE_PDF_FILE_NAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.pdf$/;
const PDF_EXTENSION_PATTERN = /\.pdf$/i;

/** Checks whether a file name ends with `.pdf` (case-insensitive). */
export function hasPdfExtension(fileName: string): boolean {
  return PDF_EXTENSION_PATTERN.test(fileName.trim());
}

/**
 * Sanitizes a user-supplied PDF filename to `[A-Za-z0-9.-]`, spaces → `-`,
 * no `..`, max 80 characters including `.pdf`. Returns `null` if the input does
 * not end with `.pdf`.
 */
export function sanitizePdfFileName(fileName: string): string | null {
  const trimmed = fileName.trim();
  if (!hasPdfExtension(trimmed)) {
    return null;
  }

  // Strip any path prefix if a client sent one.
  const baseName = trimmed.split(/[/\\]/).pop() ?? "";
  if (!hasPdfExtension(baseName)) {
    return null;
  }

  const rawStem = baseName.slice(0, -4);
  const cleaned = rawStem
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9.-]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");

  const maxStemLength = MAX_SAFE_FILE_NAME_LENGTH - 4;
  let stem = cleaned.slice(0, maxStemLength).replace(/[.-]+$/g, "");
  if (!stem) {
    stem = "document";
  }

  return `${stem}.pdf`;
}

type ScopedPdfPrefix = "announcements" | "materials";

function buildScopedPdfFileKey(
  prefix: ScopedPdfPrefix,
  userId: string,
  uuid: string,
  safeFileName: string,
): string {
  return `${prefix}/${userId}/${uuid}/${safeFileName}`;
}

function isValidScopedPdfFileKey(
  prefix: ScopedPdfPrefix,
  fileKey: string,
  userId: string,
): boolean {
  if (!fileKey || !UUID_SEGMENT_PATTERN.test(userId)) {
    return false;
  }
  if (fileKey.includes("..")) {
    return false;
  }
  if (!fileKey.startsWith(`${prefix}/${userId}/`)) {
    return false;
  }

  const parts = fileKey.split("/");
  if (parts.length !== 4) {
    return false;
  }

  const [actualPrefix, ownerId, objectId, fileName] = parts;
  if (actualPrefix !== prefix || ownerId !== userId) {
    return false;
  }
  if (!objectId || !UUID_SEGMENT_PATTERN.test(objectId)) {
    return false;
  }
  if (!fileName || fileName.length > MAX_SAFE_FILE_NAME_LENGTH) {
    return false;
  }

  return SAFE_PDF_FILE_NAME_PATTERN.test(fileName);
}

/** Builds the canonical S3 object key for a teacher's announcement attachment. */
export function buildAnnouncementFileKey(
  userId: string,
  uuid: string,
  safeFileName: string,
): string {
  return buildScopedPdfFileKey("announcements", userId, uuid, safeFileName);
}

/**
 * Verifies that `fileKey` strictly matches `announcements/<userId>/<uuid>/<safe-name>.pdf`
 * for the given teacher with no `..` traversal or extra segments.
 */
export function isValidAnnouncementFileKey(fileKey: string, userId: string): boolean {
  return isValidScopedPdfFileKey("announcements", fileKey, userId);
}

/** Builds the canonical S3 object key for a teacher's course material PDF. */
export function buildMaterialFileKey(
  userId: string,
  uuid: string,
  safeFileName: string,
): string {
  return buildScopedPdfFileKey("materials", userId, uuid, safeFileName);
}

/**
 * Verifies that `fileKey` strictly matches `materials/<userId>/<uuid>/<safe-name>.pdf`
 * for the given teacher with no `..` traversal or extra segments.
 */
export function isValidMaterialFileKey(fileKey: string, userId: string): boolean {
  return isValidScopedPdfFileKey("materials", fileKey, userId);
}

/** Checks that the first 5 bytes match the PDF file signature (`%PDF-`). */
export function isPdfMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

/**
 * Extracts a safe header-friendly PDF filename from any stored `fileKey`
 * (including seeded demo keys) for use in `Content-Disposition`.
 */
export function extractDownloadFileName(fileKey: string): string {
  const segments = fileKey.trim().split("/").filter(Boolean);
  const last = segments[segments.length - 1] ?? "";
  const sanitized = sanitizePdfFileName(last);
  return sanitized ?? "document.pdf";
}
