import type { AnnouncementKind, FacultyAnnouncement, FacultyClassRef } from "@/components/faculty/types";
import type { ChoiceOption } from "@/components/faculty/ui/ChoiceChips";
import { APP_TIME_ZONE, calendarDaysBetween, toDate } from "@/components/nav/time";

export type ComposerKind = "class" | "exam" | "material";
export type AnnouncementFilterKind = "all" | ComposerKind;

export type SubjectGroup = {
  subjectId: string;
  subjectShort: string;
  subjectName: string;
  subjectCode: string;
  colorIndex: number;
  divisions: { id: string; name: string }[];
};

export type SubjectFilterOption = {
  subjectId: string;
  subjectShort: string;
  colorIndex: number;
  count: number;
};

export type AnnouncementGroupId = "today" | "week" | "earlier";

export type AnnouncementGroup = {
  id: AnnouncementGroupId;
  label: string;
  items: FacultyAnnouncement[];
};

export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
export const BODY_MAX = 2000;
export const BODY_COUNTER_THRESHOLD = 1800;

export const KIND_LABEL: Readonly<Record<AnnouncementKind, string>> = {
  class: "Class",
  exam: "Exam",
  material: "Material",
  assignment: "Assignment",
};

export const KIND_OPTIONS: readonly ChoiceOption<ComposerKind>[] = [
  { id: "class", label: "Class" },
  { id: "exam", label: "Exam" },
  { id: "material", label: "Material" },
];

export const TITLE_PLACEHOLDER: Readonly<Record<ComposerKind, string>> = {
  class: "No lecture on Monday",
  exam: "Class test on Friday",
  material: "Unit 3 slides are up",
};

const GROUP_META: readonly { id: AnnouncementGroupId; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "earlier", label: "Earlier" },
];

/** Groups the teacher's `teaching` classes by subject while preserving server order. */
export function groupTeachingBySubject(teaching: readonly FacultyClassRef[]): SubjectGroup[] {
  const bySubject = new Map<string, SubjectGroup>();

  for (const cls of teaching) {
    const existing = bySubject.get(cls.subjectId);
    if (existing) {
      if (!existing.divisions.some((div) => div.id === cls.divisionId)) {
        existing.divisions.push({ id: cls.divisionId, name: cls.divisionName });
      }
      continue;
    }

    bySubject.set(cls.subjectId, {
      subjectId: cls.subjectId,
      subjectShort: cls.subjectShort,
      subjectName: cls.subjectName,
      subjectCode: cls.subjectCode,
      colorIndex: cls.colorIndex,
      divisions: [{ id: cls.divisionId, name: cls.divisionName }],
    });
  }

  return Array.from(bySubject.values());
}

/** Builds subject filter chips from the teacher's classes plus any subjects already posted under. */
export function buildSubjectFilters(
  teaching: readonly FacultyClassRef[],
  items: readonly FacultyAnnouncement[],
): SubjectFilterOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!item.subjectId) continue;
    counts.set(item.subjectId, (counts.get(item.subjectId) ?? 0) + 1);
  }

  const options = new Map<string, SubjectFilterOption>();
  for (const cls of teaching) {
    if (options.has(cls.subjectId)) continue;
    options.set(cls.subjectId, {
      subjectId: cls.subjectId,
      subjectShort: cls.subjectShort,
      colorIndex: cls.colorIndex,
      count: counts.get(cls.subjectId) ?? 0,
    });
  }

  for (const item of items) {
    if (!item.subjectId || !item.subjectShort || options.has(item.subjectId)) continue;
    options.set(item.subjectId, {
      subjectId: item.subjectId,
      subjectShort: item.subjectShort,
      colorIndex: item.colorIndex ?? 1,
      count: counts.get(item.subjectId) ?? 0,
    });
  }

  return Array.from(options.values());
}

/**
 * Formats the primary submit button label naming the chosen divisions:
 * - [] → "Post"
 * - ["CSIT-1"] → "Post to CSIT-1"
 * - ["CSIT-1", "CSIT-2"] → "Post to CSIT-1 and CSIT-2"
 * - ["CSIT-1", "CSIT-2", "CY"] → "Post to CSIT-1, CSIT-2 and CY"
 */
export function formatPostButtonLabel(divisionNames: readonly string[]): string {
  if (divisionNames.length === 0) return "Post";
  if (divisionNames.length === 1) return `Post to ${divisionNames[0]}`;
  if (divisionNames.length === 2) return `Post to ${divisionNames[0]} and ${divisionNames[1]}`;
  const head = divisionNames.slice(0, -1).join(", ");
  const last = divisionNames[divisionNames.length - 1];
  return `Post to ${head} and ${last}`;
}

