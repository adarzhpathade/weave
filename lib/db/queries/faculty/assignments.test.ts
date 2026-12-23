import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FacultyClassRef } from "@/components/faculty/types";
import type { SessionFaculty } from "@/lib/auth/faculty";
import {
  buildFacultyAssignmentRows,
  formatUnitLabel,
  getAssignmentForEdit,
  getAssignmentFormOptions,
  getFacultyAssignments,
  getMarkingData,
  isValidCalendarDate,
  isValidTime24,
  planMarkChanges,
  validateMaxMarksUpdate,
} from "./assignments";

type MockSelectBuilder = {
  from: () => MockSelectBuilder;
  innerJoin: () => MockSelectBuilder;
  leftJoin: () => MockSelectBuilder;
  where: () => MockSelectBuilder;
  orderBy: () => MockSelectBuilder;
  groupBy: () => MockSelectBuilder;
  limit: () => MockSelectBuilder;
  getSQL: () => unknown;
  then: <TResult1 = unknown, TResult2 = never>(
    onFulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>;
};

const mocks = vi.hoisted(() => {
  const selectQueue: unknown[] = [];
  let awaitedSelectCount = 0;

  const makeSelectBuilder = (): MockSelectBuilder => {
    const builder: MockSelectBuilder = {
      from: () => builder,
      innerJoin: () => builder,
      leftJoin: () => builder,
      where: () => builder,
      orderBy: () => builder,
      groupBy: () => builder,
      limit: () => builder,
      getSQL: () => "mock_subquery",
      then: (onFulfilled, onRejected) => {
        awaitedSelectCount += 1;
        const next = selectQueue.shift() ?? [];
        return Promise.resolve(next).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };

  return {
    selectQueue,
    getAwaitedSelectCount: () => awaitedSelectCount,
    reset: () => {
      selectQueue.length = 0;
      awaitedSelectCount = 0;
    },
    select: vi.fn(() => makeSelectBuilder()),
  };
});

vi.mock("server-only", () => ({}));

vi.mock("@/lib/db", () => ({
  db: {
    select: () => mocks.select(),
  },
}));

vi.mock("@/lib/auth/faculty", () => ({
  canTeach: (
    f: Pick<SessionFaculty, "teaching">,
    subjectId: string,
    divisionId: string,
  ): boolean =>
    f.teaching.some((cls) => cls.subjectId === subjectId && cls.divisionId === divisionId),
}));

vi.mock("./shared", async () => {
  const { sql } = await import("drizzle-orm");
  const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
  return {
    takesSubject: () => sql`true`,
    dateToIst: (date: Date): { date: string; time: string } => {
      const ist = new Date(date.getTime() + istOffsetMs);
      const yyyy = String(ist.getUTCFullYear()).padStart(4, "0");
      const mm = String(ist.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(ist.getUTCDate()).padStart(2, "0");
      const hh = String(ist.getUTCHours()).padStart(2, "0");
      const min = String(ist.getUTCMinutes()).padStart(2, "0");
      return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${min}` };
    },
    assignmentState: (input: {
      dueAt: Date;
      now: Date;
      marked: number;
      studentCount: number;
    }): "to_mark" | "open" | "done" => {
      if (input.studentCount > 0 && input.marked >= input.studentCount) {
        return "done";
      }
      if (input.dueAt.getTime() > input.now.getTime()) {
        return "open";
      }
      return "to_mark";
    },
  };
});

const USER_ID = "10000000-0000-4000-8000-000000000001";
const SUBJ_CN = "20000000-0000-4000-8000-000000000001";
const SUBJ_OS = "20000000-0000-4000-8000-000000000002";
const DIV_CSIT1 = "30000000-0000-4000-8000-000000000001";
const DIV_CSIT2 = "30000000-0000-4000-8000-000000000002";
const DIV_CY = "30000000-0000-4000-8000-000000000003";
const ASGN_1 = "40000000-0000-4000-8000-000000000001";
const ASGN_2 = "40000000-0000-4000-8000-000000000002";
const UNIT_1 = "50000000-0000-4000-8000-000000000001";
const STU_1 = "60000000-0000-4000-8000-000000000001";
const STU_2 = "60000000-0000-4000-8000-000000000002";
const STU_OUTSIDE = "60000000-0000-4000-8000-000000000099";

const CN_CSIT1: FacultyClassRef = {
  subjectId: SUBJ_CN,
  subjectCode: "CSIT-501",
  subjectName: "Computer Networking",
  subjectShort: "CN",
  colorIndex: 1,
  divisionId: DIV_CSIT1,
  divisionName: "CSIT-1",
  programCode: "CSIT",
  semester: 5,
};

const CN_CSIT2: FacultyClassRef = {
  subjectId: SUBJ_CN,
  subjectCode: "CSIT-501",
  subjectName: "Computer Networking",
  subjectShort: "CN",
  colorIndex: 1,
  divisionId: DIV_CSIT2,
  divisionName: "CSIT-2",
  programCode: "CSIT",
  semester: 5,
};

const OS_CSIT1: FacultyClassRef = {
  subjectId: SUBJ_OS,
  subjectCode: "CSIT-502",
  subjectName: "Operating Systems",
  subjectShort: "OS",
  colorIndex: 2,
  divisionId: DIV_CSIT1,
  divisionName: "CSIT-1",
  programCode: "CSIT",
  semester: 5,
};

function makeFaculty(teaching: FacultyClassRef[]): SessionFaculty {
  return {
    userId: USER_ID,
    name: "Prof. Sharma",
    email: "sharma@college.edu",
    teaching,
  };
}

describe("faculty assignment pure helpers", () => {
  it("validates Gregorian calendar dates strictly", () => {
    expect(isValidCalendarDate("2026-12-24")).toBe(true);
    expect(isValidCalendarDate("2028-02-29")).toBe(true);
    expect(isValidCalendarDate("2026-02-29")).toBe(false);
    expect(isValidCalendarDate("2026-02-30")).toBe(false);
    expect(isValidCalendarDate("2026-04-31")).toBe(false);
    expect(isValidCalendarDate("2026-13-01")).toBe(false);
    expect(isValidCalendarDate("2026-00-10")).toBe(false);
    expect(isValidCalendarDate("24-12-2026")).toBe(false);
  });

  it("validates 24-hour times strictly", () => {
    expect(isValidTime24("00:00")).toBe(true);
    expect(isValidTime24("17:30")).toBe(true);
    expect(isValidTime24("23:59")).toBe(true);
    expect(isValidTime24("24:00")).toBe(false);
    expect(isValidTime24("12:60")).toBe(false);
    expect(isValidTime24("5:00")).toBe(false);
  });

  it("formats unit labels consistently", () => {
    expect(formatUnitLabel(2, "Process scheduling")).toBe("2 · Process scheduling");
    expect(formatUnitLabel(null, "Process scheduling")).toBeNull();
    expect(formatUnitLabel(2, null)).toBeNull();
  });

  it("enforces maxMarks updates against existing highest marks", () => {
    expect(validateMaxMarksUpdate(null, null)).toEqual({ ok: true });
    expect(validateMaxMarksUpdate(20, 20)).toEqual({ ok: true });
    expect(validateMaxMarksUpdate(25, 20)).toEqual({ ok: true });

    const lowered = validateMaxMarksUpdate(15, 18);
    expect(lowered.ok).toBe(false);
    if (!lowered.ok) {
      expect(lowered.code).toBe("MARKS_ABOVE_MAX");
      expect(lowered.message).toContain("18");
    }

    const removed = validateMaxMarksUpdate(null, 12);
    expect(removed.ok).toBe(false);
    if (!removed.ok) {
      expect(removed.code).toBe("MARKS_ABOVE_MAX");
      expect(removed.message).toContain("12");
    }

    const removedWithZero = validateMaxMarksUpdate(null, 0);
    expect(removedWithZero.ok).toBe(false);
    if (!removedWithZero.ok) {
      expect(removedWithZero.code).toBe("MARKS_ABOVE_MAX");
      expect(removedWithZero.message).toContain("0");
    }
  });

  describe("planMarkChanges", () => {
    it("rejects students outside the roster", () => {
      const roster = new Map([[STU_1, null]]);
      const plan = planMarkChanges(
        [{ studentId: STU_OUTSIDE, status: "submitted", marks: 10, remark: null }],
        roster,
        20,
      );
      expect(plan).toEqual({
        ok: false,
        code: "NOT_YOUR_CLASS",
        message: "You don't teach this class.",
      });
    });

    it("rejects marks above maxMarks or when assignment has no maxMarks", () => {
      const roster = new Map([[STU_1, null]]);

      const above = planMarkChanges(
        [{ studentId: STU_1, status: "submitted", marks: 21, remark: null }],
        roster,
        20,
      );
      expect(above.ok).toBe(false);
      if (!above.ok) {
        expect(above.code).toBe("INVALID_INPUT");
      }

      const withoutMax = planMarkChanges(
        [{ studentId: STU_1, status: "late", marks: 5, remark: null }],
        roster,
        null,
      );
      expect(withoutMax.ok).toBe(false);
      if (!withoutMax.ok) {
        expect(withoutMax.code).toBe("INVALID_INPUT");
      }
    });

    it("drops marks for not_submitted, normalizes blank remarks, skips unchanged, and notifies only on status/marks change", () => {
      const roster = new Map([
        [STU_1, { status: "submitted" as const, marks: 18, remark: "Good" }],
        [STU_2, null],
      ]);

      // Remark-only change for STU_1, not_submitted with stray marks + whitespace remark for STU_2
      const plan = planMarkChanges(
        [
          { studentId: STU_1, status: "submitted", marks: 18, remark: "Very good" },
          { studentId: STU_2, status: "not_submitted", marks: 15, remark: "   " },
        ],
        roster,
        20,
      );

      expect(plan).toEqual({
        ok: true,
        toUpsert: [
          { studentId: STU_1, status: "submitted", marks: 18, remark: "Very good" },
          { studentId: STU_2, status: "not_submitted", marks: null, remark: null },
        ],
        toDelete: [],
        toNotify: [STU_2],
        saved: 2,
      });

      // Unchanged row + clear on unmarked student -> 0 saved
      const noop = planMarkChanges(
        [
          { studentId: STU_1, status: "submitted", marks: 18, remark: "Good" },
          { studentId: STU_2, status: null, marks: null, remark: null },
        ],
        roster,
        20,
      );
      expect(noop).toEqual({
        ok: true,
        toUpsert: [],
        toDelete: [],
        toNotify: [],
        saved: 0,
      });

      // Clear on marked student -> goes to toDelete, does not notify
      const clear = planMarkChanges(
        [{ studentId: STU_1, status: null, marks: null, remark: null }],
        roster,
        20,
      );
      expect(clear).toEqual({
        ok: true,
        toUpsert: [],
        toDelete: [STU_1],
        toNotify: [],
        saved: 1,
      });
    });
  });

  it("scopes divisions, counts, and canEdit in buildFacultyAssignmentRows", () => {
    const now = new Date("2026-12-23T12:00:00.000Z");
    const rows = buildFacultyAssignmentRows(
      [CN_CSIT1], // teaches CN only in CSIT-1, NOT CSIT-2
      [
        {
          id: ASGN_1,
          title: "TCP Lab",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-20T11:30:00.000Z"),
          maxMarks: 20,
          createdAt: new Date("2026-12-10T10:00:00.000Z"),
          unitOrder: 3,
          unitTitle: "Transport Layer",
          divisionId: DIV_CSIT1,
          divisionName: "CSIT-1",
        },
        {
          id: ASGN_1,
          title: "TCP Lab",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-20T11:30:00.000Z"),
          maxMarks: 20,
          createdAt: new Date("2026-12-10T10:00:00.000Z"),
          unitOrder: 3,
          unitTitle: "Transport Layer",
          divisionId: DIV_CSIT2,
          divisionName: "CSIT-2",
        },
        {
          id: ASGN_2,
          title: "Routing Quiz Prep",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-28T11:30:00.000Z"),
          maxMarks: null,
          createdAt: new Date("2026-12-12T10:00:00.000Z"),
          unitOrder: null,
          unitTitle: null,
          divisionId: DIV_CSIT1,
          divisionName: "CSIT-1",
        },
      ],
      [
        { subjectId: SUBJ_CN, divisionId: DIV_CSIT1, studentCount: 30 },
        { subjectId: SUBJ_CN, divisionId: DIV_CSIT2, studentCount: 32 },
      ],
      [{ assignmentId: ASGN_1, submitted: 20, late: 5, notSubmitted: 2 }],
      now,
    );

    expect(rows).toHaveLength(2);
    // Ordered by dueAt desc: ASGN_2 (Dec 28) before ASGN_1 (Dec 20)
    expect(rows[0].id).toBe(ASGN_2);
    expect(rows[0].canEdit).toBe(true);
    expect(rows[0].state).toBe("open");
    expect(rows[0].studentCount).toBe(30);
    expect(rows[0].marked).toBe(0);

    expect(rows[1].id).toBe(ASGN_1);
    expect(rows[1].canEdit).toBe(false); // does not teach CSIT-2
    expect(rows[1].divisions).toEqual([{ id: DIV_CSIT1, name: "CSIT-1" }]);
    expect(rows[1].studentCount).toBe(30); // excludes CSIT-2's 32 students
    expect(rows[1].submitted).toBe(20);
    expect(rows[1].late).toBe(5);
    expect(rows[1].notSubmitted).toBe(2);
    expect(rows[1].marked).toBe(27);
    expect(rows[1].state).toBe("to_mark");
    expect(rows[1].unitLabel).toBe("3 · Transport Layer");
  });
});

describe("faculty assignment queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reset();
  });

  it("getFacultyAssignments returns empty with zero DB calls when teacher has no classes", async () => {
    const res = await getFacultyAssignments(makeFaculty([]));
    expect(res.items).toEqual([]);
    expect(mocks.getAwaitedSelectCount()).toBe(0);
  });

  it("getFacultyAssignments executes 3 parallel queries and returns assembled rows", async () => {
    mocks.selectQueue.push(
      [
        {
          id: ASGN_1,
          title: "Subnetting Sheet",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-20T11:30:00.000Z"),
          maxMarks: 10,
          createdAt: new Date("2026-12-10T10:00:00.000Z"),
          unitOrder: 1,
          unitTitle: "Network Layer",
          divisionId: DIV_CSIT1,
          divisionName: "CSIT-1",
        },
        {
          id: ASGN_1,
          title: "Subnetting Sheet",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-20T11:30:00.000Z"),
          maxMarks: 10,
          createdAt: new Date("2026-12-10T10:00:00.000Z"),
          unitOrder: 1,
          unitTitle: "Network Layer",
          divisionId: DIV_CSIT2,
          divisionName: "CSIT-2",
        },
      ],
      [
        { subjectId: SUBJ_CN, divisionId: DIV_CSIT1, studentCount: 2 },
        { subjectId: SUBJ_CN, divisionId: DIV_CSIT2, studentCount: 3 },
      ],
      [{ assignmentId: ASGN_1, submitted: 4, late: 1, notSubmitted: 0 }],
    );

    const res = await getFacultyAssignments(makeFaculty([CN_CSIT1, CN_CSIT2]));
    expect(mocks.getAwaitedSelectCount()).toBe(3);
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      id: ASGN_1,
      studentCount: 5,
      submitted: 4,
      late: 1,
      notSubmitted: 0,
      marked: 5,
      state: "done",
      canEdit: true,
    });
  });

  it("getMarkingData returns null for invalid UUID or untaught assignment", async () => {
    const invalid = await getMarkingData(makeFaculty([CN_CSIT1]), "not-a-uuid");
    expect(invalid).toBeNull();
    expect(mocks.getAwaitedSelectCount()).toBe(0);

    mocks.selectQueue.push(
      [
        {
          id: ASGN_1,
          title: "CY Only Task",
          description: "Desc",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-25T11:30:00.000Z"),
          maxMarks: 10,
          unitOrder: null,
          unitTitle: null,
          divisionId: DIV_CY,
          divisionName: "CY",
        },
      ],
      [],
    );
    const untaught = await getMarkingData(makeFaculty([CN_CSIT1]), ASGN_1);
    expect(untaught).toBeNull();
  });

  it("getMarkingData returns scoped assignment and student roster with counts", async () => {
    mocks.selectQueue.push(
      [
        {
          id: ASGN_1,
          title: "TCP Lab",
          description: "Submit printed capture.",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-20T11:30:00.000Z"),
          maxMarks: 20,
          unitOrder: 2,
          unitTitle: "Transport",
          divisionId: DIV_CSIT1,
          divisionName: "CSIT-1",
        },
        {
          id: ASGN_1,
          title: "TCP Lab",
          description: "Submit printed capture.",
          subjectId: SUBJ_CN,
          dueAt: new Date("2026-12-20T11:30:00.000Z"),
          maxMarks: 20,
          unitOrder: 2,
          unitTitle: "Transport",
          divisionId: DIV_CSIT2,
          divisionName: "CSIT-2",
        },
      ],
      [
        {
          studentId: STU_1,
          fullName: "Aarav Patel",
          enrollmentNo: "0827CI221001",
          divisionId: DIV_CSIT1,
          divisionName: "CSIT-1",
          status: "submitted",
          marks: 18,
          remark: "Neat",
        },
        {
          studentId: STU_2,
          fullName: "Diya Verma",
          enrollmentNo: "0827CI221002",
          divisionId: DIV_CSIT1,
          divisionName: "CSIT-1",
          status: null,
          marks: null,
          remark: null,
        },
      ],
    );

    const data = await getMarkingData(makeFaculty([CN_CSIT1]), ASGN_1);
    expect(data).not.toBeNull();
    expect(data?.assignment.canEdit).toBe(false);
    expect(data?.assignment.divisions).toEqual([{ id: DIV_CSIT1, name: "CSIT-1" }]);
    expect(data?.assignment.studentCount).toBe(2);
    expect(data?.assignment.submitted).toBe(1);
    expect(data?.assignment.marked).toBe(1);
    expect(data?.students).toHaveLength(2);
    expect(data?.students[1].status).toBeNull();
  });

  it("getAssignmentFormOptions groups units by subject including empty subjects", async () => {
    mocks.selectQueue.push([
      { id: UNIT_1, subjectId: SUBJ_CN, order: 1, title: "Intro to Networks" },
    ]);

    const options = await getAssignmentFormOptions(makeFaculty([CN_CSIT1, OS_CSIT1]));
    expect(options.classes).toHaveLength(2);
    expect(options.unitsBySubject[SUBJ_CN]).toEqual([
      { id: UNIT_1, order: 1, title: "Intro to Networks" },
    ]);
    expect(options.unitsBySubject[SUBJ_OS]).toEqual([]);
  });

  it("getAssignmentForEdit returns null when !canEdit and form values in IST when canEdit", async () => {
    // Teaches only CSIT-1, assignment is for CSIT-1 + CSIT-2 -> null
    mocks.selectQueue.push(
      [
        {
          id: ASGN_1,
          subjectId: SUBJ_CN,
          unitId: UNIT_1,
          title: "Lab 1",
          description: "Details",
          dueAt: new Date("2026-12-24T11:30:00.000Z"),
          maxMarks: 20,
          divisionId: DIV_CSIT1,
        },
        {
          id: ASGN_1,
          subjectId: SUBJ_CN,
          unitId: UNIT_1,
          title: "Lab 1",
          description: "Details",
          dueAt: new Date("2026-12-24T11:30:00.000Z"),
          maxMarks: 20,
          divisionId: DIV_CSIT2,
        },
      ],
      [{ count: 3 }],
    );

    const denied = await getAssignmentForEdit(makeFaculty([CN_CSIT1]), ASGN_1);
    expect(denied).toBeNull();

    // Teaches both CSIT-1 and CSIT-2 -> returns IST date/time and markedCount
    mocks.selectQueue.push(
      [
        {
          id: ASGN_1,
          subjectId: SUBJ_CN,
          unitId: UNIT_1,
          title: "Lab 1",
          description: "Details",
          dueAt: new Date("2026-12-24T11:30:00.000Z"), // 2026-12-24 17:00 IST
          maxMarks: 20,
          divisionId: DIV_CSIT1,
        },
        {
          id: ASGN_1,
          subjectId: SUBJ_CN,
          unitId: UNIT_1,
          title: "Lab 1",
          description: "Details",
          dueAt: new Date("2026-12-24T11:30:00.000Z"),
          maxMarks: 20,
          divisionId: DIV_CSIT2,
        },
      ],
      [{ count: 3 }],
    );

    const allowed = await getAssignmentForEdit(makeFaculty([CN_CSIT1, CN_CSIT2]), ASGN_1);
    expect(allowed).toEqual({
      id: ASGN_1,
      subjectId: SUBJ_CN,
      divisionIds: [DIV_CSIT1, DIV_CSIT2],
      unitId: UNIT_1,
      title: "Lab 1",
      description: "Details",
      dueDate: "2026-12-24",
      dueTime: "17:00",
      maxMarks: 20,
      markedCount: 3,
    });
  });
});
