import "server-only";
import { and, asc, desc, eq, ilike, inArray, lte, or } from "drizzle-orm";
import {
  SEARCH_QUERY_MAX_LENGTH,
  SEARCH_QUERY_MIN_LENGTH,
  type SearchAssignmentResult,
  type SearchMaterialResult,
  type SearchNoteResult,
  type SearchPageData,
  type SearchTopicResult,
} from "@/components/search/types";
import type { SessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  assignmentDivisions,
  assignmentMarks,
  assignments,
  divisions,
  notes,
  programSubjects,
  resourceDivisions,
  resources,
  students,
  subjects,
  topics,
  units,
  users,
} from "@/lib/db/schema";
import { getVisibleSubjectIds } from "./visibleSubjects";

export { SEARCH_QUERY_MAX_LENGTH, SEARCH_QUERY_MIN_LENGTH };
export const SEARCH_GROUP_LIMIT = 8;

const EXCERPT_MAX_LENGTH = 140;

/** Trims and collapses whitespace, clamping the query to 100 characters. */
export function normalizeSearchQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, SEARCH_QUERY_MAX_LENGTH).trim();
}

/** Escapes PostgreSQL ILIKE wildcards (`%`, `_`) and the escape character (`\`). */
export function escapeIlikePattern(query: string): string {
  return query.replace(/[\\%_]/g, "\\$&");
}

/** Builds a parameter-safe substring ILIKE pattern with `%` / `_` / `\` escaped. */
export function toIlikeContainsPattern(normalizedQuery: string): string {
  return `%${escapeIlikePattern(normalizedQuery)}%`;
}

