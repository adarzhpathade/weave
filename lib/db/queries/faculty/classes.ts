import "server-only";
import { and, asc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { findLowestTopic } from "@/components/faculty/classes/helpers";
import type {
  ClassRosterRow,
  ClassRosterWorkItem,
  ClassTopicProgress,
  ClassUnitProgress,
  FacultyAssignmentRow,
  FacultyClassCard,
  FacultyClassDetail,
  MarkStatus,
} from "@/components/faculty/types";
import { canTeach, type SessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import {
  assignmentDivisions,
  assignmentMarks,
  assignments,
  divisions,
  facultyTeaching,
  noteLinks,
  notes,
  students,
  topics,
  units,
} from "@/lib/db/schema";
import {
  computeClassProgress,
  type ClassProgressUnitInput,
  type CoveredStudentTopicPair,
  type StudentQuizScopeBest,
} from "@/lib/progress/class";
import { getBestQuizScores } from "../quizScores";
import { getFacultyAssignments } from "./assignments";
import { assignmentState, takesSubject } from "./shared";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function classKey(subjectId: string, divisionId: string): string {
  return `${subjectId}:${divisionId}`;
}

/**
 * Loads summary cards for every class taught by the signed-in faculty member,
 * ordered exactly as in `f.teaching`. Uses a fixed 5 parallel queries plus one
 * grouped quiz-score query scoped to those students (no N+1).
 */
export async function getFacultyClasses(f: SessionFaculty): Promise<FacultyClassCard[]> {
  if (f.teaching.length === 0) {
    return [];
  }

  const subjectIds = Array.from(new Set(f.teaching.map((cls) => cls.subjectId)));
  const divisionIds = Array.from(new Set(f.teaching.map((cls) => cls.divisionId)));
  const now = new Date();

  const [classStudentRows, unitTopicRows, coveredPairRows, assignmentRows, pastDueMarkRows] =
    await Promise.all([
      db
        .select({
          subjectId: facultyTeaching.subjectId,
          divisionId: facultyTeaching.divisionId,
          studentId: students.id,
          userId: students.userId,
        })
        .from(facultyTeaching)
        .innerJoin(divisions, eq(divisions.id, facultyTeaching.divisionId))
        .innerJoin(students, eq(students.divisionId, divisions.id))
        .where(
          and(
            eq(facultyTeaching.userId, f.userId),
            takesSubject(facultyTeaching.subjectId),
          ),
        ),
      db
        .select({
          subjectId: units.subjectId,
          unitId: units.id,
          topicId: topics.id,
          topicTitle: topics.title,
        })
        .from(units)
        .leftJoin(topics, eq(topics.unitId, units.id))
        .where(inArray(units.subjectId, subjectIds))
        .orderBy(asc(units.order), asc(topics.order)),
      // Privacy: only grouped (studentId, topicId) coverage pairs — never note titles, content, or ids.
      db
        .select({
          studentId: students.id,
          topicId: noteLinks.topicId,
        })
        .from(noteLinks)
        .innerJoin(notes, eq(noteLinks.noteId, notes.id))
        .innerJoin(students, eq(students.userId, notes.ownerId))
        .innerJoin(topics, eq(noteLinks.topicId, topics.id))
        .innerJoin(units, eq(topics.unitId, units.id))
        .where(
          and(
            isNotNull(noteLinks.topicId),
            inArray(students.divisionId, divisionIds),
            eq(students.status, "active"),
            inArray(units.subjectId, subjectIds),
          ),
        )
        .groupBy(students.id, noteLinks.topicId),
      db
        .select({
          assignmentId: assignments.id,
          subjectId: assignments.subjectId,
          divisionId: assignmentDivisions.divisionId,
          dueAt: assignments.dueAt,
        })
        .from(facultyTeaching)
        .innerJoin(assignments, eq(assignments.subjectId, facultyTeaching.subjectId))
        .innerJoin(
          assignmentDivisions,
          and(
            eq(assignmentDivisions.assignmentId, assignments.id),
            eq(assignmentDivisions.divisionId, facultyTeaching.divisionId),
          ),
        )
        .where(eq(facultyTeaching.userId, f.userId)),
      db
        .select({
          assignmentId: assignmentMarks.assignmentId,
          subjectId: facultyTeaching.subjectId,
          divisionId: facultyTeaching.divisionId,
          markedCount: sql<number>`count(*)::int`,
        })
        .from(facultyTeaching)
        .innerJoin(assignments, eq(assignments.subjectId, facultyTeaching.subjectId))
        .innerJoin(
          assignmentDivisions,
          and(
            eq(assignmentDivisions.assignmentId, assignments.id),
            eq(assignmentDivisions.divisionId, facultyTeaching.divisionId),
          ),
        )
        .innerJoin(divisions, eq(divisions.id, facultyTeaching.divisionId))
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
            eq(facultyTeaching.userId, f.userId),
            lte(assignments.dueAt, now),
            takesSubject(facultyTeaching.subjectId),
          ),
        )
        .groupBy(
          assignmentMarks.assignmentId,
          facultyTeaching.subjectId,
          facultyTeaching.divisionId,
        ),
    ]);

  const studentIdsByClass = new Map<string, string[]>();
  const studentIdByUser = new Map<string, string>();
  const classUserIds: string[] = [];

  for (const row of classStudentRows) {
    const key = classKey(row.subjectId, row.divisionId);
    let list = studentIdsByClass.get(key);
    if (!list) {
      list = [];
      studentIdsByClass.set(key, list);
    }
    list.push(row.studentId);

    if (typeof row.userId === "string" && row.userId.length > 0) {
      if (!studentIdByUser.has(row.userId)) {
        classUserIds.push(row.userId);
      }
      studentIdByUser.set(row.userId, row.studentId);
    }
  }

  const quizScoreRows = await getBestQuizScores(classUserIds, subjectIds);

  const quizScopesBySubject = new Map<string, StudentQuizScopeBest[]>();
  for (const row of quizScoreRows) {
    const studentId = studentIdByUser.get(row.userId);
    if (!studentId) {
      continue;
    }
    let scopes = quizScopesBySubject.get(row.subjectId);
    if (!scopes) {
      scopes = [];
      quizScopesBySubject.set(row.subjectId, scopes);
    }
    scopes.push({
      studentId,
      unitId: row.unitId,
      topicId: row.topicId,
      bestScore: row.bestScore,
    });
  }

  const unitsBySubject = new Map<string, Map<string, string[]>>();
  const topicTitleById = new Map<string, string>();
  for (const row of unitTopicRows) {
    let unitMap = unitsBySubject.get(row.subjectId);
    if (!unitMap) {
      unitMap = new Map<string, string[]>();
      unitsBySubject.set(row.subjectId, unitMap);
    }
    let topicIds = unitMap.get(row.unitId);
    if (!topicIds) {
      topicIds = [];
      unitMap.set(row.unitId, topicIds);
    }
    if (row.topicId !== null) {
      topicIds.push(row.topicId);
      if (row.topicTitle !== null && row.topicTitle !== undefined) {
        topicTitleById.set(row.topicId, row.topicTitle);
      }
    }
  }

  const coveredPairsByStudent = new Map<string, CoveredStudentTopicPair[]>();
  for (const row of coveredPairRows) {
    if (row.topicId === null) {
      continue;
    }
    let pairs = coveredPairsByStudent.get(row.studentId);
    if (!pairs) {
      pairs = [];
      coveredPairsByStudent.set(row.studentId, pairs);
    }
    pairs.push({ studentId: row.studentId, topicId: row.topicId });
  }

  const assignmentsByClass = new Map<string, { assignmentId: string; dueAt: Date }[]>();
  for (const row of assignmentRows) {
    const key = classKey(row.subjectId, row.divisionId);
    let list = assignmentsByClass.get(key);
    if (!list) {
      list = [];
      assignmentsByClass.set(key, list);
    }
    list.push({ assignmentId: row.assignmentId, dueAt: row.dueAt });
  }

  const markedCountByAssignmentClass = new Map<string, number>();
  for (const row of pastDueMarkRows) {
    const key = `${row.assignmentId}:${classKey(row.subjectId, row.divisionId)}`;
    markedCountByAssignmentClass.set(key, row.markedCount);
  }

  const nowMs = now.getTime();

  return f.teaching.map((cls) => {
    const key = classKey(cls.subjectId, cls.divisionId);
    const studentIds = studentIdsByClass.get(key) ?? [];
    const studentSet = new Set(studentIds);
    const studentCount = studentIds.length;

    const subjectUnitMap = unitsBySubject.get(cls.subjectId);
    const classUnits: ClassProgressUnitInput[] = subjectUnitMap
      ? Array.from(subjectUnitMap.entries(), ([id, topicIds]) => ({ id, topicIds }))
      : [];

    const classCoveredPairs: CoveredStudentTopicPair[] = [];
    for (const studentId of studentIds) {
      const pairs = coveredPairsByStudent.get(studentId);
      if (pairs) {
        for (const pair of pairs) {
          classCoveredPairs.push(pair);
        }
      }
    }

    const classQuizScopes = (quizScopesBySubject.get(cls.subjectId) ?? []).filter((scope) =>
      studentSet.has(scope.studentId),
    );

    const progress = computeClassProgress({
      units: classUnits,
      studentIds,
      coveredPairs: classCoveredPairs,
      quizScopes: classQuizScopes,
    });

    const lowestTopic = findLowestTopic(
      progress.units.map((unit) => ({
        topics: unit.topics.map((topic) => ({
          title: topicTitleById.get(topic.topicId) ?? "",
          coveredPercent: topic.coveredPercent,
        })),
      })),
      studentCount,
    );

    const classAssignments = assignmentsByClass.get(key) ?? [];
    let openAssignments = 0;
    let papersToMark = 0;

    for (const assignment of classAssignments) {
      if (assignment.dueAt.getTime() > nowMs) {
        openAssignments += 1;
      } else {
        const marked = markedCountByAssignmentClass.get(`${assignment.assignmentId}:${key}`) ?? 0;
        papersToMark += Math.max(0, studentCount - marked);
      }
    }

    return {
      ...cls,
      studentCount,
      averagePercent: progress.averagePercent,
      bands: progress.bands,
      lowestTopic,
      openAssignments,
      papersToMark,
    };
  });
}