/** Computes the live Post button label from the active subject, selected divisions, and upload/submit state. */
export function getComposerSubmitLabel(
  subjects: readonly SubjectGroup[],
  subjectId: string | null,
  divisionIds: readonly string[],
  pending: boolean,
  uploading: boolean,
): string {
  if (pending) return "Posting…";
  if (uploading) return "Uploading…";
  const selectedSubject = subjects.find((s) => s.subjectId === subjectId) ?? subjects[0];
  if (!selectedSubject) return "Post";
  const selectedDivisionNames = selectedSubject.divisions
    .filter((division) => divisionIds.includes(division.id))
    .map((division) => division.name);
  return formatPostButtonLabel(selectedDivisionNames);
}

/** Groups newest-first announcements into "Today", "This week" (last 6 days) and "Earlier" in IST. */
export function groupAnnouncementsByDate(
  items: readonly FacultyAnnouncement[],
  now: Date,
): AnnouncementGroup[] {
  const buckets: Record<AnnouncementGroupId, FacultyAnnouncement[]> = {
    today: [],
    week: [],
    earlier: [],
  };

  for (const item of items) {
    const createdDate = toDate(item.createdAt);
    const daysAgo = calendarDaysBetween(createdDate, now);
    if (daysAgo <= 0) {
      buckets.today.push(item);
    } else if (daysAgo <= 6) {
      buckets.week.push(item);
    } else {
      buckets.earlier.push(item);
    }
  }

  return GROUP_META.filter((group) => buckets[group.id].length > 0).map((group) => ({
    id: group.id,
    label: group.label,
    items: buckets[group.id],
  }));
}

/** Clamped read percentage (0–100) for the thin read-count bar; handles 0 students safely. */
export function readPercent(readCount: number, audienceCount: number): number {
  if (audienceCount <= 0 || !Number.isFinite(readCount) || !Number.isFinite(audienceCount)) {
    return 0;
  }
  const raw = Math.round((readCount / audienceCount) * 100);
  return Math.max(0, Math.min(100, raw));
}

/** Human-readable file size ("820 B", "420 KB", "2.4 MB"). */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1).replace(/\.0$/, "") : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace(/\.0$/, "")} MB`;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const postedDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const postedTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** DOM id for an announcement row's panel trigger button (`returnFocusId` target). */
export function rowButtonId(announcementId: string): string {
  return `announcement-row-${announcementId}`;
}

/**
 * Formats an announcement's timestamp for `AnnouncementPanel`:
 * - `relative`: "Posted just now", "Posted 20m ago", "Posted 2h ago", "Posted yesterday", "Posted 3d ago", "Posted 12 Nov"
 * - `full`: "Tue, 23 Dec 2026, 7:50 pm IST"
 */
export function formatPostedTime(
  createdIso: string,
  nowIso: string,
): { relative: string; full: string } {
  const created = toDate(createdIso);
  const now = toDate(nowIso);
  const diff = Math.max(0, now.getTime() - created.getTime());
  const daysAgo = calendarDaysBetween(created, now);

  const dateParts = postedDateFormatter.formatToParts(created);
  const weekday = dateParts.find((p) => p.type === "weekday")?.value ?? "";
  const day = dateParts.find((p) => p.type === "day")?.value ?? "";
  const month = dateParts.find((p) => p.type === "month")?.value ?? "";
  const year = dateParts.find((p) => p.type === "year")?.value ?? "";

  const timeParts = postedTimeFormatter.formatToParts(created);
  const hour = timeParts.find((p) => p.type === "hour")?.value ?? "";
  const minute = timeParts.find((p) => p.type === "minute")?.value ?? "";
  const period = (timeParts.find((p) => p.type === "dayPeriod")?.value ?? "").toLowerCase();

  let relative: string;
  if (diff < MINUTE_MS) {
    relative = "Posted just now";
  } else if (diff < HOUR_MS) {
    relative = `Posted ${Math.floor(diff / MINUTE_MS)}m ago`;
  } else if (diff < DAY_MS) {
    relative = `Posted ${Math.floor(diff / HOUR_MS)}h ago`;
  } else if (daysAgo === 1) {
    relative = "Posted yesterday";
  } else if (daysAgo < 7) {
    relative = `Posted ${daysAgo}d ago`;
  } else {
    relative = `Posted ${day} ${month}`;
  }

  return {
    relative,
    full: `${weekday}, ${day} ${month} ${year}, ${hour}:${minute} ${period} IST`,
  };
}
