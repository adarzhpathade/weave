import type {
  AssignmentState,
  ClassRosterRow,
  ClassUnitProgress,
  FacultyClassCard,
} from "@/components/faculty/types";
import type { ProgressStatusBand } from "@/lib/progress";

export type ClassTab = "progress" | "assignments" | "students";

export const CLASS_TAB_OPTIONS: readonly { id: ClassTab; label: string }[] = [
  { id: "progress", label: "Progress" },
  { id: "assignments", label: "Assignments" },
  { id: "students", label: "Students" },
];

export function parseClassTab(raw: string | undefined): ClassTab {
  if (raw === "assignments" || raw === "students" || raw === "progress") {
    return raw;
  }
  return "progress";
}

export function classesHeaderLabel(classes: readonly FacultyClassCard[]): string {
  const count = classes.length;
  const countWord = count === 1 ? "1 class" : `${count} classes`;
  const semesters = Array.from(new Set(classes.map((cls) => cls.semester))).sort((a, b) => a - b);

  if (semesters.length === 0) {
    return `Semester 5 · ${countWord}`;
  }
  if (semesters.length === 1) {
    return `Semester ${semesters[0]} · ${countWord}`;
  }
  return `Semesters ${semesters.join(", ")} · ${countWord}`;
}

export type LowestTopic = {
  id: string;
  title: string;
  coveredPercent: number;
};

/**
 * Returns the least covered topic across all units when there is at least one student
 * and at least one topic below 60% coverage; returns null otherwise.
 */
export function findLowestTopic(
  units: readonly ClassUnitProgress[],
  studentCount: number,
): LowestTopic | null {
  if (studentCount <= 0) {
    return null;
  }

  let lowest: LowestTopic | null = null;
  for (const unit of units) {
    for (const topic of unit.topics) {
      if (lowest === null || topic.coveredPercent < lowest.coveredPercent) {
        lowest = {
          id: topic.id,
          title: topic.title,
          coveredPercent: topic.coveredPercent,
        };
      }
    }
  }

  if (lowest === null || lowest.coveredPercent >= 60) {
    return null;
  }

  return lowest;
}

export type BandRowSpec = {
  key: ProgressStatusBand;
  label: string;
  barTone: string;
};

export const BAND_ROWS: readonly BandRowSpec[] = [
  { key: "mastered", label: "Mastered", barTone: "bg-lime" },
  { key: "in_progress", label: "In progress", barTone: "bg-ink" },
  { key: "low", label: "Low", barTone: "bg-late" },
  { key: "not_started", label: "Not started", barTone: "bg-muted" },
];

const ASSIGNMENT_STATE_LABEL: Record<AssignmentState, string> = {
  to_mark: "To mark",
  open: "Open",
  done: "All marked",
};

const ASSIGNMENT_STATE_STYLE: Record<AssignmentState, string> = {
  to_mark: "bg-late text-on-status",
  open: "border border-ink text-ink",
  done: "bg-lime text-on-status",
};

export function assignmentStateLabel(state: AssignmentState): string {
  return ASSIGNMENT_STATE_LABEL[state];
}

export function assignmentStateStyle(state: AssignmentState): string {
  return ASSIGNMENT_STATE_STYLE[state];
}

export function filterRoster(
  roster: readonly ClassRosterRow[],
  query: string,
  missingOnly: boolean,
): ClassRosterRow[] {
  const needle = query.trim().toLowerCase();
  return roster.filter((student) => {
    if (missingOnly && student.notSubmitted <= 0) {
      return false;
    }
    if (!needle) {
      return true;
    }
    return (
      student.fullName.toLowerCase().includes(needle) ||
      student.enrollmentNo.toLowerCase().includes(needle)
    );
  });
}

export function newAssignmentHref(subjectId: string, divisionId: string): string {
  const params = new URLSearchParams({
    subject: subjectId,
    division: divisionId,
  });
  return `/faculty/assignments/new?${params.toString()}`;
}

export type ClassesSummary = {
  papersToMark: number;
  studentsTotal: number;
  openAssignments: number;
  pendingClasses: FacultyClassCard[];
};

function nonNegInt(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

/**
 * Aggregates sidebar totals across all taught classes, counting each division's
 * student headcount only once even when a teacher teaches multiple subjects to it.
 */
export function summarizeClasses(classes: readonly FacultyClassCard[]): ClassesSummary {
  let papersToMark = 0;
  let openAssignments = 0;
  const studentsByDivision = new Map<string, number>();
  const pendingClasses: FacultyClassCard[] = [];

  for (const cls of classes) {
    const toMark = nonNegInt(cls.papersToMark);
    const open = nonNegInt(cls.openAssignments);
    const students = nonNegInt(cls.studentCount);

    papersToMark += toMark;
    openAssignments += open;

    const existing = studentsByDivision.get(cls.divisionId) ?? 0;
    if (students > existing) {
      studentsByDivision.set(cls.divisionId, students);
    }

    if (toMark > 0) {
      pendingClasses.push(cls);
    }
  }

  let studentsTotal = 0;
  for (const count of studentsByDivision.values()) {
    studentsTotal += count;
  }

  return {
    papersToMark,
    studentsTotal,
    openAssignments,
    pendingClasses,
  };
}
