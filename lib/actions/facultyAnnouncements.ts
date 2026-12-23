"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { canTeach, getSessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import { announcements } from "@/lib/db/schema";
import { notifyAnnouncement } from "@/lib/push/announcements";
import type { ActionResult } from "./types";

const uuidSchema = z.string().uuid("Invalid identifier.");

const createAnnouncementSchema = z.object({
  subjectId: uuidSchema,
  divisionIds: z
    .array(uuidSchema)
    .min(1, "Choose at least one division.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate divisions are not allowed.",
    }),
  kind: z.enum(["exam", "class", "material"]),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(120, "Title must be 120 characters or fewer."),
  body: z
    .string()
    .trim()
    .max(2000, "Message must be 2000 characters or fewer."),
});

export async function createAnnouncement(input: {
  subjectId: string;
  divisionIds: string[];
  kind: "exam" | "class" | "material";
  title: string;
  body: string;
}): Promise<ActionResult<{ count: number }>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in again." },
    };
  }

  const parsed = createAnnouncementSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check your announcement and try again.",
      },
    };
  }

  const { subjectId, divisionIds, kind, title, body } = parsed.data;

  for (const divisionId of divisionIds) {
    if (!canTeach(faculty, subjectId, divisionId)) {
      return {
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      };
    }
  }

  try {
    const inserted = await db
      .insert(announcements)
      .values(
        divisionIds.map((divisionId) => ({
          authorUserId: faculty.userId,
          divisionId,
          subjectId,
          kind,
          title,
          body,
        })),
      )
      .returning({ id: announcements.id });

    const ids = inserted.map((row) => row.id);

    revalidatePath("/home");
    revalidatePath("/faculty", "layout");

    if (ids.length > 0) {
      try {
        after(async () => {
          try {
            await notifyAnnouncement(ids);
          } catch (error) {
            console.error("notifyAnnouncement failed:", error);
          }
        });
      } catch (error) {
        console.error("Failed to schedule announcement push notifications:", error);
      }
    }

    return { ok: true, data: { count: inserted.length } };
  } catch (error) {
    console.error("createAnnouncement failed:", error);
    return {
      ok: false,
      error: {
        code: "CREATE_FAILED",
        message: "Couldn't post your announcement right now. Please try again.",
      },
    };
  }
}

export async function deleteAnnouncement(id: string): Promise<ActionResult<null>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return {
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in again." },
    };
  }

  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid announcement.",
      },
    };
  }

  try {
    const [deleted] = await db
      .delete(announcements)
      .where(and(eq(announcements.id, parsed.data), eq(announcements.authorUserId, faculty.userId)))
      .returning({ id: announcements.id });

    if (!deleted) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Announcement not found." },
      };
    }

    revalidatePath("/home");
    revalidatePath("/faculty", "layout");

    return { ok: true, data: null };
  } catch (error) {
    console.error("deleteAnnouncement failed:", error);
    return {
      ok: false,
      error: {
        code: "DELETE_FAILED",
        message: "Couldn't delete your announcement right now. Please try again.",
      },
    };
  }
}
