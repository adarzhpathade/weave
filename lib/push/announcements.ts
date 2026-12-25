import "server-only";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { takesSubject } from "@/lib/db/queries/faculty/shared";
import { announcements, divisions, pushSubscriptions, students, subjects } from "@/lib/db/schema";
import { sendPushToStudent, type PushPayload } from "./send";

const MAX_BODY_LENGTH = 120;
const BATCH_SIZE = 5;

/**
 * Formats the Web Push payload for a faculty announcement.
 */
export function buildAnnouncementPushPayload(input: {
  id: string;
  title: string;
  body: string;
  subjectShort: string | null;
}): PushPayload {
  const title = input.subjectShort ? `${input.subjectShort} · ${input.title}` : input.title;
  const normalizedBody = input.body.replace(/\s+/g, " ").trim();
  const body =
    normalizedBody.length > MAX_BODY_LENGTH
      ? `${normalizedBody.slice(0, MAX_BODY_LENGTH - 1).trimEnd()}…`
      : normalizedBody;

  return {
    title,
    body,
    url: "/home",
    tag: `announcement-${input.id}`,
  };
}

/**
 * Sends Web Push notifications for newly created announcements to all active
 * students in each announcement's division who take the subject and have a
 * saved push subscription. Runs in parallel batches of 5, logs failures, and
 * never throws.
 */
export async function notifyAnnouncement(
  ids: string[],
): Promise<{ sent: number; failed: number }> {
  const uniqueIds = Array.from(new Set(ids)).filter((id) => id.trim().length > 0);
  if (uniqueIds.length === 0) {
    return { sent: 0, failed: 0 };
  }

  try {
    const recipients = await db
      .selectDistinct({
        announcementId: announcements.id,
        title: announcements.title,
        body: announcements.body,
        subjectShort: subjects.shortName,
        studentId: students.id,
      })
      .from(announcements)
      .leftJoin(subjects, eq(announcements.subjectId, subjects.id))
      .innerJoin(
        divisions,
        sql`${announcements.divisionId} IS NULL OR ${divisions.id} = ${announcements.divisionId}`,
      )
      .innerJoin(students, eq(students.divisionId, divisions.id))
      .innerJoin(pushSubscriptions, eq(pushSubscriptions.userId, students.userId))
      .where(
        and(
          inArray(announcements.id, uniqueIds),
          eq(students.status, "active"),
          eq(students.notifyAnnouncement, true),
          or(
            isNull(announcements.subjectId),
            takesSubject(announcements.subjectId),
          ),
        ),
      );

    let sent = 0;
    let failed = 0;

    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((recipient) => {
          const payload = buildAnnouncementPushPayload({
            id: recipient.announcementId,
            title: recipient.title,
            body: recipient.body,
            subjectShort: recipient.subjectShort ?? null,
          });
          return sendPushToStudent(recipient.studentId, payload);
        }),
      );

      for (let j = 0; j < results.length; j += 1) {
        const result = results[j];
        const recipient = batch[j];
        if (result?.status === "fulfilled") {
          sent += result.value.sent;
          failed += result.value.failed;
          if (result.value.failed > 0) {
            console.error(
              `Announcement push failed for announcement ${recipient?.announcementId} student ${recipient?.studentId}: ${result.value.failed} device(s) failed`,
            );
          }
        } else {
          failed += 1;
          console.error(
            `Announcement push rejected for announcement ${recipient?.announcementId} student ${recipient?.studentId}:`,
            result?.reason,
          );
        }
      }
    }

    return { sent, failed };
  } catch (error) {
    console.error("notifyAnnouncement failed:", error);
    return { sent: 0, failed: 0 };
  }
}
