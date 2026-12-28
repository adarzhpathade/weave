import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { quizAttempts, units } from "@/lib/db/schema";

export type QuizScopeScoreRow = {
  userId: string;
  subjectId: string;
  unitId: string;
  topicId: string | null;
  bestScore: number;
};

/**
 * Loads each user's best quiz attempt score per `(userId, unitId, topicId)`
 * scope across the given subjects in a single grouped query (no N+1).
 * `topicId = null` represents a whole-unit quiz scope.
 */
export async function getBestQuizScores(
  userIds: readonly string[],
  subjectIds: readonly string[],
): Promise<QuizScopeScoreRow[]> {
  const uniqueUserIds = Array.from(new Set(userIds));
  const uniqueSubjectIds = Array.from(new Set(subjectIds));

  if (uniqueUserIds.length === 0 || uniqueSubjectIds.length === 0) {
    return [];
  }

  return db
    .select({
      userId: quizAttempts.userId,
      subjectId: units.subjectId,
      unitId: quizAttempts.unitId,
      topicId: quizAttempts.topicId,
      bestScore: sql<number>`max(${quizAttempts.score})::int`,
    })
    .from(quizAttempts)
    .innerJoin(units, eq(quizAttempts.unitId, units.id))
    .where(
      and(
        inArray(quizAttempts.userId, uniqueUserIds),
        inArray(units.subjectId, uniqueSubjectIds),
      ),
    )
    .groupBy(
      quizAttempts.userId,
      units.subjectId,
      quizAttempts.unitId,
      quizAttempts.topicId,
    );
}
