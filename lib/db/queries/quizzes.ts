import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type {
  QuizPlayData,
  QuizSubjectBlock,
  QuizTopicRow,
  QuizUnitRow,
  QuizzesPageData,
} from "@/components/quizzes/types";
import { getStudentAiScope } from "@/lib/ai/access";
import { isAiConfigured } from "@/lib/ai/config";
import { getUsage } from "@/lib/ai/quota";
import { loadAccessibleQuiz } from "@/lib/ai/quiz/access";
import type { SessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  divisions,
  programSubjects,
  quizAttempts,
  resourceDivisions,
  resources,
  students,
  subjects,
  topics,
  units,
} from "@/lib/db/schema";
import { getVisibleSubjectIds } from "./visibleSubjects";

/**
 * Loads the student's current-semester subjects in plan order with unit/topic
 * quiz best scores, unit attempt counts, material availability, and daily quiz
 * usage. Uses grouped queries across visible subjects (no N+1).
 */
export async function getQuizzesPage(
  student: SessionStudent,
): Promise<QuizzesPageData | null> {
  const [studentRow] = await db
    .select({
      id: students.id,
      userId: students.userId,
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

  const configured = isAiConfigured();

  const [visibleSubjectIds, semesterPlanRows, usage] = await Promise.all([
    getVisibleSubjectIds(studentRow.id, studentRow.programId, studentRow.currentSemester),
    db
      .select({
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
        shortName: subjects.shortName,
      })
      .from(programSubjects)
      .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
      .where(
        and(
          eq(programSubjects.programId, studentRow.programId),
          eq(programSubjects.semester, studentRow.currentSemester),
        ),
      )
      .orderBy(asc(programSubjects.order), asc(subjects.code)),
    getUsage(student.userId, "quiz"),
  ]);

  const visiblePlanRows = semesterPlanRows.filter((row) => visibleSubjectIds.has(row.id));
  if (visiblePlanRows.length === 0) {
    return {
      configured,
      subjects: [],
      usage,
    };
  }

  const subjectIds = visiblePlanRows.map((row) => row.id);

  const [unitTopicRows, attemptStatRows, readyMaterialRows] = await Promise.all([
    db
      .select({
        subjectId: units.subjectId,
        unitId: units.id,
        unitOrder: units.order,
        unitTitle: units.title,
        topicId: topics.id,
        topicTitle: topics.title,
      })
      .from(units)
      .leftJoin(topics, eq(topics.unitId, units.id))
      .where(inArray(units.subjectId, subjectIds))
      .orderBy(asc(units.order), asc(topics.order)),
    db
      .select({
        unitId: quizAttempts.unitId,
        topicId: quizAttempts.topicId,
        bestScore: sql<number>`max(${quizAttempts.score})::int`,
        attempts: sql<number>`count(*)::int`,
      })
      .from(quizAttempts)
      .innerJoin(units, eq(quizAttempts.unitId, units.id))
      .where(
        and(
          eq(quizAttempts.userId, student.userId),
          inArray(units.subjectId, subjectIds),
        ),
      )
      .groupBy(quizAttempts.unitId, quizAttempts.topicId),
    db
      .selectDistinct({
        subjectId: resources.subjectId,
        unitId: resources.unitId,
      })
      .from(resources)
      .innerJoin(resourceDivisions, eq(resourceDivisions.resourceId, resources.id))
      .where(
        and(
          inArray(resources.subjectId, subjectIds),
          eq(resources.status, "ready"),
          eq(resourceDivisions.divisionId, studentRow.divisionId),
        ),
      ),
  ]);

  const subjectsWithWholeMaterial = new Set<string>();
  const unitsWithDirectMaterial = new Set<string>();
  for (const row of readyMaterialRows) {
    if (row.unitId === null) {
      subjectsWithWholeMaterial.add(row.subjectId);
    } else {
      unitsWithDirectMaterial.add(row.unitId);
    }
  }

  const unitBestByUnitId = new Map<string, number>();
  const topicBestByScopeKey = new Map<string, number>();
  const attemptsByUnitId = new Map<string, number>();

  for (const row of attemptStatRows) {
    const attemptCount = Number(row.attempts);
    attemptsByUnitId.set(row.unitId, (attemptsByUnitId.get(row.unitId) ?? 0) + attemptCount);

    const bestScore = Number(row.bestScore);
    if (row.topicId === null) {
      unitBestByUnitId.set(row.unitId, bestScore);
    } else {
      topicBestByScopeKey.set(`${row.unitId}:${row.topicId}`, bestScore);
    }
  }

  const unitsBySubject = new Map<string, Map<string, QuizUnitRow>>();
  for (const row of unitTopicRows) {
    let subjectUnits = unitsBySubject.get(row.subjectId);
    if (!subjectUnits) {
      subjectUnits = new Map<string, QuizUnitRow>();
      unitsBySubject.set(row.subjectId, subjectUnits);
    }

    let unitRow = subjectUnits.get(row.unitId);
    if (!unitRow) {
      unitRow = {
        id: row.unitId,
        order: row.unitOrder,
        title: row.unitTitle,
        hasMaterial:
          subjectsWithWholeMaterial.has(row.subjectId) ||
          unitsWithDirectMaterial.has(row.unitId),
        bestScore: unitBestByUnitId.get(row.unitId) ?? null,
        attempts: attemptsByUnitId.get(row.unitId) ?? 0,
        topics: [],
      };
      subjectUnits.set(row.unitId, unitRow);
    }

    if (row.topicId !== null && row.topicTitle !== null) {
      const topicRow: QuizTopicRow = {
        id: row.topicId,
        title: row.topicTitle,
        bestScore: topicBestByScopeKey.get(`${row.unitId}:${row.topicId}`) ?? null,
      };
      unitRow.topics.push(topicRow);
    }
  }

  const subjectBlocks: QuizSubjectBlock[] = visiblePlanRows.map((row, index) => {
    const unitMap = unitsBySubject.get(row.id);
    return {
      id: row.id,
      name: row.name,
      shortName: row.shortName,
      colorIndex: index + 1,
      units: unitMap ? Array.from(unitMap.values()) : [],
    };
  });

  return {
    configured,
    subjects: subjectBlocks,
    usage,
  };
}

/**
 * Loads an accessible quiz for play without ever exposing `correctIndex` or
 * `explanation` to the client.
 */
export async function getQuizPlay(
  student: SessionStudent,
  quizId: string,
): Promise<QuizPlayData | null> {
  const aiScope = await getStudentAiScope(student);
  if (!aiScope) {
    return null;
  }

  const quiz = await loadAccessibleQuiz(aiScope, quizId);
  if (!quiz) {
    return null;
  }

  const [unitMetaRows, topicMetaRows, studentRows, bestScoreRows] = await Promise.all([
    db
      .select({
        unitTitle: units.title,
        subjectShortName: subjects.shortName,
      })
      .from(units)
      .innerJoin(subjects, eq(units.subjectId, subjects.id))
      .where(eq(units.id, quiz.unitId))
      .limit(1),
    quiz.topicId !== null
      ? db
          .select({ title: topics.title })
          .from(topics)
          .where(eq(topics.id, quiz.topicId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select({ programId: divisions.programId })
      .from(students)
      .innerJoin(divisions, eq(students.divisionId, divisions.id))
      .where(eq(students.id, aiScope.studentId))
      .limit(1),
    db
      .select({
        bestScore: sql<number | null>`max(${quizAttempts.score})::int`,
      })
      .from(quizAttempts)
      .where(
        and(
          eq(quizAttempts.userId, aiScope.userId),
          eq(quizAttempts.unitId, quiz.unitId),
          quiz.topicId === null
            ? isNull(quizAttempts.topicId)
            : eq(quizAttempts.topicId, quiz.topicId),
        ),
      ),
  ]);

  const unitMeta = unitMetaRows[0];
  if (!unitMeta) {
    return null;
  }

  let colorIndex = 1;
  const programId = studentRows[0]?.programId;
  if (programId) {
    const [subjectPlanRow] = await db
      .select({ semester: programSubjects.semester })
      .from(programSubjects)
      .where(
        and(
          eq(programSubjects.programId, programId),
          eq(programSubjects.subjectId, quiz.subjectId),
        ),
      )
      .limit(1);

    if (subjectPlanRow) {
      const semesterPlanRows = await db
        .select({ subjectId: programSubjects.subjectId })
        .from(programSubjects)
        .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
        .where(
          and(
            eq(programSubjects.programId, programId),
            eq(programSubjects.semester, subjectPlanRow.semester),
          ),
        )
        .orderBy(asc(programSubjects.order), asc(subjects.code));

      const visibleSet = new Set(aiScope.subjectIds);
      const visiblePlanIds = semesterPlanRows
        .filter((row) => visibleSet.has(row.subjectId))
        .map((row) => row.subjectId);
      const planPosition = visiblePlanIds.indexOf(quiz.subjectId);
      if (planPosition >= 0) {
        colorIndex = planPosition + 1;
      }
    }
  }

  const rawBest = bestScoreRows[0]?.bestScore;
  const bestScore = rawBest !== null && rawBest !== undefined ? Number(rawBest) : null;

  return {
    id: quiz.id,
    subjectId: quiz.subjectId,
    unitId: quiz.unitId,
    topicId: quiz.topicId,
    subjectShortName: unitMeta.subjectShortName,
    colorIndex,
    unitTitle: unitMeta.unitTitle,
    topicTitle: topicMetaRows[0]?.title ?? null,
    bestScore,
    questions: quiz.questions.map((item) => ({
      question: item.question,
      options: [...item.options],
    })),
  };
}
