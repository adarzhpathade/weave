import "server-only";
import type { FacultyAssignmentRow, FacultyTodayData } from "@/components/faculty/types";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { getFacultyAnnouncements } from "./announcements";
import { getFacultyAssignments } from "./assignments";
import { getFacultyClasses } from "./classes";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_UPCOMING = 4;

/**
 * Composes the faculty Today dashboard in parallel from assignments, classes,
 * and the teacher's latest announcement.
 */
export async function getFacultyToday(f: SessionFaculty): Promise<FacultyTodayData> {
  const [assignmentsData, classes, latestAnnouncements] = await Promise.all([
    getFacultyAssignments(f),
    getFacultyClasses(f),
    getFacultyAnnouncements(f, 1),
  ]);

  const nowIso = assignmentsData.now;
  const nowMs = new Date(nowIso).getTime();
  const windowEndMs = nowMs + SEVEN_DAYS_MS;

  const toMarkCandidates: FacultyAssignmentRow[] = [];
  const upcomingCandidates: FacultyAssignmentRow[] = [];
  let papersToMark = 0;

  for (const item of assignmentsData.items) {
    const dueMs = new Date(item.dueAt).getTime();
    const unmarked = Math.max(0, item.studentCount - item.marked);

    if (item.state === "to_mark" && unmarked > 0) {
      toMarkCandidates.push(item);
      papersToMark += unmarked;
    } else if (dueMs > nowMs && dueMs <= windowEndMs) {
      upcomingCandidates.push(item);
    }
  }

  toMarkCandidates.sort((a, b) => {
    const unmarkedDiff =
      Math.max(0, b.studentCount - b.marked) - Math.max(0, a.studentCount - a.marked);
    if (unmarkedDiff !== 0) {
      return unmarkedDiff;
    }
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });

  upcomingCandidates.sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
  );

  return {
    now: nowIso,
    toMark: toMarkCandidates[0] ?? null,
    papersToMark,
    assignmentsToMark: toMarkCandidates.length,
    upcoming: upcomingCandidates.slice(0, MAX_UPCOMING),
    classes,
    lastAnnouncement: latestAnnouncements[0] ?? null,
  };
}
