import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSubjectPyqCounts, getUnitPyqs, sortPyqsNewestFirst, type UnitPyqItem } from "./pyqs";

vi.mock("server-only", () => ({}));

const mockGetVisibleSubjectIds = vi.fn();
vi.mock("./visibleSubjects", () => ({
  getVisibleSubjectIds: (studentId: string, programId: string, currentSemester: number) =>
    mockGetVisibleSubjectIds(studentId, programId, currentSemester),
}));

const mockSelect = vi.fn();
vi.mock("@/lib/db", () => ({
  db: {
    select: (...args: unknown[]) => mockSelect(...args),
  },
}));

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const PROGRAM_ID = "22222222-2222-4222-8222-222222222222";
const VISIBLE_SUBJECT_ID = "33333333-3333-4333-8333-333333333333";
const HIDDEN_SUBJECT_ID = "44444444-4444-4444-8444-444444444444";
const UNIT_ID = "55555555-5555-4555-8555-555555555555";
const UNIT_ID_2 = "66666666-6666-4666-8666-666666666666";

function makeStudentQueryChain(result: Array<{ programId: string; currentSemester: number }>) {
  return {
    from: vi.fn().mockReturnValue({
      innerJoin: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue(result),
        }),
      }),
    }),
  };
}

function makeUnitPyqsQueryChain(result: UnitPyqItem[]) {
  return {
    from: vi.fn().mockReturnValue({
      innerJoin: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue(result),
        }),
      }),
    }),
  };
}

function makeSubjectCountsQueryChain(result: Array<{ unitId: string; count: number }>) {
  return {
    from: vi.fn().mockReturnValue({
      leftJoin: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          groupBy: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockResolvedValue(result),
          }),
        }),
      }),
    }),
  };
}

describe("pyqs queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("sortPyqsNewestFirst", () => {
    it("sorts by year descending, then exam month descending, then question number ascending", () => {
      const input: UnitPyqItem[] = [
        { exam: "Nov 2022", year: 2022, questionNo: "Q1(a)", text: "Q 2022", marks: 7 },
        { exam: "Jun 2025", year: 2025, questionNo: "Q3(a)", text: "Q Jun 2025", marks: 7 },
        { exam: "Dec 2025", year: 2025, questionNo: "Q2(b)", text: "Q Dec 2025 2b", marks: 7 },
        { exam: "Dec 2025", year: 2025, questionNo: "Q1(a)", text: "Q Dec 2025 1a", marks: 7 },
        { exam: "Nov 2023", year: 2023, questionNo: "Q4(a)", text: "Q Nov 2023", marks: 7 },
        { exam: "Dec 2024", year: 2024, questionNo: "Q1(a)", text: "Q Dec 2024", marks: 7 },
      ];

      const sorted = sortPyqsNewestFirst(input);

      expect(sorted.map((q) => `${q.exam} ${q.questionNo}`)).toEqual([
        "Dec 2025 Q1(a)",
        "Dec 2025 Q2(b)",
        "Jun 2025 Q3(a)",
        "Dec 2024 Q1(a)",
        "Nov 2023 Q4(a)",
        "Nov 2022 Q1(a)",
      ]);
      // Does not mutate caller's array
      expect(input[0]?.exam).toBe("Nov 2022");
    });
  });

  describe("getUnitPyqs", () => {
    it("returns [] for invalid UUIDs without querying DB", async () => {
      expect(await getUnitPyqs("not-a-uuid", UNIT_ID)).toEqual([]);
      expect(await getUnitPyqs(STUDENT_ID, "bad-unit")).toEqual([]);
      expect(mockSelect).not.toHaveBeenCalled();
    });

    it("returns [] when student is not found", async () => {
      mockSelect.mockReturnValueOnce(makeStudentQueryChain([]));

      expect(await getUnitPyqs(STUDENT_ID, UNIT_ID)).toEqual([]);
      expect(mockGetVisibleSubjectIds).not.toHaveBeenCalled();
    });

    it("returns newest-first PYQs when the unit belongs to a visible subject", async () => {
      mockSelect
        .mockReturnValueOnce(makeStudentQueryChain([{ programId: PROGRAM_ID, currentSemester: 5 }]))
        .mockReturnValueOnce(
          makeUnitPyqsQueryChain([
            { exam: "Jun 2025", year: 2025, questionNo: "Q3(b)", text: "Explain HDLC", marks: 7 },
            { exam: "Dec 2025", year: 2025, questionNo: "Q3(a)", text: "Flow control", marks: 7 },
            { exam: "Nov 2023", year: 2023, questionNo: "Q2(b)", text: "Design issues", marks: 7 },
          ]),
        );
      mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([VISIBLE_SUBJECT_ID]));

      const result = await getUnitPyqs(STUDENT_ID, UNIT_ID);

      expect(mockGetVisibleSubjectIds).toHaveBeenCalledWith(STUDENT_ID, PROGRAM_ID, 5);
      expect(result.map((q) => `${q.exam} ${q.questionNo}`)).toEqual([
        "Dec 2025 Q3(a)",
        "Jun 2025 Q3(b)",
        "Nov 2023 Q2(b)",
      ]);
    });

    it("returns [] when the unit belongs to a subject the student cannot see", async () => {
      mockSelect
        .mockReturnValueOnce(makeStudentQueryChain([{ programId: PROGRAM_ID, currentSemester: 5 }]))
        .mockReturnValueOnce(makeUnitPyqsQueryChain([]));
      mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([VISIBLE_SUBJECT_ID]));

      const result = await getUnitPyqs(STUDENT_ID, UNIT_ID);

      expect(result).toEqual([]);
    });
  });

  describe("getSubjectPyqCounts", () => {
    it("returns [] for invalid UUIDs without querying DB", async () => {
      expect(await getSubjectPyqCounts("bad", VISIBLE_SUBJECT_ID)).toEqual([]);
      expect(await getSubjectPyqCounts(STUDENT_ID, "bad")).toEqual([]);
      expect(mockSelect).not.toHaveBeenCalled();
    });

    it("returns [] when the student cannot see the requested subject", async () => {
      mockSelect.mockReturnValueOnce(
        makeStudentQueryChain([{ programId: PROGRAM_ID, currentSemester: 5 }]),
      );
      mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([VISIBLE_SUBJECT_ID]));

      const result = await getSubjectPyqCounts(STUDENT_ID, HIDDEN_SUBJECT_ID);

      expect(result).toEqual([]);
      // Only the student context query ran; the counts query was skipped.
      expect(mockSelect).toHaveBeenCalledTimes(1);
    });

    it("returns unit counts for a visible subject", async () => {
      mockSelect
        .mockReturnValueOnce(makeStudentQueryChain([{ programId: PROGRAM_ID, currentSemester: 5 }]))
        .mockReturnValueOnce(
          makeSubjectCountsQueryChain([
            { unitId: UNIT_ID, count: 14 },
            { unitId: UNIT_ID_2, count: 0 },
          ]),
        );
      mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([VISIBLE_SUBJECT_ID]));

      const result = await getSubjectPyqCounts(STUDENT_ID, VISIBLE_SUBJECT_ID);

      expect(result).toEqual([
        { unitId: UNIT_ID, count: 14 },
        { unitId: UNIT_ID_2, count: 0 },
      ]);
    });
  });
});
