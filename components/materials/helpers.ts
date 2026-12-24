import { formatFileSize } from "@/components/faculty/announcements/helpers";
import { APP_TIME_ZONE, toDate } from "@/components/nav/time";
import type { MaterialRow, MaterialsPageData } from "./types";

export type StudentMaterialGroup = {
  id: string;
  shortName: string;
  name: string;
  colorIndex: number;
  items: MaterialRow[];
};

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "short",
});

/** Formats PDF page count ("1 page", "12 pages") or null when unknown. */
export function formatMaterialPages(pageCount: number | null): string | null {
  if (pageCount === null || !Number.isFinite(pageCount) || pageCount <= 0) {
    return null;
  }
  const rounded = Math.round(pageCount);
  return rounded === 1 ? "1 page" : `${rounded} pages`;
}

/** Formats pages with size fallback when pageCount is not available yet. */
export function formatStudentMaterialMeta(pageCount: number | null, sizeBytes: number): string {
  return formatMaterialPages(pageCount) ?? formatFileSize(sizeBytes);
}

/** Formats a material share date in IST ("23 Dec"). */
export function formatStudentMaterialDate(iso: string): string {
  const date = toDate(iso);
  const parts = shortDateFormatter.formatToParts(date);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  return `${day} ${month}`.trim();
}

/** Matches a student material row against a lowercased search needle. */
export function matchesStudentMaterialQuery(item: MaterialRow, needle: string): boolean {
  if (!needle) return true;
  const fields = [
    item.title,
    item.unitLabel ?? "",
    item.teacherName ?? "",
    item.subjectShortName,
  ];
  return fields.some((field) => field.toLocaleLowerCase().includes(needle));
}

/** Groups visible materials by subject, keeping the subject plan order. */
export function groupMaterialsBySubject(
  items: readonly MaterialRow[],
  subjects: MaterialsPageData["subjects"],
): StudentMaterialGroup[] {
  const bySubject = new Map<string, MaterialRow[]>();
  for (const item of items) {
    const bucket = bySubject.get(item.subjectId);
    if (bucket) {
      bucket.push(item);
    } else {
      bySubject.set(item.subjectId, [item]);
    }
  }

  const groups: StudentMaterialGroup[] = [];
  const seen = new Set<string>();

  for (const subject of subjects) {
    const groupItems = bySubject.get(subject.id);
    if (!groupItems || groupItems.length === 0) continue;
    seen.add(subject.id);
    groups.push({
      id: subject.id,
      shortName: subject.shortName,
      name: subject.name,
      colorIndex: subject.colorIndex,
      items: groupItems,
    });
  }

  for (const [subjectId, groupItems] of bySubject.entries()) {
    if (seen.has(subjectId) || groupItems.length === 0) continue;
    const first = groupItems[0]!;
    groups.push({
      id: subjectId,
      shortName: first.subjectShortName,
      name: first.subjectShortName,
      colorIndex: first.colorIndex,
      items: groupItems,
    });
  }

  return groups;
}
