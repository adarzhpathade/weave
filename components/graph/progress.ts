import {
  computeSubjectPercent,
  computeUnitProgress,
  getProgressStatusBand,
  type ProgressStatusBand,
} from "@/lib/progress";
import type { GraphData, GraphTopic, GraphUnit } from "./types";

const STATUS_LABEL: Record<ProgressStatusBand, string> = {
  not_started: "Not started",
  low: "Low",
  in_progress: "In progress",
  mastered: "Mastered",
};

export type UnitProgressSummary = {
  unit: GraphUnit;
  coveredTopics: number;
  totalTopics: number;
  percent: number;
  quizAverage: number | null;
  band: ProgressStatusBand;
  statusLabel: string;
  noteCount: number;
  firstUncoveredTopic: GraphTopic | null;
};

export type GraphProgress = {
  units: UnitProgressSummary[];
  unitById: Map<string, UnitProgressSummary>;
  topicNoteCounts: Map<string, number>;
  subjectPercent: number;
  subjectBand: ProgressStatusBand;
  subjectStatusLabel: string;
  coveredTopics: number;
  totalTopics: number;
  nextTopic: GraphTopic | null;
  allCovered: boolean;
};

export function formatStatusLabel(band: ProgressStatusBand): string {
  return STATUS_LABEL[band];
}

/**
 * Derives subject and unit progress from GraphData using the single formula
 * in lib/progress so numbers always match Home and Subjects.
 */
export function computeGraphProgress(data: GraphData): GraphProgress {
  const topicNoteCounts = new Map<string, number>();
  for (const note of data.notes) {
    const uniqueTopics = new Set(note.topicIds);
    for (const topicId of uniqueTopics) {
      topicNoteCounts.set(topicId, (topicNoteCounts.get(topicId) ?? 0) + 1);
    }
  }

  const sortedUnits = [...data.units].sort((a, b) => a.order - b.order);
  const unitSummaries: UnitProgressSummary[] = [];
  const unitById = new Map<string, UnitProgressSummary>();
  let totalCovered = 0;
  let totalTopics = 0;
  let nextTopic: GraphTopic | null = null;

  for (const unit of sortedUnits) {
    const counts = unit.topics.map((topic) => topicNoteCounts.get(topic.id) ?? 0);
    const unitProg = computeUnitProgress(counts, {
      topicBestScores: unit.topics.map((topic) => topic.bestQuizScore ?? null),
      unitQuizAverage: unit.quizAverage ?? null,
    });
    const band = getProgressStatusBand(unitProg.percent);

    const unitTopicIds = new Set(unit.topics.map((topic) => topic.id));
    let noteCount = 0;
    for (const note of data.notes) {
      if (note.topicIds.some((id) => unitTopicIds.has(id))) {
        noteCount += 1;
      }
    }

    const firstUncoveredTopic = unit.topics.find((topic) => !topic.covered) ?? null;
    if (nextTopic === null && firstUncoveredTopic !== null) {
      nextTopic = firstUncoveredTopic;
    }

    totalCovered += unitProg.coveredTopics;
    totalTopics += unitProg.totalTopics;

    const summary: UnitProgressSummary = {
      unit,
      coveredTopics: unitProg.coveredTopics,
      totalTopics: unitProg.totalTopics,
      percent: unitProg.percent,
      quizAverage: unitProg.quizAverage ?? null,
      band,
      statusLabel: STATUS_LABEL[band],
      noteCount,
      firstUncoveredTopic,
    };
    unitSummaries.push(summary);
    unitById.set(unit.id, summary);
  }

  const subjectPercent = computeSubjectPercent(unitSummaries);
  const subjectBand = getProgressStatusBand(subjectPercent);

  return {
    units: unitSummaries,
    unitById,
    topicNoteCounts,
    subjectPercent,
    subjectBand,
    subjectStatusLabel: STATUS_LABEL[subjectBand],
    coveredTopics: totalCovered,
    totalTopics,
    nextTopic,
    allCovered: totalTopics > 0 && totalCovered === totalTopics,
  };
}
