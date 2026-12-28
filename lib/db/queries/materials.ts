import "server-only";
import { and, asc, desc, eq, inArray, lte } from "drizzle-orm";
import type { MaterialRow, MaterialsPageData } from "@/components/materials/types";
import type { SessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  divisions,
  programSubjects,
  resourceDivisions,
  resources,
  students,
  subjects,
  units,
  users,
} from "@/lib/db/schema";
import { getVisibleSubjectIds } from "./visibleSubjects";

function formatUnitLabel(order: number | null, title: string | null): string | null {
  if (order === null || title === null) {
    return null;
  }
  return `${order} · ${title}`;
}

/**
 * Loads all course materials shared with the signed-in active student's
 * division across their visible subjects, regardless of AI indexing status.
 */
export async function getMaterialsPage(
  student: SessionStudent,
): Promise<MaterialsPageData | null> {
  const [studentRow] = await db
    .select({
      id: students.id,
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

  if (!studentRow) {
    return null;
  }

  const now = new Date();
  const [visibleSubjectIds, planRows] = await Promise.all([
    getVisibleSubjectIds(studentRow.id, studentRow.programId, studentRow.currentSemester),
    db
      .select({
        id: subjects.id,
        shortName: subjects.shortName,
        name: subjects.name,
        semester: programSubjects.semester,
      })
      .from(programSubjects)
      .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
      .where(
        and(
          eq(programSubjects.programId, studentRow.programId),
          lte(programSubjects.semester, studentRow.currentSemester),
        ),
      )
      .orderBy(asc(programSubjects.semester), asc(programSubjects.order), asc(subjects.code)),
  ]);

  if (visibleSubjectIds.size === 0) {
    return {
      now: now.toISOString(),
      subjects: [],
      items: [],
    };
  }

  const visibleSubjectIdList = Array.from(visibleSubjectIds);
  const colorIndexBySubjectId = new Map<string, number>();
  const subjectInfoById = new Map<
    string,
    { id: string; shortName: string; name: string; colorIndex: number; semester: number }
  >();
  const semesterCounters = new Map<number, number>();

  for (const row of planRows) {
    if (!visibleSubjectIds.has(row.id)) {
      continue;
    }
    const nextPos = (semesterCounters.get(row.semester) ?? 0) + 1;
    semesterCounters.set(row.semester, nextPos);
    colorIndexBySubjectId.set(row.id, nextPos);
    subjectInfoById.set(row.id, {
      id: row.id,
      shortName: row.shortName,
      name: row.name,
      colorIndex: nextPos,
      semester: row.semester,
    });
  }

  const resourceRows = await db
    .select({
      id: resources.id,
      title: resources.title,
      subjectId: subjects.id,
      subjectShortName: subjects.shortName,
      unitId: resources.unitId,
      unitOrder: units.order,
      unitTitle: units.title,
      pageCount: resources.pageCount,
      sizeBytes: resources.sizeBytes,
      teacherName: users.name,
      createdAt: resources.createdAt,
    })
    .from(resources)
    .innerJoin(resourceDivisions, eq(resourceDivisions.resourceId, resources.id))
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .leftJoin(units, eq(resources.unitId, units.id))
    .leftJoin(users, eq(resources.uploadedBy, users.id))
    .where(
      and(
        eq(resourceDivisions.divisionId, studentRow.divisionId),
        inArray(resources.subjectId, visibleSubjectIdList),
      ),
    )
    .orderBy(desc(resources.createdAt));

  const items: MaterialRow[] = resourceRows.map((row) => ({
    id: row.id,
    title: row.title,
    subjectId: row.subjectId,
    subjectShortName: row.subjectShortName,
    colorIndex: colorIndexBySubjectId.get(row.subjectId) ?? 1,
    unitId: row.unitId ?? null,
    unitLabel: formatUnitLabel(row.unitOrder, row.unitTitle),
    pageCount: row.pageCount ?? null,
    sizeBytes: row.sizeBytes,
    teacherName: row.teacherName ?? null,
    createdAt: row.createdAt.toISOString(),
    href: `/api/files/materials/${row.id}`,
  }));

  const itemSubjectIds = new Set(items.map((item) => item.subjectId));

  const subjectsList: MaterialsPageData["subjects"] = [];
  for (const info of subjectInfoById.values()) {
    if (info.semester === studentRow.currentSemester || itemSubjectIds.has(info.id)) {
      subjectsList.push({
        id: info.id,
        shortName: info.shortName,
        name: info.name,
        colorIndex: info.colorIndex,
      });
    }
  }

  return {
    now: now.toISOString(),
    subjects: subjectsList,
    items,
  };
}
