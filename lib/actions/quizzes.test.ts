import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredQuizQuestion } from "@/components/quizzes/types";
import { AiUnavailableError } from "@/lib/ai/errors";
import { computeSourceHash } from "@/lib/ai/quiz/hash";
import type { SessionStudent } from "@/lib/auth/session";
import type { QuizOutput } from "@/lib/ai/schemas";

const {
  mockRevalidatePath,
  mockGetSessionStudent,
  mockIsAiConfigured,
  mockGetStudentAiScope,
  mockGetEligibleResourceIds,
  mockConsumeQuota,
  mockRefundQuota,
  mockGetUsage,
  mockEmbedQuery,
  mockSearchMaterial,
  mockGenerateStructured,
  mockGetVisibleSubjectIds,
  selectQueues,
  insertQueues,
  insertedRows,
  mockDb,
} = vi.hoisted(() => {
  const selectQueues = new Map<object, unknown[][]>();
  const insertQueues = new Map<object, unknown[][]>();
  const insertedRows: { table: object; values: unknown }[] = [];

  type Chain = {
    innerJoin: () => Chain;
    leftJoin: () => Chain;
    where: () => Chain;
    orderBy: () => Chain;
    groupBy: () => Chain;
    limit: () => Chain;
    then: Promise<unknown>["then"];
  };

  function makeSelectChain(rows: unknown[]): Chain {
    const promise = Promise.resolve(rows);
    const chain: Chain = {
      innerJoin: () => chain,
      leftJoin: () => chain,
      where: () => chain,
      orderBy: () => chain,
      groupBy: () => chain,
      limit: () => chain,
      then: promise.then.bind(promise),
    };
    return chain;
  }

  function shiftSelect(table: object): unknown[] {
    const queue = selectQueues.get(table);
    if (!queue || queue.length === 0) {
      throw new Error("Unexpected db.select() call: queue is empty for table.");
    }
    return queue.shift()!;
  }

  const mockDb = {
    select: () => ({
      from: (table: object) => makeSelectChain(shiftSelect(table)),
    }),
    selectDistinct: () => ({
      from: (table: object) => makeSelectChain(shiftSelect(table)),
    }),
    insert: (table: object) => ({
      values: (values: unknown) => {
        insertedRows.push({ table, values });
        return {
          returning: async () => {
            const queue = insertQueues.get(table);
            if (!queue || queue.length === 0) {
              return [{ id: "99999999-9999-4999-8999-999999999999" }];
            }
            return queue.shift()!;
          },
        };
      },
    }),
  };

  return {
    mockRevalidatePath: vi.fn(),
    mockGetSessionStudent: vi.fn(),
    mockIsAiConfigured: vi.fn(),
    mockGetStudentAiScope: vi.fn(),
    mockGetEligibleResourceIds: vi.fn(),
    mockConsumeQuota: vi.fn(),
    mockRefundQuota: vi.fn(),
    mockGetUsage: vi.fn(),
    mockEmbedQuery: vi.fn(),
    mockSearchMaterial: vi.fn(),
    mockGenerateStructured: vi.fn<
      (input: {
        task: string;
        schema: unknown;
        instructions: string;
        prompt: string;
        maxOutputTokens: number;
      }) => Promise<QuizOutput>
    >(),
    mockGetVisibleSubjectIds: vi.fn(),
    selectQueues,
    insertQueues,
    insertedRows,
    mockDb,
  };
});

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));
vi.mock("@/lib/auth/session", () => ({
  getSessionStudent: mockGetSessionStudent,
}));
vi.mock("@/lib/db", () => ({
  db: mockDb,
}));
vi.mock("@/lib/db/queries/visibleSubjects", () => ({
  getVisibleSubjectIds: mockGetVisibleSubjectIds,
}));
vi.mock("@/lib/ai/config", () => ({
  isAiConfigured: mockIsAiConfigured,
  QUIZ_VARIANTS_PER_SCOPE: 3,
  QUIZ_QUESTION_COUNT: 6,
  QUIZ_PASS_SCORE: 50,
  EMBEDDING_DIMENSIONS: 768,
}));
vi.mock("@/lib/ai/access", () => ({
  getStudentAiScope: mockGetStudentAiScope,
  getEligibleResourceIds: mockGetEligibleResourceIds,
}));
vi.mock("@/lib/ai/quota", () => ({
  consumeQuota: mockConsumeQuota,
  refundQuota: mockRefundQuota,
  getUsage: mockGetUsage,
}));
vi.mock("@/lib/ai/rag/embed", () => ({
  embedQuery: mockEmbedQuery,
}));
vi.mock("@/lib/ai/rag/retrieve", () => ({
  searchMaterial: mockSearchMaterial,
}));
vi.mock("@/lib/ai/generate", () => ({
  generateStructured: mockGenerateStructured,
}));

