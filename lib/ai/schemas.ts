import { z } from "zod";
import type { StoredQuizQuestion } from "@/components/quizzes/types";

/**
 * Strict-JSON-Schema-compatible schema for generated quiz questions:
 * every field is required and no unsupported JSON Schema keywords are used.
 */
export const quizQuestionOutputSchema = z.object({
  question: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number(),
  explanation: z.string(),
  topicKey: z.string().nullable(),
});

export const quizOutputSchema = z.object({
  questions: z.array(quizQuestionOutputSchema),
});

export type QuizOutput = z.infer<typeof quizOutputSchema>;

const MIN_VALID_QUIZ_QUESTIONS = 4;

function shuffleIndices(rng: () => number): [number, number, number, number] {
  const indices: [number, number, number, number] = [0, 1, 2, 3];
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const current = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = current;
  }
  return indices;
}

/**
 * Validates model-generated quiz output, drops malformed or duplicate-option
 * questions, shuffles each question's 4 options while preserving `correctIndex`,
 * maps short `topicKey` values to database `topicId`s, and returns `null` when
 * fewer than 4 valid questions remain.
 */
export function toStoredQuiz(
  output: QuizOutput,
  topics: readonly { key: string; id: string }[],
  rng: () => number = Math.random,
): StoredQuizQuestion[] | null {
  const topicIdByKey = new Map<string, string>();
  for (const topic of topics) {
    topicIdByKey.set(topic.key, topic.id);
  }

  const stored: StoredQuizQuestion[] = [];

  for (const item of output.questions) {
    const question = item.question.trim();
    const explanation = item.explanation.trim();
    if (question.length === 0 || explanation.length === 0) {
      continue;
    }

    if (item.options.length !== 4) {
      continue;
    }

    const trimmedOptions = item.options.map((option) => option.trim());
    if (trimmedOptions.some((option) => option.length === 0)) {
      continue;
    }

    const distinctOptions = new Set(trimmedOptions.map((option) => option.toLowerCase()));
    if (distinctOptions.size !== 4) {
      continue;
    }

    if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) {
      continue;
    }

    const permutation = shuffleIndices(rng);
    const shuffledOptions: [string, string, string, string] = [
      trimmedOptions[permutation[0]]!,
      trimmedOptions[permutation[1]]!,
      trimmedOptions[permutation[2]]!,
      trimmedOptions[permutation[3]]!,
    ];
    const correctIndex = permutation.indexOf(item.correctIndex);

    const topicId = item.topicKey !== null ? (topicIdByKey.get(item.topicKey) ?? null) : null;

    stored.push({
      question,
      options: shuffledOptions,
      correctIndex,
      explanation,
      topicId,
    });
  }

  if (stored.length < MIN_VALID_QUIZ_QUESTIONS) {
    return null;
  }

  return stored;
}
