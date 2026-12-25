export const MAX_CSV_BYTES = 500 * 1024;
export const MAX_CSV_ROWS = 500;

export type CsvImportKind = "students" | "teachers" | "syllabus";

export const CSV_TEMPLATES: Record<CsvImportKind, readonly string[]> = {
  students: [
    "enrollment_no",
    "full_name",
    "email",
    "program",
    "division",
    "admission_year",
    "phone",
  ],
  teachers: ["name", "email", "subject_code", "program", "division", "admission_year"],
  syllabus: [
    "program",
    "semester",
    "kind",
    "elective_group",
    "subject_code",
    "subject_name",
    "short_name",
    "unit_no",
    "unit_title",
    "topic",
  ],
};

export type ParsedCsvRow = {
  /** 1-based row number in the CSV file (header is row 1; first data row is row 2). */
  rowNumber: number;
  values: Record<string, string>;
};

export type ParseCsvResult =
  | {
      ok: true;
      separator: "," | ";";
      headers: string[];
      rows: ParsedCsvRow[];
    }
  | {
      ok: false;
      message: string;
    };

export function normalizeCsvHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function detectSeparator(text: string): "," | ";" {
  let commaCount = 0;
  let semicolonCount = 0;
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes) {
      if (ch === "\n" || ch === "\r") {
        break;
      }
      if (ch === ",") commaCount += 1;
      else if (ch === ";") semicolonCount += 1;
    }
  }

  return semicolonCount > commaCount ? ";" : ",";
}

type RawGridRow = {
  rowNumber: number;
  cells: string[];
};

function parseCsvGrid(
  input: string,
  separator: "," | ";",
): { ok: true; rows: RawGridRow[] } | { ok: false; message: string } {
  const rows: RawGridRow[] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;
  let justClosedQuote = false;
  let fieldStarted = false;
  let lineNumber = 1;
  let rowStartLine = 1;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
          justClosedQuote = true;
        }
      } else {
        if (ch === "\r") {
          if (input[i + 1] === "\n") {
            i += 1;
          }
          currentCell += "\n";
          lineNumber += 1;
        } else if (ch === "\n") {
          currentCell += "\n";
          lineNumber += 1;
        } else {
          currentCell += ch;
        }
      }
      continue;
    }

    if (justClosedQuote) {
      if (ch === " " || ch === "\t") {
        continue;
      }
      if (ch !== separator && ch !== "\r" && ch !== "\n") {
        return {
          ok: false,
          message: `Row ${rowStartLine} has unexpected text after a closing quote.`,
        };
      }
      justClosedQuote = false;
    }

    if (ch === '"' && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
      continue;
    }

    if (ch === '"' && fieldStarted) {
      return {
        ok: false,
        message: `Row ${rowStartLine} has an unexpected quote inside an unquoted cell.`,
      };
    }

    if (ch === separator) {
      currentRow.push(currentCell);
      currentCell = "";
      fieldStarted = false;
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") {
        i += 1;
      }
      currentRow.push(currentCell);
      if (currentRow.some((cell) => cell.trim() !== "")) {
        rows.push({ rowNumber: rowStartLine, cells: currentRow });
      }
      currentRow = [];
      currentCell = "";
      fieldStarted = false;
      lineNumber += 1;
      rowStartLine = lineNumber;
      continue;
    }

    if (!fieldStarted && (ch === " " || ch === "\t")) {
      currentCell += ch;
      continue;
    }

    fieldStarted = true;
    currentCell += ch;
  }

  if (inQuotes) {
    return {
      ok: false,
      message: `Row ${rowStartLine} has an unclosed quote.`,
    };
  }

  if (currentCell !== "" || currentRow.length > 0) {
    currentRow.push(currentCell);
    if (currentRow.some((cell) => cell.trim() !== "")) {
      rows.push({ rowNumber: rowStartLine, cells: currentRow });
    }
  }

  return { ok: true, rows };
}

/**
 * Pure CSV parser supporting RFC-4180 quotes, commas/line breaks inside quotes,
 * CRLF, UTF-8 BOM, `;` separator, and case/order-insensitive headers.
 * Enforces the 500 KB and 500 data-row limits.
 */
export function parseCsv(
  rawText: string,
  requiredHeaders: readonly string[],
  allowedHeaders?: readonly string[],
): ParseCsvResult {
  const byteLength = new TextEncoder().encode(rawText).length;
  if (byteLength > MAX_CSV_BYTES) {
    return {
      ok: false,
      message: "File is larger than 500 KB. Split it into smaller files.",
    };
  }

  const withoutBom = rawText.startsWith("\uFEFF") ? rawText.slice(1) : rawText;
  if (withoutBom.trim() === "") {
    return {
      ok: false,
      message: "The CSV file is empty.",
    };
  }

  const separator = detectSeparator(withoutBom);
  const grid = parseCsvGrid(withoutBom, separator);
  if (!grid.ok) {
    return grid;
  }

  const [headerRow, ...dataRows] = grid.rows;
  if (!headerRow) {
    return {
      ok: false,
      message: "The CSV file is empty.",
    };
  }

  const normalizedHeaders = headerRow.cells.map(normalizeCsvHeader);
  const seenHeaders = new Set<string>();
  for (const header of normalizedHeaders) {
    if (!header) {
      return {
        ok: false,
        message: "Header row has a blank column name.",
      };
    }
    if (seenHeaders.has(header)) {
      return {
        ok: false,
        message: `Duplicate column "${header}" in header row.`,
      };
    }
    seenHeaders.add(header);
  }

  const normalizedRequired = requiredHeaders.map(normalizeCsvHeader);
  const missing = normalizedRequired.filter((req) => !seenHeaders.has(req));
  if (missing.length > 0) {
    return {
      ok: false,
      message: `Missing required ${missing.length === 1 ? "column" : "columns"}: ${missing.join(", ")}.`,
    };
  }

  if (allowedHeaders) {
    const allowedSet = new Set(allowedHeaders.map(normalizeCsvHeader));
    const unknown = normalizedHeaders.filter((h) => !allowedSet.has(h));
    if (unknown.length > 0) {
      return {
        ok: false,
        message: `Unknown ${unknown.length === 1 ? "column" : "columns"}: ${unknown.join(", ")}.`,
      };
    }
  }

  if (dataRows.length === 0) {
    return {
      ok: false,
      message: "No data rows found under the header row.",
    };
  }

  if (dataRows.length > MAX_CSV_ROWS) {
    return {
      ok: false,
      message: `File has ${dataRows.length} rows. Maximum is ${MAX_CSV_ROWS} rows per import.`,
    };
  }

  const rows: ParsedCsvRow[] = [];
  for (const rawRow of dataRows) {
    if (rawRow.cells.length > normalizedHeaders.length) {
      return {
        ok: false,
        message: `Row ${rawRow.rowNumber} has ${rawRow.cells.length} columns, expected ${normalizedHeaders.length}.`,
      };
    }
    const values: Record<string, string> = {};
    for (let col = 0; col < normalizedHeaders.length; col += 1) {
      const key = normalizedHeaders[col]!;
      values[key] = (rawRow.cells[col] ?? "").trim();
    }
    rows.push({
      rowNumber: rawRow.rowNumber,
      values,
    });
  }

  return {
    ok: true,
    separator,
    headers: normalizedHeaders,
    rows,
  };
}

export function buildCsvTemplate(kind: CsvImportKind): string {
  return `${CSV_TEMPLATES[kind].join(",")}\n`;
}
