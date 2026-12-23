import "server-only";
import { and, asc, desc, eq, exists, inArray, or, sql } from "drizzle-orm";
import type { AnyColumn, SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type {
  AssignmentFormOptions,
  AssignmentFormValue,
  FacultyAssignmentRow,
  FacultyClassRef,
  MarkingData,
  MarkingStudent,
  MarkStatus,
} from "@/components/faculty/types";
import { canTeach } from "@/lib/auth/faculty";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import {
  assignmentDivisions,
  assignmentMarks,
  assignments,
  divisions,
  students,
  subjects,
  units,
} from "@/lib/db/schema";
import { assignmentState, dateToIst, takesSubject } from "./shared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/** Validates a real Gregorian calendar date in YYYY-MM-DD format (rejects e.g. 2026-02-30). */
export function isValidCalendarDate(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Validates 24-hour HH:mm time (00:00–23:59). */
export function isValidTime24(value: string): boolean {
  const match = TIME_RE.exec(value);
  if (!match) {
    return false;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export function formatUnitLabel(order: number | null, title: string | null): string | null {
  if (order === null || title === null) {
    return null;
  }
  return `${order} · ${title}`;
}

/**
 * SQL predicate matching any (subjectId, divisionId) pair taught by the faculty member.
 * Avoids cross-product matches between subjects and divisions.
 */
export function taughtPairsCondition(
  subjectCol: AnyColumn,
  divisionCol: AnyColumn,
  teaching: readonly Pick<FacultyClassRef, "subjectId" | "divisionId">[],
): SQL {
  const seen = new Set<string>();
  const pairs: SQL[] = [];

  for (const cls of teaching) {
    const key = `${cls.subjectId}:${cls.divisionId}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    const pair = and(eq(subjectCol, cls.subjectId), eq(divisionCol, cls.divisionId));
    if (pair) {
      pairs.push(pair);
    }
  }

  if (pairs.length === 0) {
    return sql`false`;
  }
  if (pairs.length === 1) {
    return pairs[0];
  }
  return or(...pairs) ?? sql`false`;
}

export type MaxMarksValidationResult =
  | { ok: true }
  | { ok: false; code: "MARKS_ABOVE_MAX"; message: string };

/**
 * Checks whether an updated maxMarks value conflicts with existing numeric marks.
 */
export function validateMaxMarksUpdate(
  newMaxMarks: number | null,
  highestGivenMark: number | null,
): MaxMarksValidationResult {
  if (highestGivenMark === null) {
    return { ok: true };
  }
  if (newMaxMarks === null) {
    return {
      ok: false,
      code: "MARKS_ABOVE_MAX",
      message: `Can't remove max marks while students already have marks up to ${highestGivenMark}.`,
    };
  }
  if (newMaxMarks < highestGivenMark) {
    return {
      ok: false,
      code: "MARKS_ABOVE_MAX",
      message: `Max marks can't be lower than the highest mark given (${highestGivenMark}).`,
    };
  }
  return { ok: true };
}

export type IncomingMarkRow = {
  studentId: string;
  status: MarkStatus | null;
  marks: number | null;
  remark: string | null;
};

export type ExistingMarkRow = {
  status: MarkStatus;
  marks: number | null;
  remark: string | null;
};

export type NormalizedMarkWrite = {
  studentId: string;
  status: MarkStatus;
  marks: number | null;
  remark: string | null;
};

export type MarkChangePlan =
  | { ok: false; code: "NOT_YOUR_CLASS" | "INVALID_INPUT"; message: string }
  | {
      ok: true;
      toUpsert: NormalizedMarkWrite[];
      toDelete: string[];
      toNotify: string[];
      saved: number;
    };

/**
 * Pure planner for saveMarks: enforces roster membership, maxMarks bounds,
 * not_submitted dropping marks, blank remarks becoming null, and minimal diffing.
 */
export function planMarkChanges(
  rows: readonly IncomingMarkRow[],
  existingByStudent: ReadonlyMap<string, ExistingMarkRow | null>,
  maxMarks: number | null,
): MarkChangePlan {
  const toUpsert: NormalizedMarkWrite[] = [];
  const toDelete: string[] = [];
  const toNotify: string[] = [];

  for (const row of rows) {
    if (!existingByStudent.has(row.studentId)) {
      return {
        ok: false,
        code: "NOT_YOUR_CLASS",
        message: "You don't teach this class.",
      };
    }

    const existing = existingByStudent.get(row.studentId) ?? null;

    if (row.status === null) {
      if (existing !== null) {
        toDelete.push(row.studentId);
      }
      continue;
    }

    let normalizedMarks: number | null = null;
    if (row.status !== "not_submitted" && row.marks !== null) {
      if (maxMarks === null) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          message: "This assignment doesn't accept marks.",
        };
      }
      if (!Number.isInteger(row.marks) || row.marks < 0 || row.marks > maxMarks) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          message: `Marks must be between 0 and ${maxMarks}.`,
        };
      }
      normalizedMarks = row.marks;
    }

    const trimmedRemark = row.remark?.trim() ?? "";
    const normalizedRemark = trimmedRemark.length > 0 ? trimmedRemark : null;

    const statusChanged = existing === null || existing.status !== row.status;
    const marksChanged =
      existing === null ? normalizedMarks !== null : existing.marks !== normalizedMarks;
    const remarkChanged =
      existing === null ? normalizedRemark !== null : existing.remark !== normalizedRemark;

    if (!statusChanged && !marksChanged && !remarkChanged) {
      continue;
    }

    toUpsert.push({
      studentId: row.studentId,
      status: row.status,
      marks: normalizedMarks,
      remark: normalizedRemark,
    });

    if (statusChanged || marksChanged) {
      toNotify.push(row.studentId);
    }
  }

  return {
    ok: true,
    toUpsert,
    toDelete,
    toNotify,
    saved: toUpsert.length + toDelete.length,
  };
}

