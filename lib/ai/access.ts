import "server-only";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import type { SessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getVisibleSubjectIds } from "@/lib/db/queries/visibleSubjects";
import { divisions, resourceDivisions, resources, students } from "@/lib/db/schema";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type StudentAiScope = {
  studentId: string;
  userId: string;
  divisionId: string;
  subjectIds: string[];
};

/**
 * Resolves the signed-in active student's AI access scope (their division and
 * visible subjects across open semesters and picked electives).
 */
export async function getStudentAiScope(student: SessionStudent): Promise<StudentAiScope | null> {
  const [row] = await db
    .select({
      studentId: students.id,
      divisionId: divisions.id,
      programId: divisions.programId,
      currentSemester: divisions.currentSemester,
    })
    .from(students)
    .innerJoin(divisions, eq(students.divisionId, divisions.id))
    .where(
      and(
        eq(students.id, student.studentId),
        eq(students.userId, student.userId),
        eq(students.status, "active"),
      ),
    )
    .limit(1);

  if (!row) {
    return null;
  }

  const visibleSubjectIds = await getVisibleSubjectIds(
    row.studentId,
    row.programId,
    row.currentSemester,
  );

  return {
    studentId: row.studentId,
    userId: student.userId,
    divisionId: row.divisionId,
    subjectIds: Array.from(visibleSubjectIds).sort(),
  };
}

/**
 * Returns sorted IDs of ready resources in `subjectId` (and optionally `unitId`
 * or whole-subject material) that are shared with the student's division.
 */
export async function getEligibleResourceIds(
  scope: StudentAiScope,
  subjectId: string,
  unitId?: string,
): Promise<string[]> {
  if (!UUID_PATTERN.test(subjectId) || !scope.subjectIds.includes(subjectId)) {
    return [];
  }
  if (unitId !== undefined && !UUID_PATTERN.test(unitId)) {
    return [];
  }

  const rows = await db
    .select({ id: resources.id })
    .from(resources)
    .innerJoin(resourceDivisions, eq(resourceDivisions.resourceId, resources.id))
    .where(
      and(
        eq(resources.subjectId, subjectId),
        eq(resources.status, "ready"),
        eq(resourceDivisions.divisionId, scope.divisionId),
        unitId !== undefined
          ? or(eq(resources.unitId, unitId), isNull(resources.unitId))
          : undefined,
      ),
    )
    .orderBy(asc(resources.id));

  return rows.map((row) => row.id);
}
