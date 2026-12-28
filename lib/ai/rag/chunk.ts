const CHUNK_SIZE = 1600;
const CHUNK_OVERLAP = 200;
const MIN_SPLIT_RATIO = 0.5;

function findSplitIndex(text: string, start: number, maxEnd: number): number {
  const minPreferred = start + Math.floor(CHUNK_SIZE * MIN_SPLIT_RATIO);

  const paragraphBreak = text.lastIndexOf("\n\n", maxEnd - 2);
  if (paragraphBreak >= minPreferred) {
    return paragraphBreak;
  }

  const lineBreak = text.lastIndexOf("\n", maxEnd - 1);
  if (lineBreak >= minPreferred) {
    return lineBreak;
  }

  for (let i = maxEnd - 1; i >= minPreferred; i--) {
    const ch = text[i];
    if (ch === "." || ch === "!" || ch === "?") {
      const next = text[i + 1];
      if (next === undefined || /\s/.test(next)) {
        return i + 1;
      }
    }
  }

  const minFallback = start + CHUNK_OVERLAP + 1;
  for (let i = maxEnd - 1; i >= minFallback; i--) {
    if (/\s/.test(text[i] ?? "")) {
      return i;
    }
  }

  return maxEnd;
}

function advanceStartWithOverlap(text: string, start: number, end: number): number {
  let nextStart = Math.max(start + 1, end - CHUNK_OVERLAP);

  if (nextStart > start && nextStart < end && !/\s/.test(text[nextStart - 1] ?? "")) {
    for (let i = nextStart; i < end; i++) {
      if (/\s/.test(text[i] ?? "")) {
        nextStart = i + 1;
        break;
      }
    }
  }

  while (nextStart < text.length && /\s/.test(text[nextStart] ?? "")) {
    nextStart += 1;
  }

  if (nextStart <= start) {
    nextStart = end;
    while (nextStart < text.length && /\s/.test(text[nextStart] ?? "")) {
      nextStart += 1;
    }
  }

  return nextStart;
}

/**
 * Splits text into ~1600-character chunks with ~200-character overlap, cutting
 * at paragraph, line, sentence, or word boundaries without producing empty chunks.
 */
export function chunkText(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (normalized.length === 0) {
    return [];
  }
  if (normalized.length <= CHUNK_SIZE) {
    return [normalized];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    if (normalized.length - start <= CHUNK_SIZE) {
      const tail = normalized.slice(start).trim();
      if (tail.length > 0) {
        chunks.push(tail);
      }
      break;
    }

    const maxEnd = start + CHUNK_SIZE;
    const end = findSplitIndex(normalized, start, maxEnd);
    const piece = normalized.slice(start, end).trim();
    if (piece.length > 0) {
      chunks.push(piece);
    }

    if (end >= normalized.length) {
      break;
    }

    start = advanceStartWithOverlap(normalized, start, end);
  }

  return chunks;
}

/**
 * Chunks an ordered array of page texts while preserving 1-based page numbers.
 */
export function chunkPages(pages: string[]): { page: number; content: string }[] {
  const results: { page: number; content: string }[] = [];

  for (let i = 0; i < pages.length; i++) {
    const pageNumber = i + 1;
    const pageChunks = chunkText(pages[i] ?? "");
    for (const content of pageChunks) {
      results.push({ page: pageNumber, content });
    }
  }

  return results;
}
