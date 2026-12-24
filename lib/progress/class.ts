import {
  computeSubjectPercent,
  computeUnitPercent,
  computeUnitProgress,
  getProgressStatusBand,
  isTopicCovered,
  summarizeUnitQuizScopes,
  type ProgressStatusBand,
  type QuizScopeBest,
  type UnitQuizSummary,
} from "./index";

export type ClassProgressUnitInput = {
  id: string;
  topicIds: readonly string[];
};

export type CoveredStudentTopicPair = {
  studentId: string;
  topicId: string;
};

export type StudentQuizScopeBest = {
  studentId: string;
  unitId: string;
  topicId: string | null;
  bestScore: number;
};

export type ClassProgressInput = {
  units: readonly ClassProgressUnitInput[];
  studentIds: readonly string[];
  coveredPairs: Iterable<CoveredStudentTopicPair>;
  quizScopes?: Iterable<StudentQuizScopeBest>;
};

export type ClassTopicProgressResult = {
  topicId: string;
  coveredPercent: number;
};

export type ClassUnitProgressResult = {
  unitId: string;
  averagePercent: number;
  topics: ClassTopicProgressResult[];
};

export type ClassProgressResult = {
  averagePercent: number;
  bands: Record<ProgressStatusBand, number>;
  units: ClassUnitProgressResult[];
};

function createEmptyBands(): Record<ProgressStatusBand, number> {
  return {
    not_started: 0,
    low: 0,
    in_progress: 0,
    mastered: 0,
  };
}

/**
 * Pure class-level progress calculation built on `lib/progress`.
 *
 * - Students with no login, no linked notes, or no quiz attempts are included in `studentIds` and count as 0%.
 * - Empty classes (`studentIds.length === 0`) return zeros everywhere and never `NaN`.
 * - Outputs only class/unit/topic aggregates and band counts (no per-student progress).
 */
export function computeClassProgress(input: ClassProgressInput): ClassProgressResult {
  const uniqueStudentIds = Array.from(new Set(input.studentIds));
  const studentCount = uniqueStudentIds.length;
  const bands = createEmptyBands();

  if (studentCount === 0) {
    return {
      averagePercent: 0,
      bands,
      units: input.units.map((unit) => ({
        unitId: unit.id,
        averagePercent: 0,
        topics: unit.topicIds.map((topicId) => ({
          topicId,
          coveredPercent: 0,
        })),
      })),
    };
  }

  const studentIdSet = new Set(uniqueStudentIds);
  const notedTopicsByStudent = new Map<string, Set<string>>();

  for (const pair of input.coveredPairs) {
    if (!studentIdSet.has(pair.studentId)) {
      continue;
    }

    let notedTopics = notedTopicsByStudent.get(pair.studentId);
    if (!notedTopics) {
      notedTopics = new Set<string>();
      notedTopicsByStudent.set(pair.studentId, notedTopics);
    }
    notedTopics.add(pair.topicId);
  }

  const unitTopicsByUnitId = new Map<string, Set<string>>();
  for (const unit of input.units) {
    unitTopicsByUnitId.set(unit.id, new Set(unit.topicIds));
  }

  const quizScopesByStudentUnit = new Map<string, Map<string, QuizScopeBest[]>>();
  if (input.quizScopes) {
    for (const scope of input.quizScopes) {
      if (!studentIdSet.has(scope.studentId)) {
        continue;
      }
      const unitTopics = unitTopicsByUnitId.get(scope.unitId);
      if (!unitTopics) {
        continue;
      }
      if (scope.topicId !== null && !unitTopics.has(scope.topicId)) {
        continue;
      }

      let byUnit = quizScopesByStudentUnit.get(scope.studentId);
      if (!byUnit) {
        byUnit = new Map<string, QuizScopeBest[]>();
        quizScopesByStudentUnit.set(scope.studentId, byUnit);
      }
      let unitScopes = byUnit.get(scope.unitId);
      if (!unitScopes) {
        unitScopes = [];
        byUnit.set(scope.unitId, unitScopes);
      }
      unitScopes.push({ topicId: scope.topicId, bestScore: scope.bestScore });
    }
  }

  const quizSummaryByStudentUnit = new Map<string, Map<string, UnitQuizSummary>>();
  for (const [studentId, byUnit] of quizScopesByStudentUnit.entries()) {
    const summarizedByUnit = new Map<string, UnitQuizSummary>();
    for (const [unitId, scopes] of byUnit.entries()) {
      summarizedByUnit.set(unitId, summarizeUnitQuizScopes(scopes));
    }
    quizSummaryByStudentUnit.set(studentId, summarizedByUnit);
  }

  const unitPercentSums = new Array<number>(input.units.length).fill(0);
  const topicCoveredCounts = new Map<string, number>();
  let subjectPercentSum = 0;

  for (const studentId of uniqueStudentIds) {
    const notedTopics = notedTopicsByStudent.get(studentId);
    const studentQuizzes = quizSummaryByStudentUnit.get(studentId);

    const studentUnitProgress = input.units.map((unit, unitIndex) => {
      const topicNoteCounts = unit.topicIds.map((topicId) =>
        notedTopics?.has(topicId) ? 1 : 0,
      );
      const quizSummary = studentQuizzes?.get(unit.id);

      for (let i = 0; i < unit.topicIds.length; i += 1) {
        const topicId = unit.topicIds[i]!;
        const noteCount = topicNoteCounts[i] ?? 0;
        const bestQuizScore = quizSummary?.topicBest.get(topicId) ?? null;
        if (isTopicCovered(noteCount, bestQuizScore)) {
          topicCoveredCounts.set(topicId, (topicCoveredCounts.get(topicId) ?? 0) + 1);
        }
      }

      const progress = quizSummary
        ? computeUnitProgress(topicNoteCounts, {
            topicBestScores: unit.topicIds.map(
              (topicId) => quizSummary.topicBest.get(topicId) ?? null,
            ),
            unitQuizAverage: quizSummary.unitAverage,
          })
        : computeUnitProgress(topicNoteCounts);

      unitPercentSums[unitIndex] = (unitPercentSums[unitIndex] ?? 0) + progress.percent;
      return progress;
    });

    const subjectPercent = computeSubjectPercent(studentUnitProgress);
    subjectPercentSum += subjectPercent;
    bands[getProgressStatusBand(subjectPercent)] += 1;
  }

  const units: ClassUnitProgressResult[] = input.units.map((unit, unitIndex) => ({
    unitId: unit.id,
    averagePercent: Math.round((unitPercentSums[unitIndex] ?? 0) / studentCount),
    topics: unit.topicIds.map((topicId) => ({
      topicId,
      coveredPercent: computeUnitPercent(topicCoveredCounts.get(topicId) ?? 0, studentCount),
    })),
  }));

  return {
    averagePercent: Math.round(subjectPercentSum / studentCount),
    bands,
    units,
  };
}