/**
 * Loads full detail for one taught class (aggregate syllabus progress, band
 * counts, division-scoped assignments, and assignment-only student roster).
 * Returns null if IDs are not UUIDs or the faculty member does not teach this class.
 */
export async function getFacultyClassDetail(
  f: SessionFaculty,
  subjectId: string,
  divisionId: string,
): Promise<FacultyClassDetail | null> {
  if (!UUID_PATTERN.test(subjectId) || !UUID_PATTERN.test(divisionId)) {
    return null;
  }

  if (!canTeach(f, subjectId, divisionId)) {
    return null;
  }

  const classRef = f.teaching.find(
    (cls) => cls.subjectId === subjectId && cls.divisionId === divisionId,
  );
  if (!classRef) {
    return null;
  }

  const [classStudents, unitTopicRows, coveredPairRows, markRows, assignmentsResult] =
    await Promise.all([
      db
        .select({
          studentId: students.id,
          userId: students.userId,
          fullName: students.fullName,
          enrollmentNo: students.enrollmentNo,
        })
        .from(students)
        .innerJoin(divisions, eq(students.divisionId, divisions.id))
        .where(and(eq(students.divisionId, divisionId), takesSubject(subjectId)))
        .orderBy(asc(students.enrollmentNo)),
      db
        .select({
          unitId: units.id,
          unitOrder: units.order,
          unitTitle: units.title,
          topicId: topics.id,
          topicOrder: topics.order,
          topicTitle: topics.title,
        })
        .from(units)
        .leftJoin(topics, eq(topics.unitId, units.id))
        .where(eq(units.subjectId, subjectId))
        .orderBy(asc(units.order), asc(topics.order)),
      // Privacy: only grouped (studentId, topicId) coverage pairs — never note titles, content, or ids.
      db
        .select({
          studentId: students.id,
          topicId: noteLinks.topicId,
        })
        .from(noteLinks)
        .innerJoin(notes, eq(noteLinks.noteId, notes.id))
        .innerJoin(students, eq(students.userId, notes.ownerId))
        .innerJoin(divisions, eq(students.divisionId, divisions.id))
        .innerJoin(topics, eq(noteLinks.topicId, topics.id))
        .innerJoin(units, eq(topics.unitId, units.id))
        .where(
          and(
            isNotNull(noteLinks.topicId),
            eq(students.divisionId, divisionId),
            eq(units.subjectId, subjectId),
            takesSubject(subjectId),
          ),
        )
        .groupBy(students.id, noteLinks.topicId),
      db
        .select({
          assignmentId: assignmentMarks.assignmentId,
          studentId: assignmentMarks.studentId,
          status: assignmentMarks.status,
          marks: assignmentMarks.marks,
        })
        .from(assignmentMarks)
        .innerJoin(assignments, eq(assignmentMarks.assignmentId, assignments.id))
        .innerJoin(
          assignmentDivisions,
          and(
            eq(assignmentDivisions.assignmentId, assignments.id),
            eq(assignmentDivisions.divisionId, divisionId),
          ),
        )
        .innerJoin(students, eq(assignmentMarks.studentId, students.id))
        .innerJoin(divisions, eq(students.divisionId, divisions.id))
        .where(
          and(
            eq(assignments.subjectId, subjectId),
            eq(students.divisionId, divisionId),
            takesSubject(subjectId),
          ),
        ),
      getFacultyAssignments(f),
    ]);

  const studentIdByUser = new Map<string, string>();
  const classUserIds: string[] = [];
  for (const student of classStudents) {
    if (typeof student.userId === "string" && student.userId.length > 0) {
      if (!studentIdByUser.has(student.userId)) {
        classUserIds.push(student.userId);
      }
      studentIdByUser.set(student.userId, student.studentId);
    }
  }

  const quizScoreRows = await getBestQuizScores(classUserIds, [subjectId]);
  const quizScopes: StudentQuizScopeBest[] = [];
  for (const row of quizScoreRows) {
    const studentId = studentIdByUser.get(row.userId);
    if (!studentId) {
      continue;
    }
    quizScopes.push({
      studentId,
      unitId: row.unitId,
      topicId: row.topicId,
      bestScore: row.bestScore,
    });
  }

  const nowDate = new Date(assignmentsResult.now);
  const nowMs = nowDate.getTime();
  const studentCount = classStudents.length;

  const groupedUnits = new Map<
    string,
    { id: string; order: number; title: string; topics: { id: string; order: number; title: string }[] }
  >();

  for (const row of unitTopicRows) {
    let unitGroup = groupedUnits.get(row.unitId);
    if (!unitGroup) {
      unitGroup = {
        id: row.unitId,
        order: row.unitOrder,
        title: row.unitTitle,
        topics: [],
      };
      groupedUnits.set(row.unitId, unitGroup);
    }

    if (row.topicId !== null && row.topicOrder !== null && row.topicTitle !== null) {
      unitGroup.topics.push({
        id: row.topicId,
        order: row.topicOrder,
        title: row.topicTitle,
      });
    }
  }

  const orderedUnits = Array.from(groupedUnits.values());
  const coveredPairs: CoveredStudentTopicPair[] = [];
  for (const row of coveredPairRows) {
    if (row.topicId !== null) {
      coveredPairs.push({ studentId: row.studentId, topicId: row.topicId });
    }
  }

  const progress = computeClassProgress({
    units: orderedUnits.map((unit) => ({
      id: unit.id,
      topicIds: unit.topics.map((topic) => topic.id),
    })),
    studentIds: classStudents.map((student) => student.studentId),
    coveredPairs,
    quizScopes,
  });

  const progressByUnit = new Map(progress.units.map((unit) => [unit.unitId, unit]));

  const unitProgressList: ClassUnitProgress[] = orderedUnits.map((unit) => {
    const unitProgress = progressByUnit.get(unit.id);
    const coveredByTopic = new Map(
      unitProgress?.topics.map((topic) => [topic.topicId, topic.coveredPercent]) ?? [],
    );

    const topicProgressList: ClassTopicProgress[] = unit.topics.map((topic) => ({
      id: topic.id,
      order: topic.order,
      title: topic.title,
      coveredPercent: coveredByTopic.get(topic.id) ?? 0,
    }));

    return {
      id: unit.id,
      order: unit.order,
      title: unit.title,
      averagePercent: unitProgress?.averagePercent ?? 0,
      topics: topicProgressList,
    };
  });

  const divisionMarksByAssignment = new Map<
    string,
    {
      submitted: number;
      late: number;
      notSubmitted: number;
      marksSum: number;
      marksCount: number;
    }
  >();
  for (const row of markRows) {
    let counts = divisionMarksByAssignment.get(row.assignmentId);
    if (!counts) {
      counts = {
        submitted: 0,
        late: 0,
        notSubmitted: 0,
        marksSum: 0,
        marksCount: 0,
      };
      divisionMarksByAssignment.set(row.assignmentId, counts);
    }
    if (row.status === "submitted") {
      counts.submitted += 1;
    } else if (row.status === "late") {
      counts.late += 1;
    } else {
      counts.notSubmitted += 1;
    }
    if (
      (row.status === "submitted" || row.status === "late") &&
      row.marks !== null &&
      row.marks !== undefined
    ) {
      counts.marksSum += row.marks;
      counts.marksCount += 1;
    }
  }

  // Filter to this subject + division and recompute counts strictly for this division.
  const classAssignments: FacultyAssignmentRow[] = assignmentsResult.items
    .filter(
      (item) =>
        item.subjectId === subjectId && item.divisions.some((division) => division.id === divisionId),
    )
    .map((item) => {
      const counts = divisionMarksByAssignment.get(item.id) ?? {
        submitted: 0,
        late: 0,
        notSubmitted: 0,
        marksSum: 0,
        marksCount: 0,
      };
      const marked = counts.submitted + counts.late + counts.notSubmitted;
      const averageMarks =
        counts.marksCount > 0 ? counts.marksSum / counts.marksCount : null;
      const dueDate = new Date(item.dueAt);

      return {
        ...item,
        studentCount,
        submitted: counts.submitted,
        late: counts.late,
        notSubmitted: counts.notSubmitted,
        marked,
        averageMarks,
        marksCount: counts.marksCount,
        state: assignmentState({
          dueAt: dueDate,
          now: nowDate,
          marked,
          studentCount,
        }),
      };
    });

  let openAssignments = 0;
  let papersToMark = 0;
  const pastDueAssignments: FacultyAssignmentRow[] = [];

  for (const assignment of classAssignments) {
    if (new Date(assignment.dueAt).getTime() > nowMs) {
      openAssignments += 1;
    } else {
      pastDueAssignments.push(assignment);
      papersToMark += Math.max(0, studentCount - assignment.marked);
    }
  }

  pastDueAssignments.sort((a, b) => Date.parse(b.dueAt) - Date.parse(a.dueAt));

  const pastDueAssignmentIds = new Set(pastDueAssignments.map((assignment) => assignment.id));
  const markStatusByStudent = new Map<string, Map<string, MarkStatus>>();

  for (const row of markRows) {
    if (!pastDueAssignmentIds.has(row.assignmentId)) {
      continue;
    }
    let studentMarks = markStatusByStudent.get(row.studentId);
    if (!studentMarks) {
      studentMarks = new Map<string, MarkStatus>();
      markStatusByStudent.set(row.studentId, studentMarks);
    }
    studentMarks.set(row.assignmentId, row.status);
  }

  const roster: ClassRosterRow[] = classStudents.map((student) => {
    const studentMarks = markStatusByStudent.get(student.studentId);
    let submitted = 0;
    let late = 0;
    let notSubmitted = 0;
    let unmarked = 0;

    const work: ClassRosterWorkItem[] = pastDueAssignments.map((assignment) => {
      const status = studentMarks?.get(assignment.id) ?? null;
      if (status === "submitted") {
        submitted += 1;
      } else if (status === "late") {
        late += 1;
      } else if (status === "not_submitted") {
        notSubmitted += 1;
      } else {
        unmarked += 1;
      }

      return {
        assignmentId: assignment.id,
        title: assignment.title,
        dueAt: assignment.dueAt,
        status,
      };
    });

    return {
      studentId: student.studentId,
      fullName: student.fullName,
      enrollmentNo: student.enrollmentNo,
      submitted,
      late,
      notSubmitted,
      unmarked,
      work,
    };
  });

  const lowestTopic = findLowestTopic(unitProgressList, studentCount);

  return {
    ...classRef,
    studentCount,
    averagePercent: progress.averagePercent,
    bands: progress.bands,
    lowestTopic,
    openAssignments,
    papersToMark,
    now: assignmentsResult.now,
    units: unitProgressList,
    assignments: classAssignments,
    roster,
  };
}
