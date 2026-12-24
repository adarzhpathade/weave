import type { FacultyClassRef } from "@/components/faculty/types";
import type { FacultyMaterialRow, MaterialUnitOption, ResourceStatus } from "./types";
import { formatFileSize } from "@/components/faculty/announcements/helpers";
import type { SubjectGroup } from "@/components/faculty/announcements/helpers";
import { APP_TIME_ZONE, toDate } from "@/components/nav/time";

export type MaterialStatusFilter = "all" | ResourceStatus;

export type MaterialSubjectFilterOption = {
  subjectId: string;
  subjectShort: string;
  colorIndex: number;
  count: number;
};

export const TITLE_MIN = 1;
export const TITLE_MAX = 120;
export const TITLE_COUNTER_AT = 100;

export const POLL_INTERVAL_MS = 5_000;
export const POLL_MAX_MS = 3 * 60 * 1_000;

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "short",
});

/** Derives an editable initial title from a selected PDF file name. */
export function titleFromFileName(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "";
  const withoutExt = base.replace(/\.pdf$/i, "");
  const cleaned = withoutExt.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, TITLE_MAX);
}

/** Formats page count ("1 page", "12 pages") or null when unknown. */
export function formatPagesCount(pageCount: number | null): string | null {
  if (pageCount === null || !Number.isFinite(pageCount) || pageCount <= 0) {
    return null;
  }
  const rounded = Math.round(pageCount);
  return rounded === 1 ? "1 page" : `${rounded} pages`;
}

/** Formats pages and file size ("12 pages · 2.4 MB" or "2.4 MB"). */
export function formatPagesAndSize(pageCount: number | null, sizeBytes: number): string {
  const pages = formatPagesCount(pageCount);
  const size = formatFileSize(sizeBytes);
  return pages ? `${pages} · ${size}` : size;
}

/** Formats a material upload date in IST ("23 Dec"). */
export function formatMaterialDate(iso: string): string {
  const date = toDate(iso);
  const parts = shortDateFormatter.formatToParts(date);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${day} ${month}`.trim();
}

/** Human-readable status text matching the faculty materials table and panel. */
export function statusLabel(status: ResourceStatus): string {
  if (status === "processing") return "Reading…";
  if (status === "ready") return "Ready";
  return "Can't read";
}

/** DOM id for a material row trigger (`returnFocusId` target). */
export function materialRowButtonId(materialId: string): string {
  return `material-row-${materialId}`;
}

/** Matches a material row against a lowercased search needle. */
export function matchesMaterialQuery(row: FacultyMaterialRow, needle: string): boolean {
  if (!needle) return true;
  const fields = [
    row.title,
    row.fileName,
    row.unitLabel ?? "",
    row.subjectShortName,
    ...row.divisions.map((division) => division.name),
  ];
  return fields.some((field) => field.toLocaleLowerCase().includes(needle));
}

/** Builds subject filter chips from taught classes plus any subjects in the uploaded items. */
export function buildMaterialSubjectFilters(
  teaching: readonly FacultyClassRef[],
  items: readonly FacultyMaterialRow[],
): MaterialSubjectFilterOption[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.subjectId, (counts.get(item.subjectId) ?? 0) + 1);
  }

  const options = new Map<string, MaterialSubjectFilterOption>();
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
    if (options.has(item.subjectId)) continue;
    options.set(item.subjectId, {
      subjectId: item.subjectId,
      subjectShort: item.subjectShortName,
      colorIndex: item.colorIndex,
      count: counts.get(item.subjectId) ?? 0,
    });
  }

  return Array.from(options.values());
}

/** Collects selectable divisions for editing an existing material's classes. */
export function divisionsForMaterialEdit(
  row: FacultyMaterialRow,
  subjects: readonly SubjectGroup[],
): { id: string; name: string }[] {
  const fromTeaching = subjects.find((s) => s.subjectId === row.subjectId)?.divisions ?? [];
  const merged = new Map<string, { id: string; name: string }>();
  for (const division of fromTeaching) {
    merged.set(division.id, division);
  }
  for (const division of row.divisions) {
    if (!merged.has(division.id)) {
      merged.set(division.id, division);
    }
  }
  return Array.from(merged.values());
}

/** Filters unit options for a single subject. */
export function unitsForSubject(
  units: readonly MaterialUnitOption[],
  subjectId: string,
): MaterialUnitOption[] {
  return units.filter((unit) => unit.subjectId === subjectId);
}

/** Order-independent string set equality for dirty-state checks. */
export function equalIdSets(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((id) => setB.has(id));
}