import { startQuiz, submitQuiz } from "./quizzes";
import { getQuizPlay, getQuizzesPage } from "@/lib/db/queries/quizzes";
import {
  programSubjects,
  quizAttempts,
  quizzes,
  resources,
  students,
  topics,
  units,
} from "@/lib/db/schema";

const IDS = {
  studentId: "10000000-0000-4000-8000-000000000001",
  userId: "10000000-0000-4000-8000-000000000002",
  divisionId: "10000000-0000-4000-8000-000000000003",
  programId: "10000000-0000-4000-8000-000000000004",
  subjectId: "20000000-0000-4000-8000-000000000001",
  subject2Id: "20000000-0000-4000-8000-000000000002",
  unitId: "30000000-0000-4000-8000-000000000001",
  unit2Id: "30000000-0000-4000-8000-000000000002",
  topic1Id: "40000000-0000-4000-8000-000000000001",
  topic2Id: "40000000-0000-4000-8000-000000000002",
  resource1Id: "50000000-0000-4000-8000-000000000001",
  resource2Id: "50000000-0000-4000-8000-000000000002",
  quiz1Id: "60000000-0000-4000-8000-000000000001",
  quiz2Id: "60000000-0000-4000-8000-000000000002",
  quiz3Id: "60000000-0000-4000-8000-000000000003",
  attempt1Id: "70000000-0000-4000-8000-000000000001",
};

const STUDENT: SessionStudent = {
  studentId: IDS.studentId,
  userId: IDS.userId,
  email: "aarav@college.edu",
  firstName: "Aarav",
  fullName: "Aarav Sharma",
  divisionCode: "CSIT-1",
  programCode: "CSIT",
  semester: 4,
  onboardedAt: new Date("2026-08-01T00:00:00Z"),
};

const AI_SCOPE = {
  studentId: IDS.studentId,
  userId: IDS.userId,
  divisionId: IDS.divisionId,
  subjectIds: [IDS.subjectId, IDS.subject2Id],
};

const SAMPLE_HASH = computeSourceHash([IDS.resource1Id, IDS.resource2Id]);

function enqueueSelect(table: object, ...results: unknown[][]) {
  const existing = selectQueues.get(table) ?? [];
  existing.push(...results);
  selectQueues.set(table, existing);
}

function enqueueInsert(table: object, ...results: unknown[][]) {
  const existing = insertQueues.get(table) ?? [];
  existing.push(...results);
  insertQueues.set(table, existing);
}

function makeStoredQuestions(prefix = "Q", count = 4): StoredQuizQuestion[] {
  return Array.from({ length: count }, (_, index) => ({
    question: `${prefix} ${index + 1}?`,
    options: ["Alpha", "Beta", "Gamma", "Delta"],
    correctIndex: index % 4,
    explanation: `Explanation for ${prefix} ${index + 1}.`,
    topicId: IDS.topic1Id,
  }));
}

function makeValidQuizOutput(prefix = "Generated"): QuizOutput {
  return {
    questions: Array.from({ length: 6 }, (_, index) => ({
      question: `${prefix} question ${index + 1}?`,
      options: ["Option A", "Option B", "Option C", "Option D"],
      correctIndex: index % 4,
      explanation: `Because option ${(index % 4) + 1} is right.`,
      topicKey: "t1",
    })),
  };
}

function setupScopeQueries(
  existingVariants: { id: string; questions: StoredQuizQuestion[]; createdAt: Date }[],
  attemptRows: { quizId: string; lastAttemptedAt: Date | string }[] = [],
) {
  enqueueSelect(units, [{ unitId: IDS.unitId, unitTitle: "Data-Link Layer", subjectName: "Computer Networks" }]);
  enqueueSelect(topics, [
    { id: IDS.topic1Id, title: "Framing" },
    { id: IDS.topic2Id, title: "Error Detection" },
  ]);
  enqueueSelect(quizzes, existingVariants);
  if (existingVariants.length > 0) {
    enqueueSelect(quizAttempts, attemptRows);
  }
}