function stripMarkdownSnippet(markdown: string, maxLength = EXCERPT_MAX_LENGTH): string {
  const plain = markdown
    .replace(/^\s{0,3}#\s+[^\n]*\n?/, "")
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, " $1 ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[\[([^[\]]+)\]\]/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*([-*+]|\d+\.)\s+/gm, "")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\|/g, " ")
    .replace(/\r?\n+/g, " · ")
    .replace(/(?:\s*·\s*)+/g, " · ")
    .replace(/[ \t]+/g, " ")
    .replace(/^ · | · $/g, "")
    .trim();

  if (plain.length <= maxLength) {
    return plain;
  }

  const sliced = plain.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  const cutoff = lastSpace > Math.floor(maxLength * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${cutoff.trimEnd()}…`;
}

function formatUnitLabel(order: number | null, title: string | null): string | null {
  if (order === null || title === null) {
    return null;
  }
  return `${order} · ${title}`;
}

/**
 * Searches across topics (visible subjects only), the student's own private notes,
 * assignments shared with their division in visible subjects, and materials shared
 * with their division in visible subjects. Returns at most 8 rows per group, or
 * `null` if the student record is missing or inactive.
 */
export async function searchStudentContent(
  student: SessionStudent,
  rawQuery: string,
): Promise<SearchPageData | null> {
  if (!student.studentId || !student.userId) {
    return null;
  }

  const [studentRow] = await db
    .select({
      id: students.id,
      userId: students.userId,
      divisionId: divisions.id,
      divisionName: divisions.name,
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

  const query = normalizeSearchQuery(rawQuery);
  if (query.length < SEARCH_QUERY_MIN_LENGTH) {
    return {
      divisionCode: studentRow.divisionName,
      semester: studentRow.currentSemester,
      query,
      isIdle: true,
      topics: [],
      notes: [],
      assignments: [],
      materials: [],
    };
  }

  const pattern = toIlikeContainsPattern(query);
  const visibleSubjectIds = await getVisibleSubjectIds(
    studentRow.id,
    studentRow.programId,
    studentRow.currentSemester,
  );
  const visibleSubjectIdList = Array.from(visibleSubjectIds);
  const hasVisibleSubjects = visibleSubjectIdList.length > 0;

  const [planRows, topicRows, noteRows, assignmentRows, materialRows] = await Promise.all([
    hasVisibleSubjects
      ? db
          .select({
            subjectId: programSubjects.subjectId,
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
          .orderBy(asc(programSubjects.semester), asc(programSubjects.order), asc(subjects.code))
      : Promise.resolve([]),
    hasVisibleSubjects
      ? db
          .select({
            id: topics.id,
            title: topics.title,
            unitOrder: units.order,
            unitTitle: units.title,
            subjectId: subjects.id,
            subjectShort: subjects.shortName,
            subjectName: subjects.name,
          })
          .from(topics)
          .innerJoin(units, eq(topics.unitId, units.id))
          .innerJoin(subjects, eq(units.subjectId, subjects.id))
          .innerJoin(
            programSubjects,
            and(
              eq(programSubjects.subjectId, subjects.id),
              eq(programSubjects.programId, studentRow.programId),
              lte(programSubjects.semester, studentRow.currentSemester),
            ),
          )
          .where(
            and(
              inArray(subjects.id, visibleSubjectIdList),
              ilike(topics.title, pattern),
            ),
          )
          .orderBy(
            desc(programSubjects.semester),
            asc(programSubjects.order),
            asc(units.order),
            asc(topics.order),
          )
          .limit(SEARCH_GROUP_LIMIT)
      : Promise.resolve([]),
    db
      .select({
        id: notes.id,
        title: notes.title,
        contentMd: notes.contentMd,
        updatedAt: notes.updatedAt,
      })
      .from(notes)
      .where(
        and(
          eq(notes.ownerId, student.userId),
          or(ilike(notes.title, pattern), ilike(notes.contentMd, pattern)),
        ),
      )
      .orderBy(desc(notes.updatedAt), desc(notes.createdAt))
      .limit(SEARCH_GROUP_LIMIT),
    hasVisibleSubjects
      ? db
          .select({
            id: assignments.id,
            title: assignments.title,
            dueAt: assignments.dueAt,
            subjectId: subjects.id,
            subjectShort: subjects.shortName,
            subjectCode: subjects.code,
            markStatus: assignmentMarks.status,
          })
          .from(assignments)
          .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
          .innerJoin(subjects, eq(assignments.subjectId, subjects.id))
          .leftJoin(
            assignmentMarks,
            and(
              eq(assignmentMarks.assignmentId, assignments.id),
              eq(assignmentMarks.studentId, studentRow.id),
            ),
          )
          .where(
            and(
              eq(assignmentDivisions.divisionId, studentRow.divisionId),
              inArray(assignments.subjectId, visibleSubjectIdList),
              or(ilike(assignments.title, pattern), ilike(assignments.description, pattern)),
            ),
          )
          .orderBy(asc(assignments.dueAt), asc(assignments.createdAt))
          .limit(SEARCH_GROUP_LIMIT)
      : Promise.resolve([]),
    hasVisibleSubjects
      ? db
          .select({
            id: resources.id,
            title: resources.title,
            subjectId: subjects.id,
            subjectShort: subjects.shortName,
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
              or(
                ilike(resources.title, pattern),
                ilike(units.title, pattern),
                ilike(users.name, pattern),
              ),
            ),
          )
          .orderBy(desc(resources.createdAt))
          .limit(SEARCH_GROUP_LIMIT)
      : Promise.resolve([]),
  ]);

  const colorIndexBySubjectId = new Map<string, number>();
  const semesterCounters = new Map<number, number>();
  for (const row of planRows) {
    if (!visibleSubjectIds.has(row.subjectId)) {
      continue;
    }
    const nextPos = (semesterCounters.get(row.semester) ?? 0) + 1;
    semesterCounters.set(row.semester, nextPos);
    colorIndexBySubjectId.set(row.subjectId, nextPos);
  }

  const topicResults: SearchTopicResult[] = topicRows.map((row) => ({
    id: row.id,
    title: row.title,
    unitOrder: row.unitOrder,
    unitTitle: row.unitTitle,
    subjectId: row.subjectId,
    subjectShort: row.subjectShort,
    subjectName: row.subjectName,
    colorIndex: colorIndexBySubjectId.get(row.subjectId) ?? 1,
    href: `/subjects/${encodeURIComponent(row.subjectId)}`,
  }));

  const noteResults: SearchNoteResult[] = noteRows.map((row) => ({
    id: row.id,
    title: row.title,
    excerpt: stripMarkdownSnippet(row.contentMd),
    updatedAt: row.updatedAt.toISOString(),
    href: `/notes/${encodeURIComponent(row.id)}`,
  }));

  const assignmentResults: SearchAssignmentResult[] = assignmentRows.map((row) => ({
    id: row.id,
    title: row.title,
    subjectId: row.subjectId,
    subjectShort: row.subjectShort,
    subjectCode: row.subjectCode,
    colorIndex: colorIndexBySubjectId.get(row.subjectId) ?? 1,
    dueAt: row.dueAt.toISOString(),
    status: row.markStatus ?? "pending",
    href: `/assignments?open=${encodeURIComponent(row.id)}`,
  }));

  const materialResults: SearchMaterialResult[] = materialRows.map((row) => ({
    id: row.id,
    title: row.title,
    subjectId: row.subjectId,
    subjectShort: row.subjectShort,
    colorIndex: colorIndexBySubjectId.get(row.subjectId) ?? 1,
    unitOrder: row.unitOrder ?? null,
    unitLabel: formatUnitLabel(row.unitOrder, row.unitTitle),
    pageCount: row.pageCount ?? null,
    sizeBytes: row.sizeBytes,
    teacherName: row.teacherName ?? null,
    createdAt: row.createdAt.toISOString(),
    href: `/api/files/materials/${encodeURIComponent(row.id)}`,
  }));

  return {
    divisionCode: studentRow.divisionName,
    semester: studentRow.currentSemester,
    query,
    isIdle: false,
    topics: topicResults,
    notes: noteResults,
    assignments: assignmentResults,
    materials: materialResults,
  };
}
