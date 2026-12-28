"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions/types";
import { getSafeAiErrorSummary } from "@/lib/ai/errors";
import { getSessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { aiConversations } from "@/lib/db/schema";

const deleteConversationSchema = z.object({
  id: z.string().uuid("Invalid conversation."),
});

/**
 * Deletes one AI tutor conversation owned by the signed-in student.
 */
export async function deleteConversation(input: { id: string }): Promise<ActionResult<null>> {
  const student = await getSessionStudent();
  if (!student) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Please sign in to delete this conversation.",
      },
    };
  }

  const parsed = deleteConversationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid conversation.",
      },
    };
  }

  try {
    const [deleted] = await db
      .delete(aiConversations)
      .where(
        and(
          eq(aiConversations.id, parsed.data.id),
          eq(aiConversations.ownerId, student.userId),
        ),
      )
      .returning({ id: aiConversations.id });

    if (!deleted) {
      return {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: "Conversation not found.",
        },
      };
    }

    // No revalidatePath: it would reload the open page, which may show this deleted chat or a running answer.
    return { ok: true, data: null };
  } catch (error) {
    console.warn("tutor.deleteConversation failed:", getSafeAiErrorSummary(error));
    return {
      ok: false,
      error: {
        code: "DELETE_FAILED",
        message: "Couldn't delete this conversation right now. Please try again.",
      },
    };
  }
}