describe("quizzes API and queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectQueues.clear();
    insertQueues.clear();
    insertedRows.length = 0;

    mockGetSessionStudent.mockResolvedValue(STUDENT);
    mockGetStudentAiScope.mockResolvedValue(AI_SCOPE);
    mockGetEligibleResourceIds.mockResolvedValue([IDS.resource1Id, IDS.resource2Id]);
    mockIsAiConfigured.mockReset().mockReturnValue(true);
    mockConsumeQuota.mockResolvedValue({ ok: true, used: 1, limit: 5 });
    mockRefundQuota.mockResolvedValue(undefined);
    mockGetUsage.mockResolvedValue({ used: 1, limit: 5 });
    mockEmbedQuery.mockResolvedValue(new Array<number>(768).fill(0.1));
    mockSearchMaterial.mockResolvedValue([
      {
        kind: "material",
        id: IDS.resource1Id,
        title: "Unit 2 Notes",
        page: 3,
        content: "Framing divides the stream of bits into frames.",
        similarity: 0.72,
      },
    ]);
    mockGenerateStructured.mockResolvedValue(makeValidQuizOutput());
  });

  describe("startQuiz validation & material guards", () => {
    it("returns UNAUTHORIZED without a student session", async () => {
      mockGetSessionStudent.mockResolvedValueOnce(null);
      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });
      expect(res).toEqual({
        ok: false,
        error: { code: "UNAUTHORIZED", message: expect.any(String) },
      });
    });

    it("returns INVALID_INPUT on malformed UUIDs", async () => {
      const res = await startQuiz({
        subjectId: "not-a-uuid",
        unitId: IDS.unitId,
        topicId: null,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
    });

    it("returns NOT_FOUND when subject is not visible or unit/topic is outside scope", async () => {
      mockGetStudentAiScope.mockResolvedValueOnce({
        ...AI_SCOPE,
        subjectIds: [IDS.subject2Id],
      });
      const hiddenSubject = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });
      expect(hiddenSubject).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Subject not found." },
      });

      // Unit not in subject
      enqueueSelect(units, []);
      const missingUnit = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });
      expect(missingUnit).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Unit not found." },
      });

      // Topic not in unit
      enqueueSelect(units, [{ unitId: IDS.unitId, unitTitle: "Data-Link Layer", subjectName: "CN" }]);
      enqueueSelect(topics, [{ id: IDS.topic1Id, title: "Framing" }]);
      const missingTopic = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: IDS.topic2Id,
      });
      expect(missingTopic).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Topic not found." },
      });
    });

    it("returns NO_MATERIAL with the exact message when no eligible resources exist", async () => {
      enqueueSelect(units, [{ unitId: IDS.unitId, unitTitle: "Data-Link Layer", subjectName: "CN" }]);
      enqueueSelect(topics, [{ id: IDS.topic1Id, title: "Framing" }]);
      mockGetEligibleResourceIds.mockResolvedValueOnce([]);

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });
      expect(res).toEqual({
        ok: false,
        error: {
          code: "NO_MATERIAL",
          message: "Your teacher hasn't shared material for this unit yet.",
        },
      });
      expect(mockConsumeQuota).not.toHaveBeenCalled();
    });
  });

  describe("reuse order and variants", () => {
    it("reuses the newest unattempted quiz without consuming quota or calling AI", async () => {
      mockIsAiConfigured.mockReturnValueOnce(false);
      // Ordered newest first (createdAt desc)
      setupScopeQueries(
        [
          { id: IDS.quiz2Id, questions: makeStoredQuestions("New"), createdAt: new Date("2026-12-24T10:00:00Z") },
          { id: IDS.quiz1Id, questions: makeStoredQuestions("Old"), createdAt: new Date("2026-12-20T10:00:00Z") },
        ],
        [],
      );

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res).toEqual({ ok: true, data: { quizId: IDS.quiz2Id } });
      expect(mockConsumeQuota).not.toHaveBeenCalled();
      expect(mockGenerateStructured).not.toHaveBeenCalled();
    });

    it("skips attempted newer quiz and returns older unattempted quiz", async () => {
      setupScopeQueries(
        [
          { id: IDS.quiz2Id, questions: makeStoredQuestions("New"), createdAt: new Date("2026-12-24T10:00:00Z") },
          { id: IDS.quiz1Id, questions: makeStoredQuestions("Old"), createdAt: new Date("2026-12-20T10:00:00Z") },
        ],
        [{ quizId: IDS.quiz2Id, lastAttemptedAt: new Date("2026-12-24T11:00:00Z") }],
      );

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res).toEqual({ ok: true, data: { quizId: IDS.quiz1Id } });
      expect(mockConsumeQuota).not.toHaveBeenCalled();
    });

    it("returns the variant attempted longest ago when all are attempted and another is false", async () => {
      setupScopeQueries(
        [
          { id: IDS.quiz2Id, questions: makeStoredQuestions("V2"), createdAt: new Date("2026-12-24T10:00:00Z") },
          { id: IDS.quiz1Id, questions: makeStoredQuestions("V1"), createdAt: new Date("2026-12-20T10:00:00Z") },
        ],
        [
          { quizId: IDS.quiz2Id, lastAttemptedAt: new Date("2026-12-22T09:00:00Z") },
          { quizId: IDS.quiz1Id, lastAttemptedAt: new Date("2026-12-24T09:00:00Z") },
        ],
      );

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
        another: false,
      });

      expect(res).toEqual({ ok: true, data: { quizId: IDS.quiz2Id } });
      expect(mockConsumeQuota).not.toHaveBeenCalled();
    });

    it("creates a new variant with avoidQuestions when another is true and variants < QUIZ_VARIANTS_PER_SCOPE", async () => {
      setupScopeQueries(
        [
          { id: IDS.quiz1Id, questions: makeStoredQuestions("Existing"), createdAt: new Date("2026-12-20T10:00:00Z") },
        ],
        [{ quizId: IDS.quiz1Id, lastAttemptedAt: new Date("2026-12-21T10:00:00Z") }],
      );
      enqueueInsert(quizzes, [{ id: IDS.quiz2Id }]);

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: IDS.topic1Id,
        another: true,
      });

      expect(res).toEqual({ ok: true, data: { quizId: IDS.quiz2Id } });
      expect(mockConsumeQuota).toHaveBeenCalledWith(IDS.userId, "quiz");
      expect(mockEmbedQuery).toHaveBeenCalledWith("Framing");
      expect(mockSearchMaterial).toHaveBeenCalledWith({
        embedding: expect.any(Array),
        divisionId: IDS.divisionId,
        subjectIds: [IDS.subjectId],
        unitId: IDS.unitId,
        limit: 6,
      });
      const firstCall = mockGenerateStructured.mock.calls[0]?.[0];
      expect(firstCall?.prompt).toContain("Existing 1?");
      expect(firstCall?.maxOutputTokens).toBe(3000);
      expect(mockRefundQuota).not.toHaveBeenCalled();
    });

    it("returns oldest-attempted instead of generating when variants >= QUIZ_VARIANTS_PER_SCOPE even if another is true", async () => {
      setupScopeQueries(
        [
          { id: IDS.quiz3Id, questions: makeStoredQuestions("V3"), createdAt: new Date("2026-12-24T10:00:00Z") },
          { id: IDS.quiz2Id, questions: makeStoredQuestions("V2"), createdAt: new Date("2026-12-22T10:00:00Z") },
          { id: IDS.quiz1Id, questions: makeStoredQuestions("V1"), createdAt: new Date("2026-12-20T10:00:00Z") },
        ],
        [
          { quizId: IDS.quiz3Id, lastAttemptedAt: new Date("2026-12-24T12:00:00Z") },
          { quizId: IDS.quiz2Id, lastAttemptedAt: new Date("2026-12-21T12:00:00Z") },
          { quizId: IDS.quiz1Id, lastAttemptedAt: new Date("2026-12-23T12:00:00Z") },
        ],
      );

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
        another: true,
      });

      expect(res).toEqual({ ok: true, data: { quizId: IDS.quiz2Id } });
      expect(mockConsumeQuota).not.toHaveBeenCalled();
      expect(mockGenerateStructured).not.toHaveBeenCalled();
    });
  });

  describe("quota and refunds", () => {
    it("returns AI_NOT_CONFIGURED without consuming quota when AI is not configured", async () => {
      mockIsAiConfigured.mockReturnValueOnce(false);
      setupScopeQueries([]);

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "AI_NOT_CONFIGURED", message: "AI isn't set up yet." },
      });
      expect(mockConsumeQuota).not.toHaveBeenCalled();
      expect(mockRefundQuota).not.toHaveBeenCalled();
    });

    it("returns LIMIT_REACHED without refunding when quota is exhausted", async () => {
      mockConsumeQuota.mockResolvedValueOnce({ ok: false, reason: "student", limit: 5 });
      setupScopeQueries([]);

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("LIMIT_REACHED");
      }
      expect(mockRefundQuota).not.toHaveBeenCalled();
    });

    it("refunds quota once when searchMaterial only returns chunks below 0.45 similarity", async () => {
      setupScopeQueries([]);
      mockSearchMaterial.mockResolvedValueOnce([
        {
          kind: "material",
          id: IDS.resource1Id,
          title: "Weak match",
          page: 1,
          content: "Unrelated content",
          similarity: 0.44,
        },
      ]);

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("NO_MATERIAL");
      }
      expect(mockRefundQuota).toHaveBeenCalledTimes(1);
      expect(mockRefundQuota).toHaveBeenCalledWith(IDS.userId, "quiz");
    });

    it("refunds quota once when generateStructured throws AiUnavailableError('busy')", async () => {
      setupScopeQueries([]);
      mockGenerateStructured.mockRejectedValueOnce(new AiUnavailableError("busy"));

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res).toEqual({
        ok: false,
        error: {
          code: "AI_BUSY",
          message: "AI is busy right now. Please try again in a moment.",
        },
      });
      expect(mockRefundQuota).toHaveBeenCalledTimes(1);
    });

    it("retries once when toStoredQuiz returns null and succeeds without refunding", async () => {
      setupScopeQueries([]);
      mockGenerateStructured
        .mockResolvedValueOnce({ questions: [] })
        .mockResolvedValueOnce(makeValidQuizOutput("Retry"));
      enqueueInsert(quizzes, [{ id: IDS.quiz1Id }]);

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res).toEqual({ ok: true, data: { quizId: IDS.quiz1Id } });
      expect(mockGenerateStructured).toHaveBeenCalledTimes(2);
      expect(mockRefundQuota).not.toHaveBeenCalled();
    });

    it("returns AI_FAILED and refunds quota once when toStoredQuiz returns null twice", async () => {
      setupScopeQueries([]);
      mockGenerateStructured
        .mockResolvedValueOnce({ questions: [] })
        .mockResolvedValueOnce({ questions: [] });

      const res = await startQuiz({
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: null,
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("AI_FAILED");
      }
      expect(mockGenerateStructured).toHaveBeenCalledTimes(2);
      expect(mockRefundQuota).toHaveBeenCalledTimes(1);
    });
  });

  describe("getQuizPlay: access by hash and no answer leak", () => {
    it("strips correctIndex and explanation from QuizPlayData", async () => {
      const questions = makeStoredQuestions("Play", 4);
      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: IDS.topic1Id,
          sourceHash: SAMPLE_HASH,
          questions,
        },
      ]);
      enqueueSelect(quizAttempts, []); // not attempted yet; sourceHash matches
      enqueueSelect(units, [{ unitTitle: "Data-Link Layer", subjectShortName: "CN" }]);
      enqueueSelect(topics, [{ title: "Framing" }]);
      enqueueSelect(students, [{ programId: IDS.programId }]);
      enqueueSelect(programSubjects, [{ semester: 4 }]);
      enqueueSelect(programSubjects, [
        { subjectId: IDS.subject2Id },
        { subjectId: IDS.subjectId },
      ]);
      enqueueSelect(quizAttempts, [{ bestScore: 75 }]);

      const play = await getQuizPlay(STUDENT, IDS.quiz1Id);
      expect(play).not.toBeNull();
      expect(play).toEqual({
        id: IDS.quiz1Id,
        subjectId: IDS.subjectId,
        unitId: IDS.unitId,
        topicId: IDS.topic1Id,
        subjectShortName: "CN",
        colorIndex: 2,
        unitTitle: "Data-Link Layer",
        topicTitle: "Framing",
        bestScore: 75,
        questions: questions.map((q) => ({ question: q.question, options: q.options })),
      });

      const serialized = JSON.stringify(play);
      expect(serialized).not.toContain("correctIndex");
      expect(serialized).not.toContain("explanation");
    });

    it("returns null for unattempted quiz when sourceHash no longer matches", async () => {
      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: null,
          sourceHash: "stale-hash",
          questions: makeStoredQuestions(),
        },
      ]);
      enqueueSelect(quizAttempts, []); // not attempted

      const play = await getQuizPlay(STUDENT, IDS.quiz1Id);
      expect(play).toBeNull();
    });

    it("allows access when sourceHash changed if student already attempted the quiz", async () => {
      mockGetEligibleResourceIds.mockResolvedValueOnce([]);
      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: null,
          sourceHash: "old-hash",
          questions: makeStoredQuestions(),
        },
      ]);
      enqueueSelect(quizAttempts, [{ id: IDS.attempt1Id }]); // already attempted!
      enqueueSelect(units, [{ unitTitle: "Data-Link Layer", subjectShortName: "CN" }]);
      enqueueSelect(students, [{ programId: IDS.programId }]);
      enqueueSelect(programSubjects, [{ semester: 4 }]);
      enqueueSelect(programSubjects, [{ subjectId: IDS.subjectId }]);
      enqueueSelect(quizAttempts, [{ bestScore: 50 }]);

      const play = await getQuizPlay(STUDENT, IDS.quiz1Id);
      expect(play).not.toBeNull();
      expect(play?.id).toBe(IDS.quiz1Id);
    });
  });

  describe("submitQuiz: access, scoring, repeat attempts, and revalidation", () => {
    it("denies submit with NOT_FOUND when quiz is unattempted and sourceHash differs", async () => {
      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: null,
          sourceHash: "different-hash",
          questions: makeStoredQuestions(),
        },
      ]);
      enqueueSelect(quizAttempts, []);

      const res = await submitQuiz({ quizId: IDS.quiz1Id, answers: [0, 1, 2, 3] });
      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", message: "Quiz not found." },
      });
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("rejects out-of-range answers or wrong answer count with INVALID_INPUT", async () => {
      const badOption = await submitQuiz({ quizId: IDS.quiz1Id, answers: [0, 4, 1, 2] });
      expect(badOption.ok).toBe(false);
      if (!badOption.ok) {
        expect(badOption.error.code).toBe("INVALID_INPUT");
      }

      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: null,
          sourceHash: SAMPLE_HASH,
          questions: makeStoredQuestions("Len", 4),
        },
      ]);
      enqueueSelect(quizAttempts, []);
      const wrongCount = await submitQuiz({ quizId: IDS.quiz1Id, answers: [0, 1] });
      expect(wrongCount.ok).toBe(false);
      if (!wrongCount.ok) {
        expect(wrongCount.error.code).toBe("INVALID_INPUT");
      }
    });

    it("scores on the server, records attempt, computes bestScore and passed, and revalidates paths", async () => {
      const questions = makeStoredQuestions("Score", 4); // correctIndex: 0, 1, 2, 3
      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: IDS.topic1Id,
          sourceHash: SAMPLE_HASH,
          questions,
        },
      ]);
      enqueueSelect(quizAttempts, []); // access check
      enqueueInsert(quizAttempts, [{ id: IDS.attempt1Id }]);
      enqueueSelect(quizAttempts, [{ bestScore: 75 }]); // prior scope best was higher

      // 2 of 4 correct -> 50% (exact pass boundary)
      const res = await submitQuiz({ quizId: IDS.quiz1Id, answers: [0, 1, 0, 0] });

      expect(res).toEqual({
        ok: true,
        data: {
          attemptId: IDS.attempt1Id,
          score: 50,
          correctCount: 2,
          totalCount: 4,
          bestScore: 75,
          passed: true,
          items: [
            {
              question: "Score 1?",
              options: ["Alpha", "Beta", "Gamma", "Delta"],
              chosenIndex: 0,
              correctIndex: 0,
              explanation: "Explanation for Score 1.",
            },
            {
              question: "Score 2?",
              options: ["Alpha", "Beta", "Gamma", "Delta"],
              chosenIndex: 1,
              correctIndex: 1,
              explanation: "Explanation for Score 2.",
            },
            {
              question: "Score 3?",
              options: ["Alpha", "Beta", "Gamma", "Delta"],
              chosenIndex: 0,
              correctIndex: 2,
              explanation: "Explanation for Score 3.",
            },
            {
              question: "Score 4?",
              options: ["Alpha", "Beta", "Gamma", "Delta"],
              chosenIndex: 0,
              correctIndex: 3,
              explanation: "Explanation for Score 4.",
            },
          ],
        },
      });

      expect(mockRevalidatePath).toHaveBeenCalledWith("/quizzes");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/home");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/subjects");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/subjects/[subjectId]", "page");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/graph");
    });

    it("allows a second submit on the same quiz even if material changed and sets passed=false below 50", async () => {
      mockGetEligibleResourceIds.mockResolvedValueOnce([]);
      const questions = makeStoredQuestions("Repeat", 4); // correctIndex: 0, 1, 2, 3
      enqueueSelect(quizzes, [
        {
          id: IDS.quiz1Id,
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          topicId: null,
          sourceHash: "old-hash",
          questions,
        },
      ]);
      enqueueSelect(quizAttempts, [{ id: IDS.attempt1Id }]); // already attempted once
      enqueueInsert(quizAttempts, [{ id: "70000000-0000-4000-8000-000000000002" }]);
      enqueueSelect(quizAttempts, [{ bestScore: 25 }]);

      // 1 of 4 correct -> 25% -> failed
      const res = await submitQuiz({ quizId: IDS.quiz1Id, answers: [0, 0, 0, 0] });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.score).toBe(25);
        expect(res.data.passed).toBe(false);
        expect(res.data.bestScore).toBe(25);
      }
      expect(insertedRows).toHaveLength(1);
    });
  });

  describe("getQuizzesPage", () => {
    it("returns subjects in plan order with colorIndex, unit whole-scope bestScore, hasMaterial, and usage", async () => {
      enqueueSelect(students, [
        {
          id: IDS.studentId,
          userId: IDS.userId,
          divisionId: IDS.divisionId,
          programId: IDS.programId,
          currentSemester: 4,
        },
      ]);
      mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([IDS.subjectId, IDS.subject2Id]));
      enqueueSelect(programSubjects, [
        { id: IDS.subject2Id, code: "CS401", name: "Operating Systems", shortName: "OS" },
        { id: IDS.subjectId, code: "CS402", name: "Computer Networks", shortName: "CN" },
      ]);
      enqueueSelect(units, [
        {
          subjectId: IDS.subject2Id,
          unitId: IDS.unit2Id,
          unitOrder: 1,
          unitTitle: "Processes",
          topicId: null,
          topicTitle: null,
        },
        {
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          unitOrder: 2,
          unitTitle: "Data-Link Layer",
          topicId: IDS.topic1Id,
          topicTitle: "Framing",
        },
        {
          subjectId: IDS.subjectId,
          unitId: IDS.unitId,
          unitOrder: 2,
          unitTitle: "Data-Link Layer",
          topicId: IDS.topic2Id,
          topicTitle: "Error Detection",
        },
      ]);
      enqueueSelect(quizAttempts, [
        { unitId: IDS.unitId, topicId: null, bestScore: 67, attempts: 2 },
        { unitId: IDS.unitId, topicId: IDS.topic1Id, bestScore: 83, attempts: 1 },
      ]);
      enqueueSelect(resources, [
        // Whole-subject material for subject2Id makes unit2Id have material
        { subjectId: IDS.subject2Id, unitId: null },
      ]);

      const page = await getQuizzesPage(STUDENT);
      expect(page).toEqual({
        configured: true,
        usage: { used: 1, limit: 5 },
        subjects: [
          {
            id: IDS.subject2Id,
            name: "Operating Systems",
            shortName: "OS",
            colorIndex: 1,
            units: [
              {
                id: IDS.unit2Id,
                order: 1,
                title: "Processes",
                hasMaterial: true,
                bestScore: null,
                attempts: 0,
                topics: [],
              },
            ],
          },
          {
            id: IDS.subjectId,
            name: "Computer Networks",
            shortName: "CN",
            colorIndex: 2,
            units: [
              {
                id: IDS.unitId,
                order: 2,
                title: "Data-Link Layer",
                hasMaterial: false,
                bestScore: 67,
                attempts: 3,
                topics: [
                  { id: IDS.topic1Id, title: "Framing", bestScore: 83 },
                  { id: IDS.topic2Id, title: "Error Detection", bestScore: null },
                ],
              },
            ],
          },
        ],
      });
    });
  });
});
