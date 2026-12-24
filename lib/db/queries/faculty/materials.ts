import "server-only";
import { asc, desc, eq, inArray } from "drizzle-orm";
import type {
  FacultyMaterialRow,
  FacultyMaterialsPageData,
  MaterialUnitOption,
  ResourceStatus,
} from "@/components/faculty/materials/types";
import { isAiConfigured } from "@/lib/ai/config";
import { STALE_PROCESSING_MS } from "@/lib/ai/rag/ingest";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import { divisions, resourceDivisions, resources, subjects, units } from "@/lib/db/schema";

const ERROR_STATUS_MESSAGES: Record<string, string> = {
  no_text: "This PDF is a scan, so the AI can't read it. Students can still open it.",
  too_long: "This PDF is too long for the AI to index. Students can still open it.",
  unreadable: "Couldn't read this PDF (it may be damaged or password-protected).",
  not_configured: "AI isn't set up yet, so this PDF wasn't indexed. Students can still open it.",
  busy: "AI was busy when indexing this PDF. Try again in a moment.",
  failed: "Couldn't index this PDF for AI. Try again.",
};

function getStatusMessage(status: ResourceStatus, errorCode: string | null): string | null {
  if (status !== "failed") {
    return null;
  }
  return (errorCode && ERROR_STATUS_MESSAGES[errorCode]) || ERROR_STATUS_MESSAGES.failed!;
}

/** Reading the same file again cannot change these. */
const PERMANENT_ERROR_CODES = new Set(["no_text", "too_long"]);

function canRetryResource(
  status: ResourceStatus,
  errorCode: string | null,
  processingStartedAt: Date | null,
  updatedAt: Date,
  now: Date,
): boolean {
  if (status === "failed") {
    return errorCode === null || !PERMANENT_ERROR_CODES.has(errorCode);
  }
  if (status === "processing") {
    const startedAt = processingStartedAt ?? updatedAt;
    return now.getTime() - startedAt.getTime() >= STALE_PROCESSING_MS;
  }
  return false;
}

function formatUnitLabel(order: number | null, title: string | null): string | null {
  if (order === null || title === null) {
    return null;
  }
  return `${order} · ${title}`;
}

/**
 * Loads the signed-in teacher's uploaded course materials (newest first) along
 * with their divisions, AI indexing status, retry availability, and the units
 * of the subjects they teach.
 */
export async function getFacultyMaterials(
  faculty: SessionFaculty,
): Promise<FacultyMaterialsPageData> {
  const now = new Date();
  const aiConfigured = isAiConfigured();
  const taughtSubjectIds = Array.from(new Set(faculty.teaching.map((cls) => cls.subjectId)));

  const [resourceRows, unitRows] = await Promise.all([
    db
      .select({
        id: resources.id,
        title: resources.title,
        subjectId: resources.subjectId,
        subjectShortName: subjects.shortName,
        unitId: resources.unitId,
        unitOrder: units.order,
        unitTitle: units.title,
        fileName: resources.fileName,
        pageCount: resources.pageCount,
        sizeBytes: resources.sizeBytes,
        status: resources.status,
        errorCode: resources.errorCode,
        processingStartedAt: resources.processingStartedAt,
        updatedAt: resources.updatedAt,
        createdAt: resources.createdAt,
      })
      .from(resources)
      .innerJoin(subjects, eq(resources.subjectId, subjects.id))
      .leftJoin(units, eq(resources.unitId, units.id))
      .where(eq(resources.uploadedBy, faculty.userId))
      .orderBy(desc(resources.createdAt)),
    taughtSubjectIds.length > 0
      ? db
          .select({
            id: units.id,
            subjectId: units.subjectId,
            order: units.order,
            title: units.title,
          })
          .from(units)
          .where(inArray(units.subjectId, taughtSubjectIds))
          .orderBy(asc(units.order), asc(units.title))
      : Promise.resolve([]),
  ]);

  const materialUnits: MaterialUnitOption[] = unitRows.map((row) => ({
    id: row.id,
    subjectId: row.subjectId,
    label: `${row.order} · ${row.title}`,
  }));

  if (resourceRows.length === 0) {
    return {
      now: now.toISOString(),
      items: [],
      units: materialUnits,
      aiConfigured,
    };
  }

  const resourceIds = resourceRows.map((row) => row.id);
  const divisionRows = await db
    .select({
      resourceId: resourceDivisions.resourceId,
      divisionId: divisions.id,
      divisionName: divisions.name,
    })
    .from(resourceDivisions)
    .innerJoin(divisions, eq(resourceDivisions.divisionId, divisions.id))
    .where(inArray(resourceDivisions.resourceId, resourceIds))
    .orderBy(asc(divisions.name));

  const divisionsByResourceId = new Map<string, { id: string; name: string }[]>();
  for (const row of divisionRows) {
    let list = divisionsByResourceId.get(row.resourceId);
    if (!list) {
      list = [];
      divisionsByResourceId.set(row.resourceId, list);
    }
    list.push({ id: row.divisionId, name: row.divisionName });
  }

  const colorIndexByClass = new Map<string, number>();
  const colorIndexBySubject = new Map<string, number>();
  for (const cls of faculty.teaching) {
    colorIndexByClass.set(`${cls.subjectId}:${cls.divisionId}`, cls.colorIndex);
    if (!colorIndexBySubject.has(cls.subjectId)) {
      colorIndexBySubject.set(cls.subjectId, cls.colorIndex);
    }
  }

  const items: FacultyMaterialRow[] = resourceRows.map((row) => {
    const rowDivisions = divisionsByResourceId.get(row.id) ?? [];
    let colorIndex = colorIndexBySubject.get(row.subjectId) ?? 1;
    for (const div of rowDivisions) {
      const classColor = colorIndexByClass.get(`${row.subjectId}:${div.id}`);
      if (classColor !== undefined) {
        colorIndex = classColor;
        break;
      }
    }

    return {
      id: row.id,
      title: row.title,
      subjectId: row.subjectId,
      subjectShortName: row.subjectShortName,
      colorIndex,
      unitId: row.unitId ?? null,
      unitLabel: formatUnitLabel(row.unitOrder, row.unitTitle),
      divisions: rowDivisions,
      fileName: row.fileName,
      pageCount: row.pageCount ?? null,
      sizeBytes: row.sizeBytes,
      status: row.status,
      statusMessage: getStatusMessage(row.status, row.errorCode),
      canRetry: canRetryResource(row.status, row.errorCode, row.processingStartedAt, row.updatedAt, now),
      createdAt: row.createdAt.toISOString(),
      href: `/api/files/materials/${row.id}`,
    };
  });

  return {
    now: now.toISOString(),
    items,
    units: materialUnits,
    aiConfigured,
  };
}
