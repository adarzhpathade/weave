import type { CSSProperties } from "react";
import { APP_TIME_ZONE, calendarDaysBetween, toDate } from "@/components/nav/time";

export type TeacherNameParts = {
  honorific: string | null;
  first: string;
  last: string;
  initials: string;
};

const HONORIFIC_MAP: Readonly<Record<string, string>> = {
  dr: "Dr.",
  prof: "Prof.",
  mr: "Mr.",
  mrs: "Mrs.",
  ms: "Ms.",
};

function normalizeHonorific(token: string): string | null {
  const key = token.replace(/\.$/, "").toLowerCase();
  return HONORIFIC_MAP[key] ?? null;
}

/**
 * Splits a faculty name into honorific, first name, remaining surname(s) and 1–2 letter initials.
 * Examples:
 * - "Prof. Meera Joshi" → `{ honorific: "Prof.", first: "Meera", last: "Joshi", initials: "MJ" }`
 * - "Dr. Rajesh Kumar Patel" → `{ honorific: "Dr.", first: "Rajesh", last: "Kumar Patel", initials: "RP" }`
 * - "Meera" → `{ honorific: null, first: "Meera", last: "", initials: "M" }`
 */
export function splitTeacherName(fullName: string): TeacherNameParts {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { honorific: null, first: "", last: "", initials: "?" };
  }

  let honorific: string | null = null;
  let nameTokens = tokens;

  if (tokens.length > 1) {
    const matched = normalizeHonorific(tokens[0] ?? "");
    if (matched) {
      honorific = matched;
      nameTokens = tokens.slice(1);
    }
  }

  const first = nameTokens[0] ?? "";
  const rest = nameTokens.slice(1);
  const last = rest.join(" ");

  const firstChar = first.charAt(0);
  const lastChar = rest.length > 0 ? (rest[rest.length - 1]?.charAt(0) ?? "") : "";
  const initials = `${firstChar}${lastChar}`.toUpperCase() || "?";

  return { honorific, first, last, initials };
}

/**
 * Formal greeting name for the Today header: "Prof. Meera Joshi" → "Prof. Joshi".
 * Falls back to the first name when there is no honorific or no surname.
 */
export function greetingName(fullName: string): string {
  const { honorific, first, last } = splitTeacherName(fullName);
  if (!honorific) return first;
  const surname = last.split(/\s+/).filter(Boolean).pop() ?? "";
  if (surname) return `${honorific} ${surname}`;
  return first ? `${honorific} ${first}` : honorific;
}

function clampCount(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

/** "1 paper" / "12 papers" / "0 papers". */
export function papersText(n: number): string {
  const count = clampCount(n);
  return count === 1 ? "1 paper" : `${count} papers`;
}

/** "1 student" / "60 students" / "0 students". */
export function studentsText(n: number): string {
  const count = clampCount(n);
  return count === 1 ? "1 student" : `${count} students`;
}

const istTimeParts = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const istDateParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

function formatIstTime(date: Date): string {
  const parts = istTimeParts.formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const period = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toLowerCase();
  return `${hour}:${minute} ${period}`;
}

function formatIstShortDate(date: Date): string {
  const parts = istDateParts.formatToParts(date);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${weekday}, ${day} ${month}`;
}

/**
 * Formats an assignment deadline relative to `now` in IST (server-safe, deterministic across ICU builds):
 * - Same day, upcoming: "Due today, 5:00 pm"
 * - Same day, passed: "Was due today, 2:00 pm"
 * - Future day: "Due Fri, 25 Dec"
 * - Past day: "Was due Tue, 22 Dec"
 */
export function dueText(iso: string | Date, now: string | Date): string {
  const dueDate = toDate(iso);
  const nowDate = toDate(now);
  const days = calendarDaysBetween(nowDate, dueDate);
  const past = dueDate.getTime() < nowDate.getTime();

  if (days === 0) {
    return `${past ? "Was due" : "Due"} today, ${formatIstTime(dueDate)}`;
  }

  return `${past ? "Was due" : "Due"} ${formatIstShortDate(dueDate)}`;
}

/** Index for CSS stagger utilities (`--n` custom property). */
export function step(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}