export type AssignmentDivisionRowRaw = {
  id: string;
  title: string;
  subjectId: string;
  dueAt: Date;
  maxMarks: number | null;
  createdAt: Date;
  unitOrder: number | null;
  unitTitle: string | null;
  divisionId: string;
  divisionName: string;
  description?: string;
};

export type ClassAudienceCountRaw = {
  subjectId: string;
  divisionId: string;
  studentCount: number;
};

export type AssignmentMarkCountsRaw = {
  assignmentId: string;
  submitted: number;
  late: number;
  notSubmitted: number;
  marksCount?: number;
  averageMarks?: number | null;
};

/**
 * Pure assembler for getFacultyAssignments: scopes divisions/counts to taught classes,
 * computes canEdit over ALL divisions of each assignment, and orders by dueAt desc.
 */
export function buildFacultyAssignmentRows(
  teaching: readonly FacultyClassRef[],
  assignmentRows: readonly AssignmentDivisionRowRaw[],
  audienceCounts: readonly ClassAudienceCountRaw[],
  markCounts: readonly AssignmentMarkCountsRaw[],
  now: Date,
): FacultyAssignmentRow[] {
  const classByKey = new Map<string, FacultyClassRef>();
  for (const cls of teaching) {
    classByKey.set(`${cls.subjectId}:${cls.divisionId}`, cls);
  }

  const audienceByKey = new Map<string, number>();
  for (const row of audienceCounts) {
    audienceByKey.set(`${row.subjectId}:${row.divisionId}`, Number(row.studentCount) || 0);
  }

  const marksByAssignment = new Map<
    string,
    {
      submitted: number;
      late: number;
      notSubmitted: number;
      marksCount: number;
      averageMarks: number | null;
    }
  >();
  for (const row of markCounts) {
    marksByAssignment.set(row.assignmentId, {
      submitted: Number(row.submitted) || 0,
      late: Number(row.late) || 0,
      notSubmitted: Number(row.notSubmitted) || 0,
      marksCount: Number(row.marksCount) || 0,
      averageMarks: row.averageMarks ?? null,
    });
  }

  type GroupedAssignment = {
    id: string;
    title: string;
    subjectId: string;
    dueAt: Date;
    maxMarks: number | null;
    createdAt: Date;
    unitOrder: number | null;
    unitTitle: string | null;
    description: string;
    allDivisionIds: Set<string>;
    taughtDivisions: Map<string, { id: string; name: string }>;
  };

  const grouped = new Map<string, GroupedAssignment>();

  for (const row of assignmentRows) {
    let entry = grouped.get(row.id);
    if (!entry) {
      entry = {
        id: row.id,
        title: row.title,
        subjectId: row.subjectId,
        dueAt: row.dueAt,
        maxMarks: row.maxMarks,
        createdAt: row.createdAt,
        unitOrder: row.unitOrder,
        unitTitle: row.unitTitle,
        description: row.description ?? "",
        allDivisionIds: new Set<string>(),
        taughtDivisions: new Map<string, { id: string; name: string }>(),
      };
      grouped.set(row.id, entry);
    }

    entry.allDivisionIds.add(row.divisionId);
    if (classByKey.has(`${row.subjectId}:${row.divisionId}`)) {
      entry.taughtDivisions.set(row.divisionId, {
        id: row.divisionId,
        name: row.divisionName,
      });
    }
  }

  const assembled: { dueAtMs: number; createdAtMs: number; item: FacultyAssignmentRow }[] = [];

  for (const entry of grouped.values()) {
    const taughtDivs = Array.from(entry.taughtDivisions.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    if (taughtDivs.length === 0) {
      continue;
    }

    const firstClass = classByKey.get(`${entry.subjectId}:${taughtDivs[0].id}`);
    if (!firstClass) {
      continue;
    }

    let studentCount = 0;
    for (const div of taughtDivs) {
      studentCount += audienceByKey.get(`${entry.subjectId}:${div.id}`) ?? 0;
    }

    const counts = marksByAssignment.get(entry.id) ?? {
      submitted: 0,
      late: 0,
      notSubmitted: 0,
      marksCount: 0,
      averageMarks: null,
    };
    const marked = counts.submitted + counts.late + counts.notSubmitted;
    const canEdit =
      entry.allDivisionIds.size > 0 &&
      Array.from(entry.allDivisionIds).every((divId) =>
        classByKey.has(`${entry.subjectId}:${divId}`),
      );

    assembled.push({
      dueAtMs: entry.dueAt.getTime(),
      createdAtMs: entry.createdAt.getTime(),
      item: {
        id: entry.id,
        title: entry.title,
        subjectId: entry.subjectId,
        subjectCode: firstClass.subjectCode,
        subjectName: firstClass.subjectName,
        subjectShort: firstClass.subjectShort,
        colorIndex: firstClass.colorIndex,
        unitLabel: formatUnitLabel(entry.unitOrder, entry.unitTitle),
        dueAt: entry.dueAt.toISOString(),
        maxMarks: entry.maxMarks,
        divisions: taughtDivs,
        studentCount,
        submitted: counts.submitted,
        late: counts.late,
        notSubmitted: counts.notSubmitted,
        marked,
        state: assignmentState({
          dueAt: entry.dueAt,
          now,
          marked,
          studentCount,
        }),
        canEdit,
        description: entry.description,
        averageMarks: counts.averageMarks,
        marksCount: counts.marksCount,
      },
    });
  }

  assembled.sort((a, b) => b.dueAtMs - a.dueAtMs || b.createdAtMs - a.createdAtMs);
  return assembled.map((entry) => entry.item);
}

/**
 * Loads all assignments visible to the signed-in faculty member (teaching the subject in at
 * least one division of the assignment), with counts scoped to taught divisions + takesSubject.
 * Runs 3 queries in parallel.
 */
export async function getFacultyAssignments(
  f: SessionFaculty,
): Promise<{ now: string; items: FacultyAssignmentRow[] }> {
  const now = new Date();
  if (f.teaching.length === 0) {
    return { now: now.toISOString(), items: [] };
  }

  const taughtAd = alias(assignmentDivisions, "taught_ad");

  const [assignmentRows, audienceRows, markCountRows] = await Promise.all([
    db
      .select({
        id: assignments.id,
        title: assignments.title,
        subjectId: assignments.subjectId,
        dueAt: assignments.dueAt,
        maxMarks: assignments.maxMarks,
        createdAt: assignments.createdAt,
        unitOrder: units.order,
        unitTitle: units.title,
        divisionId: divisions.id,
        divisionName: divisions.name,
        description: assignments.description,
      })
      .from(assignments)
      .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
      .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
      .leftJoin(units, eq(units.id, assignments.unitId))
      .where(
        exists(
          db
            .select({ one: sql`1` })
            .from(taughtAd)
            .where(
              and(
                eq(taughtAd.assignmentId, assignments.id),
                taughtPairsCondition(assignments.subjectId, taughtAd.divisionId, f.teaching),
              ),
            ),
        ),
      )
      .orderBy(desc(assignments.dueAt), desc(assignments.createdAt), asc(divisions.name)),
    db
      .select({
        subjectId: subjects.id,
        divisionId: divisions.id,
        studentCount: sql<number>`count(${students.id})::int`,
      })
      .from(subjects)
      .innerJoin(divisions, taughtPairsCondition(subjects.id, divisions.id, f.teaching))
      .innerJoin(students, eq(students.divisionId, divisions.id))
      .where(takesSubject(subjects.id))
      .groupBy(subjects.id, divisions.id),
    db
      .select({
        assignmentId: assignments.id,
        submitted: sql<number>`count(*) filter (where ${assignmentMarks.status} = 'submitted')::int`,
        late: sql<number>`count(*) filter (where ${assignmentMarks.status} = 'late')::int`,
        notSubmitted: sql<number>`count(*) filter (where ${assignmentMarks.status} = 'not_submitted')::int`,
        marksCount: sql<number>`count(${assignmentMarks.marks}) filter (where ${assignmentMarks.status} in ('submitted', 'late'))::int`,
        averageMarks: sql<number | null>`avg(${assignmentMarks.marks}) filter (where ${assignmentMarks.status} in ('submitted', 'late'))::float8`,
      })
      .from(assignments)
      .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
      .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
      .innerJoin(students, eq(students.divisionId, divisions.id))
      .innerJoin(
        assignmentMarks,
        and(
          eq(assignmentMarks.assignmentId, assignments.id),
          eq(assignmentMarks.studentId, students.id),
        ),
      )
      .where(
        and(
          taughtPairsCondition(assignments.subjectId, divisions.id, f.teaching),
          takesSubject(assignments.subjectId),
        ),
      )
      .groupBy(assignments.id),
  ]);

  const items = buildFacultyAssignmentRows(
    f.teaching,
    assignmentRows,
    audienceRows,
    markCountRows,
    now,
  );

  return { now: now.toISOString(), items };
}

/**
 * Loads one assignment and its eligible student roster for marking (scoped to taught divisions
 * and active students taking the subject). Returns null if not found or not taught.
 */
export async function getMarkingData(
  f: SessionFaculty,
  assignmentId: string,
): Promise<MarkingData | null> {
  if (f.teaching.length === 0 || !isUuid(assignmentId)) {
    return null;
  }

  const now = new Date();

  const [assignmentRows, rosterRows] = await Promise.all([
    db
      .select({
        id: assignments.id,
        title: assignments.title,
        description: assignments.description,
        subjectId: assignments.subjectId,
        dueAt: assignments.dueAt,
        maxMarks: assignments.maxMarks,
        unitOrder: units.order,
        unitTitle: units.title,
        divisionId: divisions.id,
        divisionName: divisions.name,
      })
      .from(assignments)
      .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
      .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
      .leftJoin(units, eq(units.id, assignments.unitId))
      .where(eq(assignments.id, assignmentId))
      .orderBy(asc(divisions.name)),
    db
      .select({
        studentId: students.id,
        fullName: students.fullName,
        enrollmentNo: students.enrollmentNo,
        divisionId: divisions.id,
        divisionName: divisions.name,
        status: assignmentMarks.status,
        marks: assignmentMarks.marks,
        remark: assignmentMarks.remark,
      })
      .from(assignments)
      .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
      .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
      .innerJoin(students, eq(students.divisionId, divisions.id))
      .leftJoin(
        assignmentMarks,
        and(
          eq(assignmentMarks.assignmentId, assignments.id),
          eq(assignmentMarks.studentId, students.id),
        ),
      )
      .where(
        and(
          eq(assignments.id, assignmentId),
          taughtPairsCondition(assignments.subjectId, divisions.id, f.teaching),
          takesSubject(assignments.subjectId),
        ),
      )
      .orderBy(asc(divisions.name), asc(students.enrollmentNo), asc(students.fullName)),
  ]);

  const first = assignmentRows[0];
  if (!first) {
    return null;
  }

  const taughtDivisions: { id: string; name: string }[] = [];
  const allDivisionIds: string[] = [];
  for (const row of assignmentRows) {
    allDivisionIds.push(row.divisionId);
    if (canTeach(f, first.subjectId, row.divisionId)) {
      taughtDivisions.push({ id: row.divisionId, name: row.divisionName });
    }
  }

  if (taughtDivisions.length === 0) {
    return null;
  }

  const firstClass = f.teaching.find(
    (cls) => cls.subjectId === first.subjectId && cls.divisionId === taughtDivisions[0].id,
  );
  if (!firstClass) {
    return null;
  }

  let submitted = 0;
  let late = 0;
  let notSubmitted = 0;
  const givenMarks: number[] = [];

  const markingStudents: MarkingStudent[] = rosterRows.map((row) => {
    if ((row.status === "submitted" || row.status === "late") && row.marks !== null) {
      givenMarks.push(row.marks);
    }
    if (row.status === "submitted") {
      submitted += 1;
    } else if (row.status === "late") {
      late += 1;
    } else if (row.status === "not_submitted") {
      notSubmitted += 1;
    }

    return {
      studentId: row.studentId,
      fullName: row.fullName,
      enrollmentNo: row.enrollmentNo,
      divisionId: row.divisionId,
      divisionName: row.divisionName,
      status: row.status ?? null,
      marks: row.marks ?? null,
      remark: row.remark ?? null,
    };
  });

  const studentCount = markingStudents.length;
  const marked = submitted + late + notSubmitted;
  const canEdit = allDivisionIds.every((divId) => canTeach(f, first.subjectId, divId));

  return {
    now: now.toISOString(),
    assignment: {
      id: first.id,
      title: first.title,
      description: first.description,
      subjectId: first.subjectId,
      subjectCode: firstClass.subjectCode,
      subjectName: firstClass.subjectName,
      subjectShort: firstClass.subjectShort,
      colorIndex: firstClass.colorIndex,
      unitLabel: formatUnitLabel(first.unitOrder, first.unitTitle),
      dueAt: first.dueAt.toISOString(),
      maxMarks: first.maxMarks,
      divisions: taughtDivisions,
      studentCount,
      submitted,
      late,
      notSubmitted,
      marked,
      state: assignmentState({ dueAt: first.dueAt, now, marked, studentCount }),
      canEdit,
      averageMarks:
        givenMarks.length > 0
          ? givenMarks.reduce((sum, mark) => sum + mark, 0) / givenMarks.length
          : null,
      marksCount: givenMarks.length,
    },
    students: markingStudents,
  };
}

/**
 * Loads the teacher's classes and units grouped by subject for the New/Edit assignment form.
 */
export async function getAssignmentFormOptions(
  f: SessionFaculty,
): Promise<AssignmentFormOptions> {
  const now = new Date();
  if (f.teaching.length === 0) {
    return { now: now.toISOString(), classes: [], unitsBySubject: {} };
  }

  const subjectIds = Array.from(new Set(f.teaching.map((cls) => cls.subjectId)));
  const unitsBySubject: Record<string, { id: string; order: number; title: string }[]> = {};
  for (const subjectId of subjectIds) {
    unitsBySubject[subjectId] = [];
  }

  const unitRows = await db
    .select({
      id: units.id,
      subjectId: units.subjectId,
      order: units.order,
      title: units.title,
    })
    .from(units)
    .where(inArray(units.subjectId, subjectIds))
    .orderBy(asc(units.order), asc(units.title));

  for (const row of unitRows) {
    unitsBySubject[row.subjectId]?.push({
      id: row.id,
      order: row.order,
      title: row.title,
    });
  }

  return {
    now: now.toISOString(),
    classes: [...f.teaching],
    unitsBySubject,
  };
}

/**
 * Loads an assignment's editable fields if and only if the teacher teaches its subject
 * in EVERY division of the assignment (canEdit). Returns null otherwise.
 */
export async function getAssignmentForEdit(
  f: SessionFaculty,
  assignmentId: string,
): Promise<AssignmentFormValue | null> {
  if (f.teaching.length === 0 || !isUuid(assignmentId)) {
    return null;
  }

  const [assignmentRows, markCountRows] = await Promise.all([
    db
      .select({
        id: assignments.id,
        subjectId: assignments.subjectId,
        unitId: assignments.unitId,
        title: assignments.title,
        description: assignments.description,
        dueAt: assignments.dueAt,
        maxMarks: assignments.maxMarks,
        divisionId: divisions.id,
      })
      .from(assignments)
      .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
      .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
      .where(eq(assignments.id, assignmentId))
      .orderBy(asc(divisions.name)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(assignmentMarks)
      .where(eq(assignmentMarks.assignmentId, assignmentId)),
  ]);

  const first = assignmentRows[0];
  if (!first) {
    return null;
  }

  const divisionIds = assignmentRows.map((row) => row.divisionId);
  const canEdit =
    divisionIds.length > 0 && divisionIds.every((divId) => canTeach(f, first.subjectId, divId));
  if (!canEdit) {
    return null;
  }

  const { date: dueDate, time: dueTime } = dateToIst(first.dueAt);

  return {
    id: first.id,
    subjectId: first.subjectId,
    divisionIds,
    unitId: first.unitId,
    title: first.title,
    description: first.description,
    dueDate,
    dueTime,
    maxMarks: first.maxMarks,
    markedCount: Number(markCountRows[0]?.count ?? 0),
  };
}
