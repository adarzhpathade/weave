import { dueText } from "@/components/faculty/format";
import { APP_TIME_ZONE, calendarDaysBetween, toDate } from "@/components/nav/time";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const IST_OFFSET_MS = (5 * 60 + 30) * MINUTE_MS;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function pad4(value: number): string {
  return String(value).padStart(4, "0");
}

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const longDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

const time12Formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function formatIstTime12(date: Date): string {
  const parts = time12Formatter.formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const period = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toLowerCase();
  return `${hour}:${minute} ${period}`;
}

function formatIstShortDay(date: Date): string {
  const parts = shortDateFormatter.formatToParts(date);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${weekday}, ${day} ${month}`;
}

function formatIstLongDay(date: Date): string {
  const parts = longDateFormatter.formatToParts(date);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${weekday}, ${day} ${month}`;
}

/** Converts an instant into IST (`YYYY-MM-DD`, `HH:mm`). Client-safe (no server/DB imports). */
export function dateToIstStrings(input: Date | string): { date: string; time: string } {
  const date = toDate(input);
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    date: `${pad4(shifted.getUTCFullYear())}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`,
    time: `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`,
  };
}

/** Validates a Gregorian `YYYY-MM-DD` date and `HH:mm` 24-hour time in IST and returns the UTC Date. */
export function parseIstDateTime(dateStr: string, timeStr: string): Date | null {
  const dateMatch = DATE_RE.exec(dateStr.trim());
  const timeMatch = TIME_RE.exec(timeStr.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number.parseInt(dateMatch[1]!, 10);
  const month = Number.parseInt(dateMatch[2]!, 10);
  const day = Number.parseInt(dateMatch[3]!, 10);
  const hour = Number.parseInt(timeMatch[1]!, 10);
  const minute = Number.parseInt(timeMatch[2]!, 10);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return new Date(utcMs - IST_OFFSET_MS);
}

/** Shifts a valid `YYYY-MM-DD` calendar date by `days` days. */
export function addIstDays(dateStr: string, days: number): string {
  const match = DATE_RE.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  const day = Number.parseInt(match[3]!, 10);
  const shifted = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return `${pad4(shifted.getUTCFullYear())}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

function relativeFuturePhrase(due: Date, now: Date): string {
  const days = calendarDaysBetween(now, due);
  if (days <= 0) {
    const diffMs = Math.max(0, due.getTime() - now.getTime());
    const hours = Math.floor(diffMs / HOUR_MS);
    if (hours >= 1) return hours === 1 ? "in 1 hour" : `in ${hours} hours`;
    const mins = Math.max(1, Math.round(diffMs / MINUTE_MS));
    return mins === 1 ? "in 1 minute" : `in ${mins} minutes`;
  }
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

function relativePastPhrase(due: Date, now: Date): string | null {
  const days = calendarDaysBetween(now, due);
  if (days === 0) return null;
  if (days === -1) return "yesterday";
  const count = Math.abs(days);
  return `${count} days ago`;
}

/**
 * Formats the Due column in `/faculty/assignments`:
 * - Past due: primary `"Was due Tue, 22 Dec"` (or `"Was due today, 2:00 pm"`), secondary `"2 days ago"`
 * - Upcoming: primary `"Fri, 25 Dec, 5:00 pm"`, secondary `"in 2 days"` / `"tomorrow"` / `"in 3 hours"`
 */
export function formatTableDue(
  iso: string,
  nowIso: string,
): { primary: string; secondary: string | null } {
  const due = toDate(iso);
  const now = toDate(nowIso);
  const isPast = due.getTime() <= now.getTime();

  if (isPast) {
    return {
      primary: dueText(due, now),
      secondary: relativePastPhrase(due, now),
    };
  }

  return {
    primary: `${formatIstShortDay(due)}, ${formatIstTime12(due)}`,
    secondary: relativeFuturePhrase(due, now),
  };
}

/**
 * Formats the Due preview line under the form inputs:
 * `"Friday, 25 December, 5:00 pm · in 2 days"` (or past phrase + `isPast: true`).
 */
export function formatFormDueWords(
  dateStr: string,
  timeStr: string,
  nowMs: number,
): { text: string; isPast: boolean; date: Date } | null {
  const due = parseIstDateTime(dateStr, timeStr);
  if (!due) return null;

  const now = new Date(nowMs);
  const isPast = due.getTime() <= nowMs;
  const full = `${formatIstLongDay(due)}, ${formatIstTime12(due)}`;
  const rel = isPast ? (relativePastPhrase(due, now) ?? "earlier today") : relativeFuturePhrase(due, now);

  return {
    text: `${full} · ${rel}`,
    isPast,
    date: due,
  };
}

/** Joins division names in plain English: `"CSIT-1"`, `"CSIT-1 and CSIT-2"`, `"CSIT-1, CSIT-2 and CY"`. */
export function formatDivisionList(names: readonly string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Audience line under the sticky preview in New/Edit assignment forms. */
export function formatAudienceNote(names: readonly string[], mode: "new" | "edit"): string {
  if (names.length === 0) {
    return "Choose at least one division to notify students.";
  }
  const list = formatDivisionList(names);
  if (mode === "edit") {
    return `Students in ${list} see the updated details.`;
  }
  return names.length === 1 ? `${list} gets a notification.` : `${list} get a notification.`;
}
