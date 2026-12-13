import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { divisions, pyqQuestions, students, units } from "@/lib/db/schema";
import { getVisibleSubjectIds } from "./visibleSubjects";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EXAM_MONTH_ORDER: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export type UnitPyqItem = {
  exam: string;
  year: number;
  questionNo: string;
  text: string;
  marks: number | null;
};

export type SubjectPyqCount = {
  unitId: string;
  count: number;
};

function parseExamMonth(exam: string): number {
  const token = exam.trim().slice(0, 3).toLowerCase();
  return EXAM_MONTH_ORDER[token] ?? 0;
}

/**
 * Sorts PYQ items newest exam first (year desc, month desc), then by question
 * number in natural ascending order within the same exam paper.
 */
export function sortPyqsNewestFirst(items: readonly UnitPyqItem[]): UnitPyqItem[] {
  return [...items].sort((a, b) => {
    if (b.year !== a.year) {
      return b.year - a.year;
    }
    const monthDiff = parseExamMonth(b.exam) - parseExamMonth(a.exam);
    if (monthDiff !== 0) {
      return monthDiff;
    }
    return a.questionNo.localeCompare(b.questionNo, "en", { numeric: true });
  });
}

async function loadStudentContext(studentId: string) {
  const [studentRow] = await db
    .select({
      programId: divisions.programId,
      currentSemester: divisions.currentSemester,
    })
    .from(students)
    .innerJoin(divisions, eq(students.divisionId, divisions.id))
    .where(eq(students.id, studentId))
    .limit(1);

  return studentRow ?? null;
}

/**
 * Returns previous-year questions for a single unit (newest exam first),
 * scoped to subjects visible to the student. Returns [] if the unit's subject
 * is not visible to the student.
 */
export async function getUnitPyqs(studentId: string, unitId: string): Promise<UnitPyqItem[]> {
  if (!UUID_PATTERN.test(studentId) || !UUID_PATTERN.test(unitId)) {
    return [];
  }

  const studentRow = await loadStudentContext(studentId);
  if (!studentRow) {
    return [];
  }

  const visibleSubjectIds = await getVisibleSubjectIds(
    studentId,
    studentRow.programId,
    studentRow.currentSemester,
  );
  if (visibleSubjectIds.size === 0) {
    return [];
  }

  const rows = await db
    .select({
      exam: pyqQuestions.exam,
      year: pyqQuestions.year,
      questionNo: pyqQuestions.questionNo,
      text: pyqQuestions.text,
      marks: pyqQuestions.marks,
    })
    .from(pyqQuestions)
    .innerJoin(units, eq(pyqQuestions.unitId, units.id))
    .where(
      and(
        eq(pyqQuestions.unitId, unitId),
        inArray(units.subjectId, Array.from(visibleSubjectIds)),
      ),
    )
    .orderBy(desc(pyqQuestions.year), asc(pyqQuestions.questionNo));

  return sortPyqsNewestFirst(rows);
}

/**
 * Returns per-unit PYQ counts for a subject (ordered by unit order), scoped to
 * subjects visible to the student. Returns [] if the student cannot see the subject.
 */
export async function getSubjectPyqCounts(
  studentId: string,
  subjectId: string,
): Promise<SubjectPyqCount[]> {
  if (!UUID_PATTERN.test(studentId) || !UUID_PATTERN.test(subjectId)) {
    return [];
  }

  const studentRow = await loadStudentContext(studentId);
  if (!studentRow) {
    return [];
  }

  const visibleSubjectIds = await getVisibleSubjectIds(
    studentId,
    studentRow.programId,
    studentRow.currentSemester,
  );
  if (!visibleSubjectIds.has(subjectId)) {
    return [];
  }

  return db
    .select({
      unitId: units.id,
      count: sql<number>`count(${pyqQuestions.id})::int`,
    })
    .from(units)
    .leftJoin(pyqQuestions, eq(pyqQuestions.unitId, units.id))
    .where(eq(units.subjectId, subjectId))
    .groupBy(units.id, units.order)
    .orderBy(asc(units.order));
}
