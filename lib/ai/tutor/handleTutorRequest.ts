import { createUIMessageStream, createUIMessageStreamResponse, type ModelMessage } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import type {
  TutorSource,
  TutorSuggestion,
  TutorUIMessage,
} from "@/components/tutor/types";
import type { StudentAiScope } from "@/lib/ai/access";
import { RETRIEVAL } from "@/lib/ai/config";
import { AiUnavailableError, getSafeAiErrorSummary, toAiError } from "@/lib/ai/errors";
import {
  buildTutorInstructions,
  buildTutorPrompt,
  NOT_COVERED_TEXT,
} from "@/lib/ai/prompts/tutor";
import type { RetrievedChunk } from "@/lib/ai/rag/retrieve";
import type { SessionStudent } from "@/lib/auth/session";
import {
  buildEmbeddingQuery,
  rankAndFilterChunks,
  toTutorPromptSources,
  toTutorSources,
} from "./retrieval";
import {
  formatConversationTitle,
  isNotCoveredPrefix,
  isNotCoveredText,
  stripInvalidCitations,
} from "./text";

const TUTOR_MAX_OUTPUT_TOKENS = 600;
const MID_STREAM_ERROR_TEXT = "The answer stopped. Try again.";

const tutorRequestSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation.").nullable(),
  subjectId: z.string().uuid("Invalid subject.").nullable(),
  message: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(1000, "Question must be 1,000 characters or fewer."),
});

export type StoredConversation = {
  id: string;
  title: string;
  subjectId: string | null;
};

export type StoredTutorMessage = {
  role: "user" | "assistant";
  content: string;
};

export type SaveTutorTurnInput = {
  conversationId: string;
  isExistingConversation: boolean;
  ownerId: string;
  subjectId: string | null;
  title: string;
  question: string;
  answerText: string;
  sources: TutorSource[];
  suggestion: TutorSuggestion | null;
  questionAt: Date;
};

export type TutorDeps = {
  getSessionStudent: () => Promise<SessionStudent | null>;
  getStudentAiScope: (student: SessionStudent) => Promise<StudentAiScope | null>;
  isAiConfigured: () => boolean;
  getConversation: (conversationId: string, ownerId: string) => Promise<StoredConversation | null>;
  getRecentMessages: (conversationId: string, limit: number) => Promise<StoredTutorMessage[]>;
  consumeQuota: (
    userId: string,
    kind: "tutor",
  ) => Promise<
    | { ok: true; used: number; limit: number }
    | { ok: false; reason: "student" | "global"; limit: number }
  >;
  refundQuota: (userId: string, kind: "tutor") => Promise<void>;
  syncNoteChunks: (ownerId: string) => Promise<void>;
  embedQuery: (question: string) => Promise<number[]>;
  searchMaterial: (input: {
    embedding: number[];
    divisionId: string;
    subjectIds: string[];
    unitId?: string;
    limit: number;
  }) => Promise<RetrievedChunk[]>;
  searchNotes: (input: {
    embedding: number[];
    ownerId: string;
    subjectId?: string;
    limit: number;
  }) => Promise<RetrievedChunk[]>;
  findTopicSuggestion: (input: {
    question: string;
    allowedSubjectIds: readonly string[];
    preferredSubjectId?: string | null;
  }) => Promise<TutorSuggestion | null>;
  streamAnswer: (input: {
    instructions: string;
    messages: ModelMessage[];
    maxOutputTokens: number;
    abortSignal?: AbortSignal;
  }) => Promise<AsyncIterable<string>>;
  saveTurn: (input: SaveTutorTurnInput) => Promise<void>;
  createId: () => string;
  now: () => Date;
};

