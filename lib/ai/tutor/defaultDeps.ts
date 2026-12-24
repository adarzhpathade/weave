import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getStudentAiScope } from "@/lib/ai/access";
import { isAiConfigured } from "@/lib/ai/config";
import { streamAnswer } from "@/lib/ai/generate";
import { consumeQuota, refundQuota } from "@/lib/ai/quota";
import { embedQuery } from "@/lib/ai/rag/embed";
import { syncNoteChunks } from "@/lib/ai/rag/notes";
import { searchMaterial, searchNotes } from "@/lib/ai/rag/retrieve";
import { getSessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { aiConversations, aiMessages } from "@/lib/db/schema";
import type { TutorDeps } from "./handleTutorRequest";
import { findTopicSuggestion } from "./suggest";

export function getDefaultTutorDeps(): TutorDeps {
  return {
    getSessionStudent,
    getStudentAiScope,
    isAiConfigured,
    getConversation: async (conversationId, ownerId) => {
      const [row] = await db
        .select({
          id: aiConversations.id,
          title: aiConversations.title,
          subjectId: aiConversations.subjectId,
        })
        .from(aiConversations)
        .where(
          and(
            eq(aiConversations.id, conversationId),
            eq(aiConversations.ownerId, ownerId),
          ),
        )
        .limit(1);
      return row ?? null;
    },
    getRecentMessages: async (conversationId, limit) => {
      const rows = await db
        .select({
          role: aiMessages.role,
          content: aiMessages.content,
        })
        .from(aiMessages)
        .where(eq(aiMessages.conversationId, conversationId))
        .orderBy(desc(aiMessages.createdAt), desc(aiMessages.id))
        .limit(limit);
      return rows.reverse();
    },
    consumeQuota,
    refundQuota,
    syncNoteChunks,
    embedQuery: (question) => embedQuery(question),
    searchMaterial,
    searchNotes,
    findTopicSuggestion,
    streamAnswer,
    saveTurn: async (input) => {
      const questionAt = input.questionAt;
      const answerAt = new Date(questionAt.getTime() + 1);

      const conversationQuery = input.isExistingConversation
        ? db
            .update(aiConversations)
            .set({ updatedAt: answerAt })
            .where(
              and(
                eq(aiConversations.id, input.conversationId),
                eq(aiConversations.ownerId, input.ownerId),
              ),
            )
        : db.insert(aiConversations).values({
            id: input.conversationId,
            ownerId: input.ownerId,
            subjectId: input.subjectId,
            title: input.title,
            createdAt: questionAt,
            updatedAt: answerAt,
          });

      const messagesQuery = db.insert(aiMessages).values([
        {
          conversationId: input.conversationId,
          role: "user",
          content: input.question,
          sources: [],
          suggestion: null,
          createdAt: questionAt,
          updatedAt: questionAt,
        },
        {
          conversationId: input.conversationId,
          role: "assistant",
          content: input.answerText,
          sources: input.sources,
          suggestion: input.suggestion,
          createdAt: answerAt,
          updatedAt: answerAt,
        },
      ]);

      await db.batch([conversationQuery, messagesQuery]);
    },
    createId: () => randomUUID(),
    now: () => new Date(),
  };
}
