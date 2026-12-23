import {
  computeSubjectPercent,
  computeUnitPercent,
  computeUnitProgress,
  getProgressStatusBand,
  type ProgressStatusBand,
} from "./index";

export type ClassProgressUnitInput = {
  id: string;
  topicIds: readonly string[];
};

export type CoveredStudentTopicPair = {
  studentId: string;
  topicId: string;
};

export type ClassProgressInput = {
  units: readonly ClassProgressUnitInput[];
  studentIds: readonly string[];
  coveredPairs: Iterable<CoveredStudentTopicPair>;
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
 * - Students with no login or no linked notes are included in `studentIds` and count as 0%.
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
  const coveredTopicsByStudent = new Map<string, Set<string>>();

  for (const pair of input.coveredPairs) {
    if (!studentIdSet.has(pair.studentId)) {
      continue;
    }

    let coveredTopics = coveredTopicsByStudent.get(pair.studentId);
    if (!coveredTopics) {
      coveredTopics = new Set<string>();
      coveredTopicsByStudent.set(pair.studentId, coveredTopics);
    }
    coveredTopics.add(pair.topicId);
  }

  const unitPercentSums = new Array<number>(input.units.length).fill(0);
  const topicCoveredCounts = new Map<string, number>();
  let subjectPercentSum = 0;

  for (const studentId of uniqueStudentIds) {
    const coveredTopics = coveredTopicsByStudent.get(studentId);
    const studentUnitProgress = input.units.map((unit, unitIndex) => {
      const topicNoteCounts = unit.topicIds.map((topicId) => {
        const covered = coveredTopics?.has(topicId) ?? false;
        if (covered) {
          topicCoveredCounts.set(topicId, (topicCoveredCounts.get(topicId) ?? 0) + 1);
          return 1;
        }
        return 0;
      });

      const progress = computeUnitProgress(topicNoteCounts);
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
