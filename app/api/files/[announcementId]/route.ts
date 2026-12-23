import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getSessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getVisibleSubjectIds } from "@/lib/db/queries/visibleSubjects";
import { announcements, divisions, students } from "@/lib/db/schema";
import { headStoredObject } from "@/lib/storage/objects";
import { presignUrl } from "@/lib/storage/presign";
import { DOWNLOAD_URL_TTL_SECONDS, extractDownloadFileName } from "@/lib/storage/validation";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PRIVATE_NO_STORE_TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "private, no-store",
} as const;

function plainError(message: string, status: number): NextResponse {
  return new NextResponse(message, {
    status,
    headers: PRIVATE_NO_STORE_TEXT_HEADERS,
  });
}

type RouteParams = {
  params: Promise<{ announcementId: string }>;
};

export async function GET(_request: NextRequest, context: RouteParams): Promise<NextResponse> {
  const [faculty, student] = await Promise.all([getSessionFaculty(), getSessionStudent()]);
  if (!faculty && !student) {
    return plainError("Unauthorized", 401);
  }

  const { announcementId } = await context.params;
  if (!UUID_PATTERN.test(announcementId)) {
    return plainError("Not found", 404);
  }

  const [announcement] = await db
    .select({
      id: announcements.id,
      authorUserId: announcements.authorUserId,
      divisionId: announcements.divisionId,
      subjectId: announcements.subjectId,
      fileKey: announcements.fileKey,
    })
    .from(announcements)
    .where(eq(announcements.id, announcementId))
    .limit(1);

  const fileKey = announcement?.fileKey?.trim() || null;
  if (!announcement || !fileKey) {
    return plainError("Not found", 404);
  }

  const allowedAsAuthor = faculty !== null && announcement.authorUserId === faculty.userId;
  let allowed = allowedAsAuthor;

  if (!allowed && student !== null) {
    const [studentRow] = await db
      .select({
        id: students.id,
        divisionId: divisions.id,
        programId: divisions.programId,
        currentSemester: divisions.currentSemester,
      })
      .from(students)
      .innerJoin(divisions, eq(students.divisionId, divisions.id))
      .where(
        and(
          eq(students.id, student.studentId),
          eq(students.userId, student.userId),
          eq(students.status, "active"),
        ),
      )
      .limit(1);

    if (
      studentRow &&
      (announcement.divisionId === null || announcement.divisionId === studentRow.divisionId)
    ) {
      if (announcement.subjectId === null) {
        allowed = true;
      } else {
        const visibleSubjectIds = await getVisibleSubjectIds(
          studentRow.id,
          studentRow.programId,
          studentRow.currentSemester,
        );
        allowed = visibleSubjectIds.has(announcement.subjectId);
      }
    }
  }

  if (!allowed) {
    return plainError("Not found", 404);
  }

  const head = await headStoredObject(fileKey);
  if (!head.exists) {
    if (head.status === 404) {
      return plainError("This file is no longer available.", 404);
    }
    console.error(`Announcement file HEAD failed with status ${head.status}.`);
    return plainError("Couldn't open this file right now. Please try again.", 503);
  }

  const downloadName = extractDownloadFileName(fileKey);
  const signedUrl = presignUrl({
    method: "GET",
    key: fileKey,
    expiresInSeconds: DOWNLOAD_URL_TTL_SECONDS,
    query: {
      "response-content-type": "application/pdf",
      "response-content-disposition": `inline; filename="${downloadName}"`,
    },
  });

  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: signedUrl,
      "Cache-Control": "private, no-store",
    },
  });
}
