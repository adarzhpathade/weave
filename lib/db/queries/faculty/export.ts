import "server-only";
import { and, asc, eq, exists, sql } from "drizzle-orm";
import {
  buildAssignmentMarksCsv,
  buildClassMarksCsv,
  type AssignmentExportStudent,
  type ClassExportAssignment,
  type ClassExportMarkEntry,
  type ClassExportStudent,
  type ExportCsvResult,
} from "@/components/faculty/export/csv";
import { canTeach, type SessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import {
  assignmentDivisions,
  assignmentMarks,
  assignments,
  divisions,
  students,
  subjects,
} from "@/lib/db/schema";
import { isUuid, taughtPairsCondition } from "./assignments";
import { takesSubject } from "./shared";

export type ExportQueryResult =
  | { ok: true; data: ExportCsvResult }
  | { ok: false; code: "NOT_FOUND" | "NOT_YOUR_CLASS"; message: string };

const NOT_YOUR_CLASS_RESULT: ExportQueryResult = {
  ok: false,
  code: "NOT_YOUR_CLASS",
  message: "You don't teach this class.",
};

const NOT_FOUND_RESULT: ExportQueryResult = {
  ok: false,
  code: "NOT_FOUND",
  message: "Assignment not found.",
};

/**
 * Loads and formats one assignment's marks as an Excel-safe CSV in a single query.
 * Scopes divisions and students strictly to what the teacher teaches + active students
 * taking the subject; never fetches notes or topic progress.
 */
export async function getAssignmentExportData(
  f: SessionFaculty,
  assignmentId: string,
): Promise<ExportQueryResult> {
  if (!isUuid(assignmentId)) {
    return NOT_FOUND_RESULT;
  }
  if (f.teaching.length === 0) {
    return NOT_YOUR_CLASS_RESULT;
  }

  const rows = await db
    .select({
      assignmentId: assignments.id,
      assignmentTitle: assignments.title,
      maxMarks: assignments.maxMarks,
      subjectId: assignments.subjectId,
      subjectShort: subjects.shortName,
      divisionId: divisions.id,
      divisionName: divisions.name,
      studentId: students.id,
      enrollmentNo: students.enrollmentNo,
      fullName: students.fullName,
      status: assignmentMarks.status,
      marks: assignmentMarks.marks,
      remark: assignmentMarks.remark,
    })
    .from(assignments)
    .innerJoin(subjects, eq(subjects.id, assignments.subjectId))
    .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
    .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
    .leftJoin(
      students,
      and(
        eq(students.divisionId, divisions.id),
        takesSubject(assignments.subjectId),
        taughtPairsCondition(assignments.subjectId, divisions.id, f.teaching),
      ),
    )
    .leftJoin(
      assignmentMarks,
      and(
        eq(assignmentMarks.assignmentId, assignments.id),
        eq(assignmentMarks.studentId, students.id),
      ),
    )
    .where(eq(assignments.id, assignmentId))
    .orderBy(asc(divisions.name), asc(students.enrollmentNo), asc(students.fullName));

  if (rows.length === 0) {
    return NOT_FOUND_RESULT;
  }

  const taughtRows = rows.filter((row) => canTeach(f, row.subjectId, row.divisionId));
  const firstTaught = taughtRows[0];
  if (!firstTaught) {
    return NOT_YOUR_CLASS_RESULT;
  }

  const seenStudents = new Set<string>();
  const studentRows: AssignmentExportStudent[] = [];

  for (const row of taughtRows) {
    if (row.studentId === null || row.enrollmentNo === null || row.fullName === null) {
      continue;
    }
    if (seenStudents.has(row.studentId)) {
      continue;
    }
    seenStudents.add(row.studentId);

    studentRows.push({
      enrollmentNo: row.enrollmentNo,
      fullName: row.fullName,
      divisionName: row.divisionName,
      status: row.status ?? null,
      marks: row.marks ?? null,
      remark: row.remark ?? null,
    });
  }

  return {
    ok: true,
    data: buildAssignmentMarksCsv({
      subjectShort: firstTaught.subjectShort,
      title: firstTaught.assignmentTitle,
      maxMarks: firstTaught.maxMarks,
      students: studentRows,
    }),
  };
}

/**
 * Loads and formats a whole class's marks across every assignment for the taught subject
 * in a single query. Never fetches notes or topic progress.
 */
export async function getClassExportData(
  f: SessionFaculty,
  subjectId: string,
  divisionId: string,
): Promise<ExportQueryResult> {
  if (!isUuid(subjectId) || !isUuid(divisionId)) {
    return NOT_YOUR_CLASS_RESULT;
  }

  const classRef = f.teaching.find(
    (cls) => cls.subjectId === subjectId && cls.divisionId === divisionId,
  );
  if (!classRef) {
    return NOT_YOUR_CLASS_RESULT;
  }

  const rows = await db
    .select({
      studentId: students.id,
      enrollmentNo: students.enrollmentNo,
      fullName: students.fullName,
      assignmentId: assignments.id,
      assignmentTitle: assignments.title,
      maxMarks: assignments.maxMarks,
      dueAt: assignments.dueAt,
      assignmentCreatedAt: assignments.createdAt,
      status: assignmentMarks.status,
      marks: assignmentMarks.marks,
    })
    .from(divisions)
    .leftJoin(
      students,
      and(eq(students.divisionId, divisions.id), takesSubject(subjectId)),
    )
    .leftJoin(
      assignments,
      and(
        eq(assignments.subjectId, subjectId),
        exists(
          db
            .select({ one: sql`1` })
            .from(assignmentDivisions)
            .where(
              and(
                eq(assignmentDivisions.assignmentId, assignments.id),
                eq(assignmentDivisions.divisionId, divisionId),
              ),
            ),
        ),
      ),
    )
    .leftJoin(
      assignmentMarks,
      and(
        eq(assignmentMarks.assignmentId, assignments.id),
        eq(assignmentMarks.studentId, students.id),
      ),
    )
    .where(eq(divisions.id, divisionId))
    .orderBy(
      asc(students.enrollmentNo),
      asc(students.fullName),
      asc(assignments.dueAt),
      asc(assignments.createdAt),
    );

  const studentMap = new Map<string, ClassExportStudent>();
  const assignmentMap = new Map<
    string,
    ClassExportAssignment & { dueAtMs: number; createdAtMs: number }
  >();
  const seenMarks = new Set<string>();
  const markEntries: ClassExportMarkEntry[] = [];

  for (const row of rows) {
    if (
      row.studentId !== null &&
      row.enrollmentNo !== null &&
      row.fullName !== null &&
      !studentMap.has(row.studentId)
    ) {
      studentMap.set(row.studentId, {
        studentId: row.studentId,
        enrollmentNo: row.enrollmentNo,
        fullName: row.fullName,
      });
    }

    if (
      row.assignmentId !== null &&
      row.assignmentTitle !== null &&
      !assignmentMap.has(row.assignmentId)
    ) {
      assignmentMap.set(row.assignmentId, {
        id: row.assignmentId,
        title: row.assignmentTitle,
        maxMarks: row.maxMarks ?? null,
        dueAtMs: row.dueAt instanceof Date ? row.dueAt.getTime() : 0,
        createdAtMs:
          row.assignmentCreatedAt instanceof Date ? row.assignmentCreatedAt.getTime() : 0,
      });
    }

    if (row.studentId !== null && row.assignmentId !== null) {
      const markKey = `${row.studentId}:${row.assignmentId}`;
      if (!seenMarks.has(markKey)) {
        seenMarks.add(markKey);
        markEntries.push({
          studentId: row.studentId,
          assignmentId: row.assignmentId,
          status: row.status ?? null,
          marks: row.marks ?? null,
        });
      }
    }
  }

  const orderedAssignments = Array.from(assignmentMap.values())
    .sort((a, b) => a.dueAtMs - b.dueAtMs || a.createdAtMs - b.createdAtMs)
    .map(({ id, title, maxMarks }) => ({ id, title, maxMarks }));

  return {
    ok: true,
    data: buildClassMarksCsv({
      subjectShort: classRef.subjectShort,
      divisionName: classRef.divisionName,
      assignments: orderedAssignments,
      students: Array.from(studentMap.values()),
      marks: markEntries,
    }),
  };
}
