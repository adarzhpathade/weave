import type { CSSProperties } from "react";
import { APP_LOCALE, APP_TIME_ZONE, calendarDaysBetween } from "@/components/nav/time";
import type { TutorPageData, TutorSource, TutorSuggestion, TutorUIMessage } from "@/components/tutor/types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const shortDateFormat = new Intl.DateTimeFormat(APP_LOCALE, {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "short",
});

export function step(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}

export function formatChatAge(date: Date, now: Date): string {
  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE) return "Just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  const days = calendarDaysBetween(date, now);
  if (days <= 0) return `${Math.floor(diff / HOUR)}h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return shortDateFormat.format(date);
}

export type ParsedTutorError = {
  code: string | null;
  message: string;
};

/** Parses `{ error: { code, message } }` returned by `/api/tutor` via `APICallError`. */
export function parseTutorError(error: Error): ParsedTutorError {
  const raw =
    "responseBody" in error && typeof error.responseBody === "string" && error.responseBody.trim()
      ? error.responseBody
      : error.message;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && "error" in parsed) {
      const inner = (parsed as { error?: unknown }).error;
      if (inner && typeof inner === "object") {
        const code = "code" in inner && typeof inner.code === "string" ? inner.code : null;
        const message = "message" in inner && typeof inner.message === "string" ? inner.message : null;
        if (message) return { code, message };
      }
    }
  } catch {
    // Plain error message when the failure happened before JSON was received.
  }

  return {
    code: null,
    message: error.message.trim() || "Something went wrong. Check your connection and try again.",
  };
}

export function extractMessageText(message: TutorUIMessage): string {
  const chunks: string[] = [];
  for (const part of message.parts) {
    if (part.type === "text") {
      chunks.push(part.text);
    }
  }
  return chunks.join("");
}

export function extractMessageSources(message: TutorUIMessage): TutorSource[] {
  const byN = new Map<number, TutorSource>();
  for (const part of message.parts) {
    if (part.type === "data-sources" && Array.isArray(part.data)) {
      for (const src of part.data) {
        if (!byN.has(src.n)) byN.set(src.n, src);
      }
    }
  }
  return Array.from(byN.values()).sort((a, b) => a.n - b.n);
}

export function extractMessageSuggestion(message: TutorUIMessage): TutorSuggestion | null {
  for (const part of message.parts) {
    if (part.type === "data-suggestion" && part.data) {
      return part.data;
    }
  }
  return null;
}

const STARTER_COUNT = 3;

/** Up to three questions the tutor can really answer; empty when no PDF covers the chosen subject. */
export function buildStarterQuestions(
  subjectId: string | null,
  starterTopics: TutorPageData["starterTopics"],
): string[] {
  const names = new Set<string>();
  for (const topic of starterTopics) {
    if (subjectId !== null && topic.subjectId !== subjectId) continue;
    // Syllabus titles are often lists: "Paging, segmentation, swapping" → "Paging".
    const name = topic.title.split(/[,(:;]/)[0]?.trim() ?? "";
    if (name.length >= 3) names.add(name);
  }
  return Array.from(names)
    .slice(0, STARTER_COUNT)
    .map((name, index) => (index === 1 ? `Give me an example of ${name}.` : `Explain ${name} in simple words.`));
}

/** Sources the answer cites; all of them when it cites none. */
export function pickCitedSources(text: string, sources: TutorSource[]): TutorSource[] {
  const cited = new Set(
    Array.from(text.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)).flatMap((match) => (match[1] ?? "").split(",").map(Number)),
  );
  const used = sources.filter((source) => cited.has(source.n));
  return used.length > 0 ? used : sources;
}
