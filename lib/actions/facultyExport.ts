"use server";

import { z } from "zod";
import type { ExportCsvResult } from "@/components/faculty/export/csv";
import type { ActionResult } from "@/lib/actions/types";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getAssignmentExportData, getClassExportData } from "@/lib/db/queries/faculty/export";

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

const uuidSchema = z.string().uuid("Invalid identifier.");

const classExportSchema = z.object({
  subjectId: uuidSchema,
  divisionId: uuidSchema,
});

/** Exports marks for one assignment as an Excel-safe CSV scoped to the teacher's divisions. */
export async function exportAssignmentMarksCsv(
  assignmentId: string,
): Promise<ActionResult<ExportCsvResult>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = uuidSchema.safeParse(assignmentId);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid assignment.",
      },
    };
  }

  try {
    const result = await getAssignmentExportData(faculty, parsed.data);
    if (!result.ok) {
      return {
        ok: false,
        error: {
          code: result.code,
          message: result.message,
        },
      };
    }

    return { ok: true, data: result.data };
  } catch (error) {
    console.error("facultyExport.exportAssignmentMarksCsv failed:", error);
    return {
      ok: false,
      error: {
        code: "EXPORT_FAILED",
        message: "Couldn't export marks right now. Please try again.",
      },
    };
  }
}

/** Exports marks for a whole class across all assignments for one taught subject. */
export async function exportClassMarksCsv(input: {
  subjectId: string;
  divisionId: string;
}): Promise<ActionResult<ExportCsvResult>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = classExportSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid class.",
      },
    };
  }

  try {
    const result = await getClassExportData(
      faculty,
      parsed.data.subjectId,
      parsed.data.divisionId,
    );
    if (!result.ok) {
      return {
        ok: false,
        error: {
          code: result.code,
          message: result.message,
        },
      };
    }

    return { ok: true, data: result.data };
  } catch (error) {
    console.error("facultyExport.exportClassMarksCsv failed:", error);
    return {
      ok: false,
      error: {
        code: "EXPORT_FAILED",
        message: "Couldn't export marks right now. Please try again.",
      },
    };
  }
}
