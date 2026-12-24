import type { QuizScope, QuizSubjectBlock } from "@/components/quizzes/types";
import { QUIZ_PASS_SCORE } from "@/lib/progress";

export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function isPassed(score: number): boolean {
  return Number.isFinite(score) && score >= QUIZ_PASS_SCORE;
}

export type ScoreStatus = {
  label: string;
  tone: "passed" | "retry" | "none";
};

export function formatScoreStatus(bestScore: number | null): ScoreStatus {
  if (bestScore === null || !Number.isFinite(bestScore)) {
    return { label: "Not taken", tone: "none" };
  }
  const rounded = Math.round(bestScore);
  if (isPassed(bestScore)) {
    return { label: `${rounded}% · Passed`, tone: "passed" };
  }
  return { label: `${rounded}% · Try again`, tone: "retry" };
}

export function formatAttempts(attempts: number): string {
  if (!Number.isFinite(attempts) || attempts <= 0) {
    return "0 attempts";
  }
  return attempts === 1 ? "1 attempt" : `${attempts} attempts`;
}

export function unitButtonId(unitId: string): string {
  return `quiz-unit-${unitId}`;
}

export function quizScopeKey(scope: QuizScope): string {
  return scope.topicId ? `topic:${scope.topicId}` : `unit:${scope.unitId}`;
}

export function resolveInitialSubjectId(
  subjects: readonly QuizSubjectBlock[],
  raw: string | undefined,
): string | null {
  const candidate = raw?.trim();
  if (!candidate) return null;
  const byId = subjects.find((subject) => subject.id === candidate);
  if (byId) return byId.id;
  const lower = candidate.toLowerCase();
  const byShort = subjects.find((subject) => subject.shortName.toLowerCase() === lower);
  return byShort ? byShort.id : null;
}

export function optionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? String.fromCharCode(65 + index);
}
