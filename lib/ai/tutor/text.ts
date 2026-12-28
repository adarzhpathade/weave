import { NOT_COVERED_TEXT } from "@/lib/ai/prompts/tutor";

export const CONVERSATION_TITLE_MAX_CHARS = 60;

/**
 * Cuts a question at a word boundary to at most 60 characters for use as a
 * conversation title.
 */
export function formatConversationTitle(question: string): string {
  const normalized = question.trim().replace(/\s+/g, " ");
  if (normalized.length <= CONVERSATION_TITLE_MAX_CHARS) {
    return normalized;
  }

  const sliced = normalized.slice(0, CONVERSATION_TITLE_MAX_CHARS);
  if (normalized[CONVERSATION_TITLE_MAX_CHARS] === " ") {
    return sliced.trimEnd();
  }

  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > 0) {
    return sliced.slice(0, lastSpace).trimEnd();
  }

  return sliced;
}

/**
 * Returns true when `raw` could still grow into `NOT_COVERED_TEXT` as more
 * streamed deltas arrive.
 */
export function isNotCoveredPrefix(raw: string): boolean {
  const trimmedStart = raw.trimStart();
  if (trimmedStart.length === 0) {
    return true;
  }

  const trimmedEnd = trimmedStart.trimEnd();
  if (trimmedEnd.length > NOT_COVERED_TEXT.length) {
    return false;
  }

  return NOT_COVERED_TEXT.startsWith(trimmedStart) || trimmedEnd === NOT_COVERED_TEXT;
}

/**
 * Returns true when the completed model response represents `NOT_COVERED_TEXT`.
 */
export function isNotCoveredText(raw: string): boolean {
  const trimmed = raw.trim();
  const withoutTrailingPeriod = NOT_COVERED_TEXT.slice(0, -1);
  return trimmed === NOT_COVERED_TEXT || trimmed === withoutTrailingPeriod;
}

function cleanCitationsInProse(
  segment: string,
  validSourceNumbers: ReadonlySet<number>,
): string {
  const cleaned = segment.replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, (_match, inner: string) => {
    const numbers = inner
      .split(",")
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((num) => Number.isInteger(num) && validSourceNumbers.has(num));

    if (numbers.length === 0) {
      return "";
    }

    if (numbers.length === 1) {
      return `[${numbers[0]}]`;
    }

    return `[${numbers.join(", ")}]`;
  });

  return cleaned
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/(\S)[ \t]{2,}/g, "$1 ")
    .replace(/[ \t]+(?=\n)/g, "");
}

/**
 * Removes bracketed citation numbers (outside fenced code blocks and inline
 * code spans) that do not point to any source in `validSourceNumbers`.
 */
export function stripInvalidCitations(
  text: string,
  validSourceNumbers: ReadonlySet<number>,
): string {
  // Split around fenced code blocks (```...```) and inline code spans (`...`)
  // so array indexing inside code examples is never altered.
  const codeOrProsePattern = /(```[\s\S]*?```|`[^`\n]+`)/g;
  const parts = text.split(codeOrProsePattern);

  const rebuilt = parts
    .map((part, index) => (index % 2 === 1 ? part : cleanCitationsInProse(part, validSourceNumbers)))
    .join("");

  return rebuilt.trim();
}
