import { APICallError, parseJsonEventStream, simulateReadableStream, uiMessageChunkSchema } from "ai";
import { MockEmbeddingModelV4, MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMBEDDING_DIMENSIONS, RETRIEVAL } from "@/lib/ai/config";
import { streamAnswer } from "@/lib/ai/generate";
import { NOT_COVERED_TEXT } from "@/lib/ai/prompts/tutor";
import { embedQuery } from "@/lib/ai/rag/embed";
import type { RetrievedChunk } from "@/lib/ai/rag/retrieve";
import type { SessionStudent } from "@/lib/auth/session";
import {
  handleTutorRequest,
  type SaveTutorTurnInput,
  type TutorDeps,
} from "./handleTutorRequest";
import { buildEmbeddingQuery, rankAndFilterChunks, toTutorSources } from "./retrieval";
import { formatConversationTitle, stripInvalidCitations } from "./text";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/env", () => ({
  env: {
    GROQ_API_KEY: undefined,
    GOOGLE_GENERATIVE_AI_API_KEY: undefined,
  },
}));

const USAGE = {
  inputTokens: {
    total: 12,
    noCache: 12,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: {
    total: 24,
    text: 24,
    reasoning: undefined,
  },
};

const STUDENT: SessionStudent = {
  studentId: "11111111-1111-4111-8111-111111111111",
  userId: "22222222-2222-4222-8222-222222222222",
  email: "aarav@college.edu",
  firstName: "Aarav",
  fullName: "Aarav Sharma",
  divisionCode: "CSIT-1",
  programCode: "CSIT",
  semester: 5,
  onboardedAt: new Date("2026-08-01T00:00:00Z"),
};

const SUBJECT_OS = "33333333-3333-4333-8333-333333333333";
const SUBJECT_CN = "44444444-4444-4444-8444-444444444444";
const DIVISION_ID = "55555555-5555-4555-8555-555555555555";
const CONVERSATION_ID = "66666666-6666-4666-8666-666666666666";
const NEW_CONVERSATION_ID = "77777777-7777-4777-8777-777777777777";

function makeVector(fill = 0.25): number[] {
  return Array.from({ length: EMBEDDING_DIMENSIONS }, () => fill);
}

function makeApiError(statusCode: number, message = "Upstream error"): APICallError {
  return new APICallError({
    message,
    url: "https://provider.example.test/v1/chat",
    requestBodyValues: {},
    statusCode,
    isRetryable: statusCode === 429 || statusCode >= 500,
  });
}

function makeRequest(
  body: unknown,
  signal?: AbortSignal,
): Request {
  return new Request("http://localhost:3000/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

async function readAllUiChunks(response: Response) {
  expect(response.body).not.toBeNull();
  const parsedStream = parseJsonEventStream({
    stream: response.body!,
    schema: uiMessageChunkSchema,
  });
  const reader = parsedStream.getReader();
  const chunks: unknown[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (!value.success) {
      throw value.error;
    }
    chunks.push(value.value);
  }
  return chunks as Array<{ type: string; [key: string]: unknown }>;
}

function createBaseDeps(overrides?: Partial<TutorDeps>): {
  deps: TutorDeps;
  savedTurns: SaveTutorTurnInput[];
  getRefundCalls: () => number;
} {
  const savedTurns: SaveTutorTurnInput[] = [];
  let refundCalls = 0;
  let idCounter = 0;

  const embeddingModel = new MockEmbeddingModelV4({
    doEmbed: async () => ({
      embeddings: [makeVector(0.2)],
      warnings: [],
    }),
  });

  const languageModel = new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "stream-start", warnings: [] },
          { type: "text-start", id: "t1" },
          { type: "text-delta", id: "t1", delta: "Paging splits memory into fixed frames [1]." },
          { type: "text-end", id: "t1" },
          { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
        ],
      }),
    }),
  });

  const deps: TutorDeps = {
    getSessionStudent: async () => STUDENT,
    getStudentAiScope: async () => ({
      studentId: STUDENT.studentId,
      userId: STUDENT.userId,
      divisionId: DIVISION_ID,
      subjectIds: [SUBJECT_OS, SUBJECT_CN],
    }),
    isAiConfigured: () => true,
    getConversation: async () => null,
    getRecentMessages: async () => [],
    consumeQuota: async () => ({ ok: true, used: 1, limit: 20 }),
    refundQuota: async () => {
      refundCalls++;
    },
    syncNoteChunks: async () => {},
    embedQuery: (q) => embedQuery(q, embeddingModel),
    searchMaterial: async () => [],
    searchNotes: async () => [],
    findTopicSuggestion: async () => null,
    streamAnswer: (input) => streamAnswer({ ...input, models: [{ model: languageModel }] }),
    saveTurn: async (input) => {
      savedTurns.push(input);
    },
    createId: () => {
      idCounter++;
      return idCounter === 1
        ? NEW_CONVERSATION_ID
        : `88888888-8888-4888-8888-${String(idCounter).padStart(12, "0")}`;
    },
    now: () => new Date("2026-12-24T10:00:00.000Z"),
    ...overrides,
  };

  return {
    deps,
    savedTurns,
    getRefundCalls: () => refundCalls,
  };
}

