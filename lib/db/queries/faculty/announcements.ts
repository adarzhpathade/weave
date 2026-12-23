import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { FacultyAnnouncement } from "@/components/faculty/types";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import { announcementReads, announcements, divisions, students, subjects } from "@/lib/db/schema";
import { takesSubject } from "./shared";

const MAX_ANNOUNCEMENTS = 50;

function extractFileName(fileKey: string | null): string | null {
  if (!fileKey) {
    return null;
  }
  const trimmed = fileKey.trim();
  if (!trimmed) {
    return null;
  }
  const segments = trimmed.split("/").filter(Boolean);
  return segments.length > 0 ? (segments[segments.length - 1] ?? null) : null;
}

/**
 * Returns announcements authored by the signed-in teacher, newest first (max 50),
 * with audience and read counts restricted strictly to active students of that
 * division (who take the subject when a subject is set).
 */
export async function getFacultyAnnouncements(
  f: SessionFaculty,
  limit: number = MAX_ANNOUNCEMENTS,
): Promise<FacultyAnnouncement[]> {
  const safeLimit = Math.max(1, Math.min(limit, MAX_ANNOUNCEMENTS));

  const rows = await db
    .select({
      id: announcements.id,
      kind: announcements.kind,
      title: announcements.title,
      body: announcements.body,
      fileKey: announcements.fileKey,
      subjectId: announcements.subjectId,
      subjectShort: subjects.shortName,
      divisionId: announcements.divisionId,
      divisionName: divisions.name,
      createdAt: announcements.createdAt,
    })
    .from(announcements)
    .leftJoin(subjects, eq(announcements.subjectId, subjects.id))
    .leftJoin(divisions, eq(announcements.divisionId, divisions.id))
    .where(eq(announcements.authorUserId, f.userId))
    .orderBy(desc(announcements.createdAt))
    .limit(safeLimit);

  if (rows.length === 0) {
    return [];
  }

  const announcementIds = rows.map((row) => row.id);

  const countRows = await db
    .select({
      announcementId: announcements.id,
      audienceCount: sql<number>`count(distinct ${students.id})::int`,
      readCount: sql<number>`count(distinct ${announcementReads.userId})::int`,
    })
    .from(announcements)
    .innerJoin(
      divisions,
      sql`${announcements.divisionId} IS NULL OR ${divisions.id} = ${announcements.divisionId}`,
    )
    .innerJoin(students, eq(students.divisionId, divisions.id))
    .leftJoin(
      announcementReads,
      and(
        eq(announcementReads.announcementId, announcements.id),
        eq(announcementReads.userId, students.userId),
      ),
    )
    .where(
      and(
        inArray(announcements.id, announcementIds),
        or(
          and(isNull(announcements.subjectId), eq(students.status, "active")),
          and(isNotNull(announcements.subjectId), takesSubject(announcements.subjectId)),
        ),
      ),
    )
    .groupBy(announcements.id);

  const countsByAnnouncementId = new Map<string, { audienceCount: number; readCount: number }>();
  for (const row of countRows) {
    countsByAnnouncementId.set(row.announcementId, {
      audienceCount: row.audienceCount,
      readCount: row.readCount,
    });
  }

  const colorIndexByClass = new Map<string, number>();
  const colorIndexBySubject = new Map<string, number>();
  for (const cls of f.teaching) {
    colorIndexByClass.set(`${cls.subjectId}:${cls.divisionId}`, cls.colorIndex);
    if (!colorIndexBySubject.has(cls.subjectId)) {
      colorIndexBySubject.set(cls.subjectId, cls.colorIndex);
    }
  }

  return rows.map((row) => {
    const counts = countsByAnnouncementId.get(row.id) ?? { audienceCount: 0, readCount: 0 };
    const colorIndex =
      row.subjectId === null
        ? null
        : row.divisionId !== null
          ? (colorIndexByClass.get(`${row.subjectId}:${row.divisionId}`) ??
            colorIndexBySubject.get(row.subjectId) ??
            null)
          : (colorIndexBySubject.get(row.subjectId) ?? null);

    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      fileName: extractFileName(row.fileKey),
      subjectId: row.subjectId,
      subjectShort: row.subjectShort ?? null,
      colorIndex,
      divisionName: row.divisionName ?? null,
      createdAt: row.createdAt.toISOString(),
      readCount: counts.readCount,
      audienceCount: counts.audienceCount,
    };
  });
}
