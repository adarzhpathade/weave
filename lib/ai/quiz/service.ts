import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { ActionResult } from "@/lib/actions/types";
import type { QuizResult, QuizResultItem, QuizScope } from "@/components/quizzes/types";
import type { SessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { quizAttempts, quizzes, subjects, topics, units } from "@/lib/db/schema";
import { getEligibleResourceIds, getStudentAiScope } from "../access";
import {
  isAiConfigured,
  QUIZ_PASS_SCORE,
  QUIZ_QUESTION_COUNT,
  QUIZ_VARIANTS_PER_SCOPE,
} from "../config";
import { AiUnavailableError, getSafeAiErrorSummary } from "../errors";
import { generateStructured } from "../generate";
import { buildQuizInstructions, buildQuizPrompt } from "../prompts/quiz";
import { consumeQuota, refundQuota } from "../quota";
import { embedQuery } from "../rag/embed";
import { searchMaterial } from "../rag/retrieve";
import { quizOutputSchema, toStoredQuiz } from "../schemas";
import { loadAccessibleQuiz } from "./access";
import { computeSourceHash } from "./hash";

export const QUIZ_MAX_CHUNKS = 6;
export const QUIZ_MIN_SIMILARITY = 0.45;
export const QUIZ_MAX_OUTPUT_TOKENS = 3000;

function err<T>(code: string, message: string): ActionResult<T> {
  return { ok: false, error: { code, message } };
}

function toEpochMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

async function safeRefundQuota(userId: string): Promise<void> {
  try {
    await refundQuota(userId, "quiz");
  } catch (refundError) {
    console.warn("quiz refundQuota failed:", getSafeAiErrorSummary(refundError));
  }
}

/**
 * Starts or reuses a practice quiz for a visible subject/unit/(optional) topic
 * scope. Reuses unattempted variants first, creates a new variant when
 * `another` is true and fewer than `QUIZ_VARIANTS_PER_SCOPE` exist, and falls
 * back to the variant attempted longest ago.
 */
export async function startPracticeQuiz(
  student: SessionStudent,
  input: QuizScope & { another?: boolean },
): Promise<ActionResult<{ quizId: string }>> {
  const aiScope = await getStudentAiScope(student);
  if (!aiScope || !aiScope.subjectIds.includes(input.subjectId)) {
    return err("NOT_FOUND", "Subject not found.");
  }

  const [unitRow] = await db
    .select({
      unitId: units.id,
      unitTitle: units.title,
      subjectName: subjects.name,
    })
    .from(units)
    .innerJoin(subjects, eq(units.subjectId, subjects.id))
    .where(and(eq(units.id, input.unitId), eq(units.subjectId, input.subjectId)))
    .limit(1);

  if (!unitRow) {
    return err("NOT_FOUND", "Unit not found.");
  }

  const unitTopics = await db
    .select({
      id: topics.id,
      title: topics.title,
    })
    .from(topics)
    .where(eq(topics.unitId, input.unitId))
    .orderBy(asc(topics.order));

  const selectedTopic =
    input.topicId !== null
      ? unitTopics.find((topic) => topic.id === input.topicId) ?? null
      : null;

  if (input.topicId !== null && !selectedTopic) {
    return err("NOT_FOUND", "Topic not found.");
  }

  const resourceIds = await getEligibleResourceIds(aiScope, input.subjectId, input.unitId);
  if (resourceIds.length === 0) {
    return err("NO_MATERIAL", "Your teacher hasn't shared material for this unit yet.");
  }

  const sourceHash = computeSourceHash(resourceIds);

  const variants = await db
    .select({
      id: quizzes.id,
      questions: quizzes.questions,
      createdAt: quizzes.createdAt,
    })
    .from(quizzes)
    .where(
      and(
        eq(quizzes.unitId, input.unitId),
        input.topicId === null
          ? isNull(quizzes.topicId)
          : eq(quizzes.topicId, input.topicId),
        eq(quizzes.sourceHash, sourceHash),
      ),
    )
    .orderBy(desc(quizzes.createdAt));

  if (variants.length > 0) {
    const variantIds = variants.map((variant) => variant.id);
    const attemptRows = await db
      .select({
        quizId: quizAttempts.quizId,
        lastAttemptedAt: sql<Date | string>`max(${quizAttempts.createdAt})`,
      })
      .from(quizAttempts)
      .where(
        and(
          eq(quizAttempts.userId, aiScope.userId),
          inArray(quizAttempts.quizId, variantIds),
        ),
      )
      .groupBy(quizAttempts.quizId);

    const lastAttemptByQuizId = new Map<string, number>();
    for (const row of attemptRows) {
      lastAttemptByQuizId.set(row.quizId, toEpochMs(row.lastAttemptedAt));
    }

    const unattempted = variants.find((variant) => !lastAttemptByQuizId.has(variant.id));
    if (unattempted) {
      return { ok: true, data: { quizId: unattempted.id } };
    }

    const shouldCreateVariant =
      Boolean(input.another) && variants.length < QUIZ_VARIANTS_PER_SCOPE;
    if (!shouldCreateVariant) {
      let oldestAttempted = variants[0]!;
      let oldestAttemptTime = lastAttemptByQuizId.get(oldestAttempted.id) ?? 0;

      for (let index = 1; index < variants.length; index += 1) {
        const candidate = variants[index]!;
        const candidateTime = lastAttemptByQuizId.get(candidate.id) ?? 0;
        if (candidateTime < oldestAttemptTime) {
          oldestAttempted = candidate;
          oldestAttemptTime = candidateTime;
        }
      }

      return { ok: true, data: { quizId: oldestAttempted.id } };
    }
  }

  if (!isAiConfigured()) {
    return err("AI_NOT_CONFIGURED", "AI isn't set up yet.");
  }

  const quota = await consumeQuota(aiScope.userId, "quiz");
  if (!quota.ok) {
    const message =
      quota.reason === "student"
        ? `You've reached today's limit of ${quota.limit} practice quizzes. Try again tomorrow.`
        : "Too many quizzes are being generated across the department today. Please try again tomorrow.";
    return err("LIMIT_REACHED", message);
  }

  let shouldRefund = true;
  try {
    const queryText = selectedTopic
      ? selectedTopic.title
      : unitTopics.length > 0
        ? `${unitRow.unitTitle}: ${unitTopics.map((topic) => topic.title).join(", ")}`
        : unitRow.unitTitle;

    const embedding = await embedQuery(queryText);
    const rawChunks = await searchMaterial({
      embedding,
      divisionId: aiScope.divisionId,
      subjectIds: [input.subjectId],
      unitId: input.unitId,
      limit: QUIZ_MAX_CHUNKS,
    });

    const chunks = rawChunks.filter((chunk) => chunk.similarity >= QUIZ_MIN_SIMILARITY);
    if (chunks.length === 0) {
      return err("NO_MATERIAL", "Your teacher hasn't shared enough material for this unit yet.");
    }

    const promptTopicSource = selectedTopic ? [selectedTopic] : unitTopics;
    const promptTopics = promptTopicSource.map((topic, index) => ({
      key: `t${index + 1}`,
      id: topic.id,
      title: topic.title,
    }));

    const avoidQuestions = variants.flatMap((variant) =>
      variant.questions.map((item) => item.question),
    );

    const instructions = buildQuizInstructions();
    const prompt = buildQuizPrompt({
      subjectName: unitRow.subjectName,
      unitTitle: unitRow.unitTitle,
      topics: promptTopics.map(({ key, title }) => ({ key, title })),
      sources: chunks.map((chunk, index) => ({
        n: index + 1,
        title: chunk.title,
        page: chunk.page,
        content: chunk.content,
      })),
      count: QUIZ_QUESTION_COUNT,
      avoidQuestions: avoidQuestions.length > 0 ? avoidQuestions : undefined,
    });

    const firstOutput = await generateStructured({
      task: "quiz",
      schema: quizOutputSchema,
      instructions,
      prompt,
      maxOutputTokens: QUIZ_MAX_OUTPUT_TOKENS,
    });
    let stored = toStoredQuiz(firstOutput, promptTopics);

    if (stored === null) {
      const retryOutput = await generateStructured({
        task: "quiz",
        schema: quizOutputSchema,
        instructions,
        prompt,
        maxOutputTokens: QUIZ_MAX_OUTPUT_TOKENS,
      });
      stored = toStoredQuiz(retryOutput, promptTopics);
    }

    if (stored === null) {
      return err("AI_FAILED", "Couldn't generate a valid quiz right now. Please try again.");
    }

    const [inserted] = await db
      .insert(quizzes)
      .values({
        subjectId: input.subjectId,
        unitId: input.unitId,
        topicId: input.topicId,
        sourceHash,
        questions: stored,
      })
      .returning({ id: quizzes.id });

    if (!inserted) {
      return err("AI_FAILED", "Couldn't save the quiz right now. Please try again.");
    }

    shouldRefund = false;
    return { ok: true, data: { quizId: inserted.id } };
  } catch (error) {
    console.warn("startPracticeQuiz failed:", getSafeAiErrorSummary(error));
    if (error instanceof AiUnavailableError) {
      if (error.reason === "not_configured") {
        return err("AI_NOT_CONFIGURED", error.message);
      }
      if (error.reason === "busy") {
        return err("AI_BUSY", error.message);
      }
      return err("AI_FAILED", error.message);
    }
    return err("AI_FAILED", "Couldn't generate a quiz right now. Please try again.");
  } finally {
    if (shouldRefund) {
      await safeRefundQuota(aiScope.userId);
    }
  }
}

/**
 * Scores a quiz submission on the server, records a new attempt row, and
 * returns the graded items alongside the student's updated best score for
 * that scope.
 */
export async function submitPracticeQuiz(
  student: SessionStudent,
  input: { quizId: string; answers: number[] },
): Promise<ActionResult<QuizResult>> {
  const aiScope = await getStudentAiScope(student);
  if (!aiScope) {
    return err("NOT_FOUND", "Quiz not found.");
  }

  const quiz = await loadAccessibleQuiz(aiScope, input.quizId);
  if (!quiz) {
    return err("NOT_FOUND", "Quiz not found.");
  }

  if (quiz.questions.length === 0 || input.answers.length !== quiz.questions.length) {
    return err("INVALID_INPUT", "Please answer every question before submitting.");
  }

  const totalCount = quiz.questions.length;
  let correctCount = 0;

  const items: QuizResultItem[] = quiz.questions.map((question, index) => {
    const chosenIndex = input.answers[index]!;
    if (chosenIndex === question.correctIndex) {
      correctCount += 1;
    }
    return {
      question: question.question,
      options: [...question.options],
      chosenIndex,
      correctIndex: question.correctIndex,
      explanation: question.explanation,
    };
  });

  const score = Math.round((correctCount / totalCount) * 100);

  const [attempt] = await db
    .insert(quizAttempts)
    .values({
      quizId: quiz.id,
      userId: aiScope.userId,
      unitId: quiz.unitId,
      topicId: quiz.topicId,
      answers: input.answers,
      correctCount,
      totalCount,
      score,
    })
    .returning({ id: quizAttempts.id });

  if (!attempt) {
    return err("SUBMIT_FAILED", "Couldn't save your quiz attempt. Please try again.");
  }

  const [scopeBest] = await db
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
    );

  const bestScore = Math.max(score, Number(scopeBest?.bestScore ?? score));

  return {
    ok: true,
    data: {
      attemptId: attempt.id,
      score,
      correctCount,
      totalCount,
      bestScore,
      passed: score >= QUIZ_PASS_SCORE,
      items,
    },
  };
}