describe("lib/ai/tutor", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  describe("rankAndFilterChunks and toTutorSources", () => {
    it("merges by descending similarity, enforces threshold and maxSources, and drops near-duplicates", () => {
      const chunks: RetrievedChunk[] = [
        {
          kind: "material",
          id: "res-1",
          title: "OS Unit 3",
          page: 4,
          content: "Paging divides virtual memory into fixed-size pages and physical memory into frames.",
          similarity: 0.91,
        },
        {
          kind: "note",
          id: "note-1",
          title: "My OS Note",
          page: null,
          // Near-identical copy of res-1
          content: "Paging divides virtual memory into fixed-size pages and physical memory into frames!",
          similarity: 0.89,
        },
        {
          kind: "note",
          id: "note-2",
          title: "TLB Note",
          page: null,
          content: "A translation lookaside buffer caches recent page table translations for fast lookup.",
          similarity: 0.85,
        },
        {
          kind: "material",
          id: "res-2",
          title: "OS Unit 3",
          page: 5,
          content: "Page faults occur when a referenced page is not currently present in main memory.",
          similarity: 0.78,
        },
        {
          kind: "material",
          id: "res-3",
          title: "OS Unit 3",
          page: 6,
          content: "Thrashing happens when the system spends more time paging than executing instructions.",
          similarity: 0.72,
        },
        {
          kind: "material",
          id: "res-4",
          title: "OS Unit 3",
          page: 7,
          content: "Working set model tracks the pages a process actively uses in a time window.",
          similarity: 0.66,
        },
        {
          kind: "material",
          id: "res-5",
          title: "OS Unit 3",
          page: 8,
          content: "Belady anomaly happens in FIFO replacement when more frames increase page faults.",
          similarity: RETRIEVAL.minSimilarity,
        },
        {
          kind: "material",
          id: "res-low",
          title: "Unrelated",
          page: 1,
          content: "TCP three-way handshake uses SYN, SYN-ACK, and ACK segments.",
          similarity: RETRIEVAL.minSimilarity - 0.001,
        },
      ];

      const ranked = rankAndFilterChunks(chunks);

      expect(ranked).toHaveLength(RETRIEVAL.maxSources);
      expect(ranked.map((c) => c.id)).toEqual(["res-1", "note-2", "res-2", "res-3", "res-4"]);
      expect(ranked.some((c) => c.id === "note-1")).toBe(false);
      expect(ranked.some((c) => c.id === "res-low")).toBe(false);

      const sources = toTutorSources(ranked);
      expect(sources[0]).toEqual({
        n: 1,
        kind: "material",
        id: "res-1",
        title: "OS Unit 3",
        page: 4,
        excerpt:
          "Paging divides virtual memory into fixed-size pages and physical memory into frames.",
        href: "/api/files/materials/res-1#page=4",
      });
      expect(sources[1]).toEqual({
        n: 2,
        kind: "note",
        id: "note-2",
        title: "TLB Note",
        page: null,
        excerpt:
          "A translation lookaside buffer caches recent page table translations for fast lookup.",
        href: "/notes/note-2",
      });
    });
  });

  describe("buildEmbeddingQuery", () => {
    it("combines short follow-ups (< 60 chars) with the previous student question", () => {
      expect(buildEmbeddingQuery("explain more", "What is demand paging?")).toBe(
        "What is demand paging?\nexplain more",
      );
      expect(buildEmbeddingQuery("explain more", null)).toBe("explain more");

      const longQuestion =
        "Can you walk through how a two-level page table reduces memory overhead in 32-bit systems?";
      expect(longQuestion.length).toBeGreaterThanOrEqual(60);
      expect(buildEmbeddingQuery(longQuestion, "What is demand paging?")).toBe(longQuestion);
    });

    it("embeds previous student question + follow-up during handleTutorRequest", async () => {
      const embeddingModel = new MockEmbeddingModelV4({
        doEmbed: async () => ({
          embeddings: [makeVector(0.3)],
          warnings: [],
        }),
      });
      const { deps } = createBaseDeps({
        getConversation: async () => ({
          id: CONVERSATION_ID,
          title: "What is demand paging?",
          subjectId: SUBJECT_OS,
        }),
        getRecentMessages: async () => [
          { role: "user", content: "What is demand paging?" },
          { role: "assistant", content: "Demand paging loads pages only when needed [1]." },
        ],
        embedQuery: (q) => embedQuery(q, embeddingModel),
      });

      await handleTutorRequest(
        makeRequest({
          conversationId: CONVERSATION_ID,
          subjectId: null,
          message: "explain more",
        }),
        deps,
      );

      expect(embeddingModel.doEmbedCalls).toHaveLength(1);
      expect(embeddingModel.doEmbedCalls[0]!.values).toEqual([
        "task: question answering | query: What is demand paging?\nexplain more",
      ]);
    });
  });

  describe("formatConversationTitle", () => {
    it("cuts long titles at a word boundary within 60 characters", () => {
      expect(formatConversationTitle("  What is   paging?  ")).toBe("What is paging?");

      const longQuestion =
        "What is virtual memory and how does demand paging work in modern operating systems?";
      const title = formatConversationTitle(longQuestion);

      expect(title.length).toBeLessThanOrEqual(60);
      expect(title).toBe("What is virtual memory and how does demand paging work in");
      expect(formatConversationTitle("a".repeat(75))).toBe("a".repeat(60));
    });
  });

  describe("stripInvalidCitations", () => {
    it("removes citations that point to no source while preserving valid citations and code", () => {
      const valid = new Set([1, 2]);
      const input = [
        "Paging splits memory [1][4].",
        "See [0], [2], and [1, 5] for details.",
        "",
        "```c",
        "int frames[99];",
        "```",
        "",
        "Use `arr[8]` in code [7].",
      ].join("\n");

      const cleaned = stripInvalidCitations(input, valid);

      expect(cleaned).toBe(
        [
          "Paging splits memory [1].",
          "See, [2], and [1] for details.",
          "",
          "```c",
          "int frames[99];",
          "```",
          "",
          "Use `arr[8]` in code.",
        ].join("\n"),
      );
    });
  });

  describe("handleTutorRequest", () => {
    it("rejects unauthenticated, invalid input, out-of-scope subject, unconfigured AI, missing conversation, and quota limits", async () => {
      const unauth = createBaseDeps({ getSessionStudent: async () => null });
      const res401 = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "Hi" }),
        unauth.deps,
      );
      expect(res401.status).toBe(401);
      expect(await res401.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });

      const badInput = createBaseDeps();
      const res400 = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "   " }),
        badInput.deps,
      );
      expect(res400.status).toBe(400);
      expect(await res400.json()).toMatchObject({ error: { code: "INVALID_INPUT" } });

      const outOfScope = createBaseDeps();
      const res404Subject = await handleTutorRequest(
        makeRequest({
          conversationId: null,
          subjectId: "99999999-9999-4999-8999-999999999999",
          message: "Explain",
        }),
        outOfScope.deps,
      );
      expect(res404Subject.status).toBe(404);
      expect(await res404Subject.json()).toMatchObject({ error: { code: "NOT_FOUND" } });

      const unconfigured = createBaseDeps({ isAiConfigured: () => false });
      const res503 = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "Explain" }),
        unconfigured.deps,
      );
      expect(res503.status).toBe(503);
      expect(await res503.json()).toMatchObject({ error: { code: "AI_NOT_CONFIGURED" } });

      const missingConv = createBaseDeps({ getConversation: async () => null });
      const res404Conv = await handleTutorRequest(
        makeRequest({ conversationId: CONVERSATION_ID, subjectId: null, message: "Explain" }),
        missingConv.deps,
      );
      expect(res404Conv.status).toBe(404);
      expect(await res404Conv.json()).toMatchObject({ error: { code: "NOT_FOUND" } });

      const studentLimit = createBaseDeps({
        consumeQuota: async () => ({ ok: false, reason: "student", limit: 20 }),
      });
      const res429Student = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "Explain" }),
        studentLimit.deps,
      );
      expect(res429Student.status).toBe(429);
      const body429 = (await res429Student.json()) as { error: { code: string; message: string } };
      expect(body429.error.code).toBe("LIMIT_STUDENT");
      expect(body429.error.message).toContain("20");
    });

    it("uses stored conversation subject instead of request body subjectId", async () => {
      const searchedMaterialSubjects: string[][] = [];
      const searchedNoteSubjects: (string | undefined)[] = [];

      const { deps } = createBaseDeps({
        getConversation: async () => ({
          id: CONVERSATION_ID,
          title: "OS chat",
          subjectId: SUBJECT_OS,
        }),
        searchMaterial: async (input) => {
          searchedMaterialSubjects.push(input.subjectIds);
          return [];
        },
        searchNotes: async (input) => {
          searchedNoteSubjects.push(input.subjectId);
          return [];
        },
      });

      const response = await handleTutorRequest(
        makeRequest({
          conversationId: CONVERSATION_ID,
          subjectId: SUBJECT_CN,
          message: "What is paging?",
        }),
        deps,
      );

      expect(response.status).toBe(200);
      expect(searchedMaterialSubjects).toEqual([[SUBJECT_OS]]);
      expect(searchedNoteSubjects).toEqual([SUBJECT_OS]);
    });

    it("answers NOT_COVERED_TEXT without calling the language model and does not refund quota", async () => {
      const languageModel = new MockLanguageModelV4();
      const suggestion = {
        topicId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        topicTitle: "Demand Paging",
        unitTitle: "Memory Management",
        subjectShortName: "OS",
      };

      const { deps, savedTurns, getRefundCalls } = createBaseDeps({
        searchMaterial: async () => [
          {
            kind: "material",
            id: "res-below",
            title: "OS Notes",
            page: 1,
            content: "Below threshold",
            similarity: 0.4,
          },
        ],
        findTopicSuggestion: async () => suggestion,
        streamAnswer: (input) => streamAnswer({ ...input, models: [{ model: languageModel }] }),
      });

      const response = await handleTutorRequest(
        makeRequest({
          conversationId: null,
          subjectId: SUBJECT_OS,
          message: "What is demand paging?",
        }),
        deps,
      );

      expect(response.status).toBe(200);
      expect(languageModel.doStreamCalls).toHaveLength(0);
      expect(getRefundCalls()).toBe(0);

      const chunks = await readAllUiChunks(response);
      expect(chunks.some((c) => c.type === "data-sources")).toBe(false);
      expect(chunks.find((c) => c.type === "data-conversation")).toMatchObject({
        type: "data-conversation",
        transient: true,
        data: { id: NEW_CONVERSATION_ID, title: "What is demand paging?" },
      });
      expect(chunks.find((c) => c.type === "text-delta")).toMatchObject({
        delta: NOT_COVERED_TEXT,
      });
      expect(chunks.find((c) => c.type === "data-suggestion")).toMatchObject({
        data: suggestion,
      });

      expect(savedTurns).toHaveLength(1);
      expect(savedTurns[0]).toMatchObject({
        conversationId: NEW_CONVERSATION_ID,
        answerText: NOT_COVERED_TEXT,
        sources: [],
        suggestion,
      });
    });

    it("suppresses sources when the model itself responds with NOT_COVERED_TEXT", async () => {
      const languageModel = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Not covered " },
              { type: "text-delta", id: "t1", delta: "in your material." },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });

      const { deps, savedTurns, getRefundCalls } = createBaseDeps({
        searchMaterial: async () => [
          {
            kind: "material",
            id: "res-1",
            title: "OS Unit 3",
            page: 2,
            content: "Process states include ready, running, and waiting.",
            similarity: 0.72,
          },
        ],
        streamAnswer: (input) => streamAnswer({ ...input, models: [{ model: languageModel }] }),
      });

      const response = await handleTutorRequest(
        makeRequest({
          conversationId: null,
          subjectId: SUBJECT_OS,
          message: "What is quantum teleportation?",
        }),
        deps,
      );

      const chunks = await readAllUiChunks(response);
      expect(chunks.some((c) => c.type === "data-sources")).toBe(false);
      expect(chunks.find((c) => c.type === "text-delta")).toMatchObject({
        delta: NOT_COVERED_TEXT,
      });
      expect(savedTurns).toHaveLength(1);
      expect(savedTurns[0]!.sources).toEqual([]);
      expect(getRefundCalls()).toBe(0);
    });

    it("streams transient conversation, sources, text, and saves cleaned citations without refunding", async () => {
      const languageModel = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Paging uses frames [1][9]." },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });

      const { deps, savedTurns, getRefundCalls } = createBaseDeps({
        searchMaterial: async () => [
          {
            kind: "material",
            id: "res-1",
            title: "OS Unit 3",
            page: 4,
            content: "Paging maps virtual pages to physical frames.",
            similarity: 0.88,
          },
        ],
        streamAnswer: (input) => streamAnswer({ ...input, models: [{ model: languageModel }] }),
      });

      const response = await handleTutorRequest(
        makeRequest({
          conversationId: null,
          subjectId: SUBJECT_OS,
          message: "How does paging work?",
        }),
        deps,
      );

      expect(response.status).toBe(200);
      const chunks = await readAllUiChunks(response);

      const convIdx = chunks.findIndex((c) => c.type === "data-conversation");
      const srcIdx = chunks.findIndex((c) => c.type === "data-sources");
      const textIdx = chunks.findIndex((c) => c.type === "text-delta");
      expect(convIdx).toBeGreaterThan(-1);
      expect(srcIdx).toBeGreaterThan(convIdx);
      expect(textIdx).toBeGreaterThan(srcIdx);

      expect(savedTurns).toHaveLength(1);
      expect(savedTurns[0]!.answerText).toBe("Paging uses frames [1].");
      expect(savedTurns[0]!.sources).toHaveLength(1);
      expect(savedTurns[0]!.sources[0]!.href).toBe("/api/files/materials/res-1#page=4");
      expect(getRefundCalls()).toBe(0);
    });

    it("refunds quota exactly once on embed failure and on AI failure before first text (503)", async () => {
      const failingEmbed = new MockEmbeddingModelV4({
        doEmbed: async () => {
          throw makeApiError(429, "Rate limit");
        },
      });
      const embedCase = createBaseDeps({
        embedQuery: (q) => embedQuery(q, failingEmbed),
      });

      const embedRes = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "What is paging?" }),
        embedCase.deps,
      );
      expect(embedRes.status).toBe(503);
      expect(await embedRes.json()).toMatchObject({ error: { code: "AI_BUSY" } });
      expect(embedCase.getRefundCalls()).toBe(1);
      expect(embedCase.savedTurns).toHaveLength(0);

      const failingPrimary = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "error", error: makeApiError(429, "Rate limit") },
            ],
          }),
        }),
      });
      const failingFallback = new MockLanguageModelV4({
        doStream: async () => {
          throw makeApiError(503, "Service unavailable");
        },
      });

      const preStreamCase = createBaseDeps({
        searchMaterial: async () => [
          {
            kind: "material",
            id: "res-1",
            title: "OS Unit 3",
            page: 1,
            content: "Paging divides memory.",
            similarity: 0.9,
          },
        ],
        streamAnswer: (input) =>
          streamAnswer({
            ...input,
            models: [{ model: failingPrimary }, { model: failingFallback }],
          }),
      });

      const preStreamRes = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "What is paging?" }),
        preStreamCase.deps,
      );
      expect(preStreamRes.status).toBe(503);
      expect(await preStreamRes.json()).toMatchObject({ error: { code: "AI_BUSY" } });
      expect(preStreamCase.getRefundCalls()).toBe(1);
      expect(preStreamCase.savedTurns).toHaveLength(0);
    });

    it("emits a friendly error mid-stream, saves nothing, and refunds quota exactly once", async () => {
      const midFailModel = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Paging starts with " },
              { type: "error", error: makeApiError(503, "Upstream dropped") },
            ],
          }),
        }),
      });

      const { deps, savedTurns, getRefundCalls } = createBaseDeps({
        searchMaterial: async () => [
          {
            kind: "material",
            id: "res-1",
            title: "OS Unit 3",
            page: 1,
            content: "Paging divides memory into frames.",
            similarity: 0.9,
          },
        ],
        streamAnswer: (input) => streamAnswer({ ...input, models: [{ model: midFailModel }] }),
      });

      const response = await handleTutorRequest(
        makeRequest({ conversationId: null, subjectId: null, message: "What is paging?" }),
        deps,
      );
      expect(response.status).toBe(200);

      const chunks = await readAllUiChunks(response);
      expect(chunks.find((c) => c.type === "error")).toEqual({
        type: "error",
        errorText: "The answer stopped. Try again.",
      });
      expect(savedTurns).toHaveLength(0);
      expect(getRefundCalls()).toBe(1);
    });

    it("saves partial text and does not refund when the student stops mid-stream", async () => {
      const controller = new AbortController();

      const { deps, savedTurns, getRefundCalls } = createBaseDeps({
        searchMaterial: async () => [
          {
            kind: "material",
            id: "res-1",
            title: "OS Unit 3",
            page: 2,
            content: "Paging maps virtual pages to physical frames.",
            similarity: 0.9,
          },
        ],
        streamAnswer: async () => ({
          async *[Symbol.asyncIterator]() {
            yield "Paging maps pages ";
            controller.abort();
            yield "more text";
          },
        }),
      });

      const response = await handleTutorRequest(
        makeRequest(
          { conversationId: null, subjectId: SUBJECT_OS, message: "Explain paging" },
          controller.signal,
        ),
        deps,
      );
      expect(response.status).toBe(200);

      await readAllUiChunks(response);
      expect(getRefundCalls()).toBe(0);
      expect(savedTurns).toHaveLength(1);
      expect(savedTurns[0]!.answerText).toBe("Paging maps pages");
      expect(savedTurns[0]!.sources).toHaveLength(1);
    });
  });
});
