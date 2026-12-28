import { extractText, getDocumentProxy } from "unpdf";

const MAX_DECODED_IMAGE_BYTES = 16_777_216;

export type PdfExtractErrorReason = "too_long" | "unreadable";

export class PdfExtractError extends Error {
  constructor(
    readonly reason: PdfExtractErrorReason,
    message: string,
  ) {
    super(message);
    this.name = "PdfExtractError";
  }
}

/**
 * Normalizes extracted PDF page text: drops NUL characters, joins hyphenated
 * line breaks, and collapses noisy whitespace while keeping paragraph breaks.
 */
export function cleanExtractedPageText(text: string): string {
  return (
    text
      // Postgres UTF-8 text columns reject NUL bytes.
      .replace(/\0/g, "")
      .replace(/\r\n?/g, "\n")
      // Drop soft hyphens at line breaks and elsewhere.
      .replace(/\u00AD[ \t]*\n[ \t]*/g, "")
      .replace(/\u00AD/g, "")
      // Rejoin words broken across lines with a trailing hyphen.
      .replace(/([a-z])-[ \t]*\n[ \t]*([a-z])/g, "$1$2")
      .replace(/([A-Z]{2,})-[ \t]*\n[ \t]*([A-Z]{2,})/g, "$1$2")
      // Collapse horizontal runs to a single space without touching newlines.
      .replace(/[^\S\n]+/g, " ")
      .replace(/ *\n */g, "\n")
      // A line that goes on in lowercase was only wrapped by the page width (code lines end in ; { } ) and stay).
      .replace(/([^\n;{}):])\n(?=[a-z])/g, "$1 ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * Extracts and cleans text per page from raw PDF bytes using `unpdf`.
 * Destroys the underlying PDF.js loading task when done.
 */
export async function extractPdfPages(
  bytes: Uint8Array,
  options?: { maxPages?: number },
): Promise<string[]> {
  if (bytes.length === 0) {
    throw new PdfExtractError("unreadable", "Empty PDF file.");
  }

  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    // Copy so PDF.js taking ownership of the buffer does not detach caller bytes.
    pdf = await getDocumentProxy(bytes.slice(), {
      maxImageSize: MAX_DECODED_IMAGE_BYTES,
      verbosity: 0,
    });

    if (options?.maxPages !== undefined && pdf.numPages > options.maxPages) {
      throw new PdfExtractError(
        "too_long",
        `PDF has ${pdf.numPages} pages (limit ${options.maxPages}).`,
      );
    }

    const { text } = await extractText(pdf, { mergePages: false });
    return text.map(cleanExtractedPageText);
  } catch (error) {
    if (error instanceof PdfExtractError) {
      throw error;
    }
    const name = error instanceof Error ? error.name : "UnknownError";
    throw new PdfExtractError("unreadable", `Could not read PDF (${name}).`);
  } finally {
    if (pdf) {
      await pdf.loadingTask.destroy().catch(() => {});
    }
  }
}
