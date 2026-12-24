export const QUIZ_PASS_SCORE = 50;

const COVERAGE_WEIGHT = 0.7;
const QUIZ_WEIGHT = 0.3;

export type UnitProgressInput = {
  coveredTopics: number;
  totalTopics: number;
  quizAverage?: number | null;
};

export type UnitQuizInput = {
  topicBestScores: readonly (number | null)[];
  unitQuizAverage: number | null;
};

export type UnitProgress = {
  coveredTopics: number;
  totalTopics: number;
  percent: number;
  quizAverage?: number | null;
};

export type QuizScopeBest = {
  topicId: string | null;
  bestScore: number;
};

export type UnitQuizSummary = {
  topicBest: Map<string, number>;
  unitAverage: number | null;
};

export type ProgressStatusBand = "not_started" | "low" | "in_progress" | "mastered";

function clampScore(score: number): number {
  if (!Number.isFinite(score)) {
    return 0;
  }
  return Math.min(100, Math.max(0, score));
}

function clampQuizAverage(quizAverage: number | null | undefined): number | null {
  if (quizAverage === null || quizAverage === undefined || !Number.isFinite(quizAverage)) {
    return null;
  }
  return clampScore(quizAverage);
}

/**
 * A topic is covered when the student has at least one own note linked to it
 * via `note_links` AND (no quiz has been attempted on that topic scope, or the
 * best attempt score is at least 50%).
 */
export function isTopicCovered(
  noteCount: number,
  bestQuizScore: number | null = null,
): boolean {
  if (!Number.isFinite(noteCount) || noteCount < 1) {
    return false;
  }
  if (bestQuizScore === null) {
    return true;
  }
  return clampScore(bestQuizScore) >= QUIZ_PASS_SCORE;
}

/**
 * Turns a unit's quiz scope bests (`topicId = null` for whole-unit quizzes)
 * into per-topic best scores and the mean across all attempted scopes.
 */
export function summarizeUnitQuizScopes(
  scopes: Iterable<QuizScopeBest>,
): UnitQuizSummary {
  const topicBest = new Map<string, number>();
  let wholeUnitBest: number | null = null;

  for (const scope of scopes) {
    if (!Number.isFinite(scope.bestScore)) {
      continue;
    }
    const score = clampScore(scope.bestScore);
    if (scope.topicId === null) {
      wholeUnitBest = wholeUnitBest === null ? score : Math.max(wholeUnitBest, score);
      continue;
    }
    const prev = topicBest.get(scope.topicId);
    topicBest.set(scope.topicId, prev === undefined ? score : Math.max(prev, score));
  }

  let scoreSum = 0;
  let scopeCount = 0;
  for (const score of topicBest.values()) {
    scoreSum += score;
    scopeCount += 1;
  }
  if (wholeUnitBest !== null) {
    scoreSum += wholeUnitBest;
    scopeCount += 1;
  }

  return {
    topicBest,
    unitAverage: scopeCount > 0 ? scoreSum / scopeCount : null,
  };
}

function computeUnitRatio(
  coveredTopics: number,
  totalTopics: number,
  quizAverage: number | null = null,
): number {
  const coveredRatio =
    totalTopics > 0
      ? Math.min(Math.max(coveredTopics, 0), totalTopics) / totalTopics
      : 0;

  const normalizedQuiz = clampQuizAverage(quizAverage);
  if (normalizedQuiz === null) {
    return coveredRatio;
  }

  const weighted = COVERAGE_WEIGHT * coveredRatio + QUIZ_WEIGHT * (normalizedQuiz / 100);
  return Math.min(1, Math.max(0, weighted));
}

/**
 * Unit % = covered / total when no quiz was attempted in the unit; otherwise
 * 0.7 × (covered / total) + 0.3 × unitQuizAverage (0–100), rounded to an integer.
 */
export function computeUnitPercent(
  coveredTopics: number,
  totalTopics: number,
  quizAverage: number | null = null,
): number {
  return Math.round(computeUnitRatio(coveredTopics, totalTopics, quizAverage) * 100);
}

/**
 * Computes covered count, total count, and rounded unit percentage from each
 * topic's note count and optional unit quiz scope scores.
 */
export function computeUnitProgress(
  topicNoteCounts: readonly number[],
  quiz?: UnitQuizInput,
): UnitProgress {
  const totalTopics = topicNoteCounts.length;
  let coveredTopics = 0;

  for (let i = 0; i < totalTopics; i += 1) {
    const noteCount = topicNoteCounts[i] ?? 0;
    const bestQuizScore = quiz ? (quiz.topicBestScores[i] ?? null) : null;
    if (isTopicCovered(noteCount, bestQuizScore)) {
      coveredTopics += 1;
    }
  }

  if (!quiz) {
    return {
      coveredTopics,
      totalTopics,
      percent: computeUnitPercent(coveredTopics, totalTopics),
    };
  }

  const quizAverage = clampQuizAverage(quiz.unitQuizAverage);
  return {
    coveredTopics,
    totalTopics,
    percent: computeUnitPercent(coveredTopics, totalTopics, quizAverage),
    quizAverage,
  };
}

/**
 * Subject % = average of its units' unrounded ratios (0 if no units), rounded to an integer.
 */
export function computeSubjectPercent(units: readonly UnitProgressInput[]): number {
  if (units.length === 0) {
    return 0;
  }

  let ratioSum = 0;
  for (const unit of units) {
    ratioSum += computeUnitRatio(
      unit.coveredTopics,
      unit.totalTopics,
      unit.quizAverage ?? null,
    );
  }

  return Math.round((ratioSum / units.length) * 100);
}

/**
 * Semester % = average of its subjects' percentages (0 if no subjects), rounded to an integer.
 */
export function computeSemesterPercent(subjectPercents: readonly number[]): number {
  if (subjectPercents.length === 0) {
    return 0;
  }

  let sum = 0;
  for (const percent of subjectPercents) {
    sum += Math.min(Math.max(percent, 0), 100);
  }

  return Math.round(sum / subjectPercents.length);
}

/**
 * Maps a 0-100 progress percentage to its status band (AGENTS.md §4).
 */
export function getProgressStatusBand(percent: number): ProgressStatusBand {
  if (percent <= 0) {
    return "not_started";
  }
  if (percent <= 39) {
    return "low";
  }
  if (percent <= 75) {
    return "in_progress";
  }
  return "mastered";
}
