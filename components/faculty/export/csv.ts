import type { MarkStatus } from "@/components/faculty/types";

export const UTF8_BOM = "\uFEFF";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const NEEDS_QUOTING_RE = /[",\r\n]/;

export type CsvCellValue = string | number | null | undefined;

export type ExportCsvResult = {
  filename: string;
  csv: string;
};

export type AssignmentExportStudent = {
  enrollmentNo: string;
  fullName: string;
  divisionName: string;
  status: MarkStatus | null;
  marks: number | null;
  remark: string | null;
};

export type AssignmentExportInput = {
  subjectShort: string;
  title: string;
  maxMarks: number | null;
  students: readonly AssignmentExportStudent[];
};

export type ClassExportAssignment = {
  id: string;
  title: string;
  maxMarks: number | null;
};

export type ClassExportStudent = {
  studentId: string;
  enrollmentNo: string;
  fullName: string;
};

export type ClassExportMarkEntry = {
  studentId: string;
  assignmentId: string;
  status: MarkStatus | null;
  marks: number | null;
};

export type ClassExportInput = {
  subjectShort: string;
  divisionName: string;
  assignments: readonly ClassExportAssignment[];
  students: readonly ClassExportStudent[];
  marks: readonly ClassExportMarkEntry[];
};

const MARK_STATUS_LABELS: Record<MarkStatus, string> = {
  submitted: "Submitted",
  late: "Late",
  not_submitted: "Not submitted",
};

/** Formats a mark status into its human-readable spreadsheet label. */
export function formatMarkStatusLabel(status: MarkStatus | null): string {
  if (status === null) {
    return "Not marked";
  }
  return MARK_STATUS_LABELS[status];
}

/**
 * Neutralises spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR)
 * and applies RFC 4180 quoting (`"`, `,`, `\r`, `\n`).
 */
export function formatCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  const raw = String(value);
  const safe = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  if (NEEDS_QUOTING_RE.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Builds an Excel-friendly CSV string with UTF-8 BOM, RFC 4180 quoting,
 * formula-injection protection, and CRLF line endings.
 */
export function buildCsv(
  headers: readonly string[],
  rows: readonly (readonly CsvCellValue[])[],
): string {
  const lines = [
    headers.map(formatCsvCell).join(","),
    ...rows.map((row) => row.map(formatCsvCell).join(",")),
  ];
  return `${UTF8_BOM}${lines.join("\r\n")}\r\n`;
}

function slugPart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Builds a lowercase, filesystem-safe `.csv` filename from descriptive parts. */
export function buildExportFilename(...parts: readonly string[]): string {
  const cleaned = parts.map(slugPart).filter((part) => part.length > 0);
  const base = cleaned.length > 0 ? cleaned.join("-") : "marks-export";
  return `${base}.csv`;
}

/** Builds the CSV payload for a single assignment's student marks. */
export function buildAssignmentMarksCsv(input: AssignmentExportInput): ExportCsvResult {
  const headers = [
    "Enrollment no",
    "Name",
    "Class",
    "Status",
    "Marks",
    "Max marks",
    "Remark",
  ];

  const maxMarksCell: CsvCellValue = input.maxMarks !== null ? input.maxMarks : "";

  const rows = input.students.map((student) => {
    const hasNumericMarks =
      (student.status === "submitted" || student.status === "late") && student.marks !== null;

    return [
      student.enrollmentNo,
      student.fullName,
      student.divisionName,
      formatMarkStatusLabel(student.status),
      hasNumericMarks ? student.marks : "",
      maxMarksCell,
      student.status === null ? "" : (student.remark ?? ""),
    ];
  });

  return {
    filename: buildExportFilename(input.subjectShort, input.title, "marks"),
    csv: buildCsv(headers, rows),
  };
}

/** Builds the CSV payload for a whole class across all of its assignments in a subject. */
export function buildClassMarksCsv(input: ClassExportInput): ExportCsvResult {
  const assignmentHeaders = input.assignments.map((assignment) =>
    assignment.maxMarks !== null
      ? `${assignment.title} (${assignment.maxMarks})`
      : assignment.title,
  );

  const headers = ["Enrollment no", "Name", ...assignmentHeaders, "Total marks", "Total max"];

  const markLookup = new Map<string, ClassExportMarkEntry>();
  for (const entry of input.marks) {
    markLookup.set(`${entry.studentId}:${entry.assignmentId}`, entry);
  }

  let totalMax = 0;
  for (const assignment of input.assignments) {
    if (assignment.maxMarks !== null) {
      totalMax += assignment.maxMarks;
    }
  }

  const rows = input.students.map((student) => {
    let totalMarks = 0;

    const assignmentCells: CsvCellValue[] = input.assignments.map((assignment) => {
      const entry = markLookup.get(`${student.studentId}:${assignment.id}`);
      const status = entry?.status ?? null;
      const marks = entry?.marks ?? null;

      if ((status === "submitted" || status === "late") && marks !== null) {
        if (assignment.maxMarks !== null) {
          totalMarks += marks;
        }
        return marks;
      }

      return formatMarkStatusLabel(status);
    });

    return [student.enrollmentNo, student.fullName, ...assignmentCells, totalMarks, totalMax];
  });

  return {
    filename: buildExportFilename(input.subjectShort, input.divisionName, "marks"),
    csv: buildCsv(headers, rows),
  };
}
