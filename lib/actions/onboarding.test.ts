import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ElectiveGroup } from "@/components/onboarding/types";
import { finishOnboarding, saveElectives } from "./onboarding";
import {
  findMissingElectiveGroups,
  resolveOnboardingRedirect,
  validateElectivePicksAgainstGroups,
} from "./onboardingValidation";

vi.mock("server-only", () => ({}));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => mockRevalidatePath(path, type),
}));

const mockGetSessionStudent = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  getSessionStudent: () => mockGetSessionStudent(),
}));

const mockHitRateLimit = vi.fn();
vi.mock("@/lib/rateLimit", () => ({
  hitRateLimit: (input: unknown) => mockHitRateLimit(input),
}));

const mockGetElectiveGroupsForStudent = vi.fn();
vi.mock("@/lib/db/queries/electives", () => ({
  getElectiveGroupsForStudent: (...args: unknown[]) =>
    mockGetElectiveGroupsForStudent(...args),
}));

let contextRows: Array<{ programId: string; currentSemester: number }> = [];
let insertedValues: unknown = null;
let updatedValues: unknown = null;

const mockOnConflictDoUpdate = vi.fn(async () => []);
const mockInsertValues = vi.fn((vals: unknown) => {
  insertedValues = vals;
  return { onConflictDoUpdate: mockOnConflictDoUpdate };
});

const mockUpdateReturning = vi.fn(async () => [{ onboardedAt: new Date("2026-12-25T10:00:00.000Z") }]);
const mockUpdateWhere = vi.fn(() => ({ returning: mockUpdateReturning }));
const mockUpdateSet = vi.fn((vals: unknown) => {
  updatedValues = vals;
  return { where: mockUpdateWhere };
});

const mockSelectLimit = vi.fn(async () => contextRows);
const mockSelectWhere = vi.fn(() => ({ limit: mockSelectLimit }));
const mockSelectInnerJoin = vi.fn(() => ({ where: mockSelectWhere }));
const mockSelectFrom = vi.fn(() => ({ innerJoin: mockSelectInnerJoin }));

vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: mockSelectFrom }),
    insert: () => ({ values: mockInsertValues }),
    update: () => ({ set: mockUpdateSet }),
  },
}));

vi.mock("@/lib/db/schema", () => ({
  divisions: { id: "d.id", programId: "d.programId", currentSemester: "d.currentSemester" },
  studentElectives: {
    studentId: "se.studentId",
    electiveGroup: "se.electiveGroup",
  },
  students: {
    id: "s.id",
    divisionId: "s.divisionId",
    status: "s.status",
    onboardedAt: "s.onboardedAt",
  },
}));

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const PROGRAM_ID = "33333333-3333-4333-8333-333333333333";
const SUBJ_A = "44444444-4444-4444-8444-444444444444";
const SUBJ_B = "55555555-5555-4555-8555-555555555555";
const SUBJ_OTHER_PROG = "66666666-6666-4666-8666-666666666666";

const SAMPLE_GROUPS: ElectiveGroup[] = [
  {
    electiveGroup: "CSIT-503",
    semester: 5,
    kind: "dept_elective",
    selectedSubjectId: null,
    options: [
      { subjectId: SUBJ_A, code: "CSIT-503A", name: "Theory of Computation", shortName: "TOC" },
      { subjectId: SUBJ_B, code: "CSIT-503B", name: "Microprocessor", shortName: "MP" },
    ],
  },
];

