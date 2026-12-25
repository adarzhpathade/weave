const MAX_TITLE_LENGTH = 200;
const COPY_SUFFIX = " (copy from this device)";

/**
 * Checks whether the server copy has been modified strictly after the client's
 * `baseUpdatedAt` timestamp. Missing or unparseable `baseUpdatedAt` never triggers
 * a conflict check.
 */
export function hasNoteConflict(
  serverUpdatedAt: Date,
  baseUpdatedAt?: string | null,
): boolean {
  if (!baseUpdatedAt) {
    return false;
  }
  const baseMs = Date.parse(baseUpdatedAt);
  if (!Number.isFinite(baseMs)) {
    return false;
  }
  return serverUpdatedAt.getTime() > baseMs;
}

/**
 * Builds `<title> (copy from this device)`, trimming long titles so the copy
 * title stays compact.
 */
export function buildConflictCopyTitle(title: string): string {
  const base = title.trim() || "Untitled";
  const maxBase = MAX_TITLE_LENGTH - COPY_SUFFIX.length;
  const sliced = base.length > maxBase ? base.slice(0, maxBase).trimEnd() : base;
  return `${sliced}${COPY_SUFFIX}`;
}
