import "server-only";
import { and, eq } from "drizzle-orm";
import type { StoredQuizQuestion } from "@/components/quizzes/types";
import { db } from "@/lib/db";
import { quizAttempts, quizzes } from "@/lib/db/schema";
import { getEligibleResourceIds, type StudentAiScope } from "../access";
import { computeSourceHash } from "./hash";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AccessibleQuiz = {
  id: string;
  subjectId: string;
  unitId: string;
  topicId: string | null;
  sourceHash: string;
  questions: StoredQuizQuestion[];
  hasAttempted: boolean;
};

/**
 * Loads an existing quiz if the student can see its subject and either
 * already attempted it or its `sourceHash` matches the student's current
 * eligible material for that scope. Returns `null` otherwise.
 */
export async function loadAccessibleQuiz(
  aiScope: StudentAiScope,
  quizId: string,
): Promise<AccessibleQuiz | null> {
  if (!UUID_PATTERN.test(quizId)) {
    return null;
  }

  const [quiz] = await db
    .select({
      id: quizzes.id,
      subjectId: quizzes.subjectId,
      unitId: quizzes.unitId,
      topicId: quizzes.topicId,
      sourceHash: quizzes.sourceHash,
      questions: quizzes.questions,
    })
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);

  if (!quiz || !aiScope.subjectIds.includes(quiz.subjectId)) {
    return null;
  }

  const [existingAttempt] = await db
    .select({ id: quizAttempts.id })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.quizId, quiz.id), eq(quizAttempts.userId, aiScope.userId)))
    .limit(1);

  if (existingAttempt) {
    return {
      ...quiz,
      hasAttempted: true,
    };
  }

  const eligibleIds = await getEligibleResourceIds(aiScope, quiz.subjectId, quiz.unitId);
  if (eligibleIds.length === 0) {
    return null;
  }

  if (computeSourceHash(eligibleIds) !== quiz.sourceHash) {
    return null;
  }

  return {
    ...quiz,
    hasAttempted: false,
  };
}