describe("onboarding validation and gate", () => {
  it("resolves redirects cleanly without loops", () => {
    expect(resolveOnboardingRedirect("app", null)).toBe("/login?expired=1");
    expect(resolveOnboardingRedirect("onboarding", null)).toBe("/login?expired=1");

    expect(resolveOnboardingRedirect("app", { onboardedAt: null })).toBe("/onboarding");
    expect(resolveOnboardingRedirect("onboarding", { onboardedAt: null })).toBeNull();

    const done = { onboardedAt: new Date("2026-12-25T00:00:00.000Z") };
    expect(resolveOnboardingRedirect("app", done)).toBeNull();
    expect(resolveOnboardingRedirect("onboarding", done)).toBe("/home");
  });

  it("validates elective picks against allowed groups and options", () => {
    expect(
      validateElectivePicksAgainstGroups(
        [{ electiveGroup: "CSIT-503", subjectId: SUBJ_A }],
        SAMPLE_GROUPS,
      ),
    ).toEqual({ ok: true });

    expect(
      validateElectivePicksAgainstGroups(
        [{ electiveGroup: "CSIT-702", subjectId: SUBJ_A }],
        SAMPLE_GROUPS,
      ),
    ).toEqual({
      ok: false,
      message: "Elective group CSIT-702 isn't available for your program and semester.",
    });

    expect(
      validateElectivePicksAgainstGroups(
        [{ electiveGroup: "CSIT-503", subjectId: SUBJ_OTHER_PROG }],
        SAMPLE_GROUPS,
      ),
    ).toEqual({
      ok: false,
      message: "That subject isn't an option for CSIT-503.",
    });

    expect(
      validateElectivePicksAgainstGroups(
        [
          { electiveGroup: "CSIT-503", subjectId: SUBJ_A },
          { electiveGroup: "CSIT-503", subjectId: SUBJ_B },
        ],
        SAMPLE_GROUPS,
      ),
    ).toEqual({
      ok: false,
      message: "Duplicate choice for elective group CSIT-503.",
    });
  });

  it("finds missing elective groups", () => {
    expect(findMissingElectiveGroups(SAMPLE_GROUPS)).toEqual(["CSIT-503"]);
    expect(
      findMissingElectiveGroups([{ ...SAMPLE_GROUPS[0]!, selectedSubjectId: SUBJ_A }]),
    ).toEqual([]);
  });
});

describe("onboarding server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    contextRows = [{ programId: PROGRAM_ID, currentSemester: 5 }];
    insertedValues = null;
    updatedValues = null;
    mockHitRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 60 });
    mockGetSessionStudent.mockResolvedValue({
      studentId: STUDENT_ID,
      userId: USER_ID,
      email: "aarav.sharma@college.ac.in",
      firstName: "Aarav",
      fullName: "Aarav Sharma",
      divisionCode: "CSIT-2",
      programCode: "CSIT",
      semester: 5,
      onboardedAt: null,
    });
  });

  it("saveElectives rejects unauthenticated callers", async () => {
    mockGetSessionStudent.mockResolvedValueOnce(null);
    const res = await saveElectives({
      picks: [{ electiveGroup: "CSIT-503", subjectId: SUBJ_A }],
    });
    expect(res).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
    });
  });

  it("saveElectives enforces rate limit", async () => {
    mockHitRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 18 });
    const res = await saveElectives({
      picks: [{ electiveGroup: "CSIT-503", subjectId: SUBJ_A }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("RATE_LIMITED");
    }
  });

  it("saveElectives rejects an option outside the student's program/open semesters", async () => {
    mockGetElectiveGroupsForStudent.mockResolvedValueOnce(SAMPLE_GROUPS);
    const res = await saveElectives({
      picks: [{ electiveGroup: "CSIT-503", subjectId: SUBJ_OTHER_PROG }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("INVALID_ELECTIVE");
    }
    expect(mockInsertValues).not.toHaveBeenCalled();
  });

  it("saveElectives upserts valid picks and revalidates views", async () => {
    mockGetElectiveGroupsForStudent.mockResolvedValueOnce(SAMPLE_GROUPS);
    const res = await saveElectives({
      picks: [{ electiveGroup: "CSIT-503", subjectId: SUBJ_A }],
    });
    expect(res).toEqual({ ok: true, data: { savedCount: 1 } });
    expect(insertedValues).toEqual([
      expect.objectContaining({
        studentId: STUDENT_ID,
        programId: PROGRAM_ID,
        electiveGroup: "CSIT-503",
        subjectId: SUBJ_A,
      }),
    ]);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/home");
  });

  it("finishOnboarding refuses while a required elective is missing", async () => {
    mockGetElectiveGroupsForStudent.mockResolvedValueOnce(SAMPLE_GROUPS);
    const res = await finishOnboarding();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("ELECTIVES_REQUIRED");
    }
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("finishOnboarding sets onboardedAt when all electives are picked", async () => {
    mockGetElectiveGroupsForStudent.mockResolvedValueOnce([
      { ...SAMPLE_GROUPS[0]!, selectedSubjectId: SUBJ_A },
    ]);
    const res = await finishOnboarding();
    expect(res.ok).toBe(true);
    expect(updatedValues).toEqual(
      expect.objectContaining({
        onboardedAt: expect.any(Date),
      }),
    );
  });

  it("finishOnboarding succeeds when there are no elective groups", async () => {
    mockGetElectiveGroupsForStudent.mockResolvedValueOnce([]);
    const res = await finishOnboarding();
    expect(res.ok).toBe(true);
    expect(mockUpdateSet).toHaveBeenCalledTimes(1);
  });
});