function jsonError(status: number, code: string, message: string): Response {
  return NextResponse.json(
    { error: { code, message } },
    {
      status,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

function getLastUserQuestion(messages: readonly StoredTutorMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg?.role === "user") {
      return msg.content;
    }
  }
  return null;
}

function createNotCoveredResponse(input: {
  assistantMessageId: string;
  textId: string;
  conversationId: string;
  conversationTitle: string;
  suggestion: TutorSuggestion | null;
}): Response {
  const stream = createUIMessageStream<TutorUIMessage>({
    execute: ({ writer }) => {
      writer.write({ type: "start", messageId: input.assistantMessageId });
      writer.write({
        type: "data-conversation",
        data: { id: input.conversationId, title: input.conversationTitle },
        transient: true,
      });
      writer.write({ type: "text-start", id: input.textId });
      writer.write({ type: "text-delta", id: input.textId, delta: NOT_COVERED_TEXT });
      writer.write({ type: "text-end", id: input.textId });
      if (input.suggestion !== null) {
        writer.write({ type: "data-suggestion", data: input.suggestion });
      }
      writer.write({ type: "finish", finishReason: "stop" });
    },
  });

  return createUIMessageStreamResponse({
    stream,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * Orchestrates one POST /api/tutor request from auth and quota checks through
 * RAG retrieval, streaming, and atomic DB persistence.
 */
export async function handleTutorRequest(
  request: Request,
  deps: TutorDeps,
): Promise<Response> {
  const student = await deps.getSessionStudent();
  if (!student) {
    return jsonError(401, "UNAUTHORIZED", "Please sign in to use the AI tutor.");
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, "INVALID_INPUT", "Invalid request body.");
  }

  const parsed = tutorRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      "INVALID_INPUT",
      parsed.error.issues[0]?.message ?? "Please check your question and try again.",
    );
  }

  const body = parsed.data;
  const scope = await deps.getStudentAiScope(student);
  if (!scope) {
    return jsonError(401, "UNAUTHORIZED", "Please sign in to use the AI tutor.");
  }

  if (body.subjectId !== null && !scope.subjectIds.includes(body.subjectId)) {
    return jsonError(404, "NOT_FOUND", "Subject not found.");
  }

  if (!deps.isAiConfigured()) {
    return jsonError(503, "AI_NOT_CONFIGURED", "AI isn't set up yet.");
  }

  const isExistingConversation = body.conversationId !== null;
  let conversationId: string;
  let conversationTitle: string;
  let effectiveSubjectId: string | null;

  if (body.conversationId !== null) {
    const existing = await deps.getConversation(body.conversationId, student.userId);
    if (!existing) {
      return jsonError(404, "NOT_FOUND", "Conversation not found.");
    }
    conversationId = existing.id;
    conversationTitle = existing.title;
    // Existing conversation's stored subject always takes precedence over request body.
    effectiveSubjectId = existing.subjectId;
  } else {
    conversationId = deps.createId();
    conversationTitle = formatConversationTitle(body.message);
    effectiveSubjectId = body.subjectId;
  }

  const quota = await deps.consumeQuota(student.userId, "tutor");
  if (!quota.ok) {
    if (quota.reason === "student") {
      return jsonError(
        429,
        "LIMIT_STUDENT",
        `Daily limit reached (${quota.limit} questions per day). Try again tomorrow.`,
      );
    }
    return jsonError(
      429,
      "LIMIT_GLOBAL",
      `Department daily limit reached (${quota.limit} tutor questions today). Try again tomorrow.`,
    );
  }

  let settled = false;
  let refunded = false;

  const markSettled = () => {
    settled = true;
  };

  const refundOnce = async () => {
    if (settled || refunded) {
      return;
    }
    refunded = true;
    try {
      await deps.refundQuota(student.userId, "tutor");
    } catch (error) {
      console.warn("Tutor refundQuota failed:", getSafeAiErrorSummary(error));
    }
  };

  let sources: TutorSource[] = [];
  let recentMessages: StoredTutorMessage[] = [];

  try {
    if (isExistingConversation) {
      recentMessages = await deps.getRecentMessages(conversationId, 4);
    }

    const previousUserQuestion = getLastUserQuestion(recentMessages);

    try {
      await deps.syncNoteChunks(student.userId);
    } catch (error) {
      console.warn("Tutor syncNoteChunks failed:", getSafeAiErrorSummary(error));
    }

    const embeddingQueryText = buildEmbeddingQuery(body.message, previousUserQuestion);
    const queryEmbedding = await deps.embedQuery(embeddingQueryText);

    const materialSubjectIds =
      effectiveSubjectId !== null
        ? scope.subjectIds.includes(effectiveSubjectId)
          ? [effectiveSubjectId]
          : []
        : scope.subjectIds;

    const retrievalLimit = RETRIEVAL.maxSources * 2;
    const [materialChunks, noteChunks] = await Promise.all([
      deps.searchMaterial({
        embedding: queryEmbedding,
        divisionId: scope.divisionId,
        subjectIds: materialSubjectIds,
        limit: retrievalLimit,
      }),
      deps.searchNotes({
        embedding: queryEmbedding,
        ownerId: student.userId,
        subjectId: effectiveSubjectId ?? undefined,
        limit: retrievalLimit,
      }),
    ]);

    const rankedChunks = rankAndFilterChunks([...materialChunks, ...noteChunks]);
    sources = toTutorSources(rankedChunks);

    if (sources.length === 0) {
      const suggestion = await deps.findTopicSuggestion({
        question: body.message,
        allowedSubjectIds: scope.subjectIds,
        preferredSubjectId: effectiveSubjectId,
      });

      if (request.signal.aborted) {
        markSettled();
        return new Response(null, { status: 499 });
      }

      await deps.saveTurn({
        conversationId,
        isExistingConversation,
        ownerId: student.userId,
        subjectId: effectiveSubjectId,
        title: conversationTitle,
        question: body.message,
        answerText: NOT_COVERED_TEXT,
        sources: [],
        suggestion,
        questionAt: deps.now(),
      });
      markSettled();

      return createNotCoveredResponse({
        assistantMessageId: deps.createId(),
        textId: deps.createId(),
        conversationId,
        conversationTitle,
        suggestion,
      });
    }
  } catch (error) {
    if (request.signal.aborted) {
      markSettled();
      return new Response(null, { status: 499 });
    }
    await refundOnce();
    if (error instanceof AiUnavailableError) {
      const code = error.reason === "not_configured" ? "AI_NOT_CONFIGURED" : "AI_BUSY";
      return jsonError(503, code, error.message);
    }
    console.warn("Tutor preparation failed:", getSafeAiErrorSummary(error));
    return jsonError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
  }

  const streamAbort = new AbortController();
  const onRequestAbort = () => {
    streamAbort.abort(request.signal.reason);
  };
  if (request.signal.aborted) {
    streamAbort.abort(request.signal.reason);
  } else {
    request.signal.addEventListener("abort", onRequestAbort, { once: true });
  }

  const modelMessages: ModelMessage[] = [
    ...recentMessages.map((msg) =>
      msg.role === "user"
        ? { role: "user" as const, content: msg.content }
        : { role: "assistant" as const, content: msg.content },
    ),
    {
      role: "user" as const,
      content: buildTutorPrompt({
        question: body.message,
        sources: toTutorPromptSources(sources),
      }),
    },
  ];

  let textStream: AsyncIterable<string>;
  try {
    textStream = await deps.streamAnswer({
      instructions: buildTutorInstructions(),
      messages: modelMessages,
      maxOutputTokens: TUTOR_MAX_OUTPUT_TOKENS,
      abortSignal: streamAbort.signal,
    });
  } catch (error) {
    request.signal.removeEventListener("abort", onRequestAbort);
    if (streamAbort.signal.aborted) {
      markSettled();
      return new Response(null, { status: 499 });
    }
    await refundOnce();
    const aiError = toAiError(error);
    const code = aiError.reason === "not_configured" ? "AI_NOT_CONFIGURED" : "AI_BUSY";
    return jsonError(503, code, aiError.message);
  }

  const assistantMessageId = deps.createId();
  const textId = deps.createId();

  let accumulatedText = "";
  let sentSources = false;
  let textStarted = false;
  let didError = false;
  let savePromise: Promise<void> | null = null;

  const saveTurnOnce = (
    answerText: string,
    storedSources: TutorSource[],
    storedSuggestion: TutorSuggestion | null,
  ): Promise<void> => {
    if (!savePromise) {
      savePromise = deps.saveTurn({
        conversationId,
        isExistingConversation,
        ownerId: student.userId,
        subjectId: effectiveSubjectId,
        title: conversationTitle,
        question: body.message,
        answerText,
        sources: storedSources,
        suggestion: storedSuggestion,
        questionAt: deps.now(),
      });
    }
    return savePromise;
  };

  const uiStream = createUIMessageStream<TutorUIMessage>({
    onError: () => MID_STREAM_ERROR_TEXT,
    execute: async ({ writer }) => {
      writer.write({ type: "start", messageId: assistantMessageId });
      writer.write({
        type: "data-conversation",
        data: { id: conversationId, title: conversationTitle },
        transient: true,
      });

      try {
        for await (const chunk of textStream) {
          // After "Stop" the model may still deliver a last piece: the student never saw it, so do not keep it.
          if (streamAbort.signal.aborted) break;
          accumulatedText += chunk;

          if (!sentSources && !textStarted) {
            if (isNotCoveredPrefix(accumulatedText)) {
              continue;
            }
            sentSources = true;
            writer.write({ type: "data-sources", data: sources });
            textStarted = true;
            writer.write({ type: "text-start", id: textId });
            writer.write({ type: "text-delta", id: textId, delta: accumulatedText });
            continue;
          }

          writer.write({ type: "text-delta", id: textId, delta: chunk });
        }

        if (streamAbort.signal.aborted) {
          markSettled();
          if (textStarted) {
            writer.write({ type: "text-end", id: textId });
          }
          if (accumulatedText.trim().length > 0) {
            const validNumbers = sentSources
              ? new Set(sources.map((source) => source.n))
              : new Set<number>();
            const cleanedPartial = stripInvalidCitations(accumulatedText, validNumbers);
            if (cleanedPartial.length > 0) {
              await saveTurnOnce(cleanedPartial, sentSources ? sources : [], null);
            }
          }
          writer.setOutcome({ status: "aborted" });
          writer.write({ type: "abort" });
          return;
        }

        if (accumulatedText.trim().length === 0) {
          throw new AiUnavailableError("failed");
        }

        if (!sentSources && isNotCoveredText(accumulatedText)) {
          let suggestion: TutorSuggestion | null = null;
          try {
            suggestion = await deps.findTopicSuggestion({
              question: body.message,
              allowedSubjectIds: scope.subjectIds,
              preferredSubjectId: effectiveSubjectId,
            });
          } catch (suggestionError) {
            console.warn(
              "Tutor topic suggestion failed:",
              getSafeAiErrorSummary(suggestionError),
            );
          }

          await saveTurnOnce(NOT_COVERED_TEXT, [], suggestion);
          markSettled();

          writer.write({ type: "text-start", id: textId });
          writer.write({ type: "text-delta", id: textId, delta: NOT_COVERED_TEXT });
          writer.write({ type: "text-end", id: textId });
          if (suggestion !== null) {
            writer.write({ type: "data-suggestion", data: suggestion });
          }
          writer.write({ type: "finish", finishReason: "stop" });
          return;
        }

        if (!sentSources) {
          sentSources = true;
          writer.write({ type: "data-sources", data: sources });
          textStarted = true;
          writer.write({ type: "text-start", id: textId });
          writer.write({ type: "text-delta", id: textId, delta: accumulatedText });
        }

        const validNumbers = new Set(sources.map((source) => source.n));
        const cleanedAnswer = stripInvalidCitations(accumulatedText, validNumbers);

        await saveTurnOnce(cleanedAnswer, sources, null);
        markSettled();

        writer.write({ type: "text-end", id: textId });
        writer.write({ type: "finish", finishReason: "stop" });
      } catch (error) {
        if (streamAbort.signal.aborted) {
          markSettled();
          if (textStarted) {
            writer.write({ type: "text-end", id: textId });
          }
          if (accumulatedText.trim().length > 0) {
            const validNumbers = sentSources
              ? new Set(sources.map((source) => source.n))
              : new Set<number>();
            const cleanedPartial = stripInvalidCitations(accumulatedText, validNumbers);
            if (cleanedPartial.length > 0) {
              await saveTurnOnce(cleanedPartial, sentSources ? sources : [], null).catch((err) => {
                console.warn("Tutor partial save failed:", getSafeAiErrorSummary(err));
              });
            }
          }
          writer.setOutcome({ status: "aborted" });
          writer.write({ type: "abort" });
          return;
        }

        didError = true;
        await refundOnce();
        if (textStarted) {
          writer.write({ type: "text-end", id: textId });
        }
        throw error;
      } finally {
        request.signal.removeEventListener("abort", onRequestAbort);
      }
    },
    onEnd: async ({ isCancelled }) => {
      if (isCancelled && !didError) {
        streamAbort.abort();
        markSettled();
        if (accumulatedText.trim().length > 0) {
          const validNumbers = sentSources
            ? new Set(sources.map((source) => source.n))
            : new Set<number>();
          const cleanedPartial = stripInvalidCitations(accumulatedText, validNumbers);
          if (cleanedPartial.length > 0) {
            await saveTurnOnce(cleanedPartial, sentSources ? sources : [], null).catch((err) => {
              console.warn("Tutor cancel save failed:", getSafeAiErrorSummary(err));
            });
          }
        }
      }
    },
  });

  return createUIMessageStreamResponse({
    stream: uiStream,
    headers: { "Cache-Control": "private, no-store" },
  });
}
