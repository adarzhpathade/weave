import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FacultyClassRef } from "@/components/faculty/types";
import type { SessionFaculty } from "@/lib/auth/faculty";
import {
  createAssignment,
  deleteAssignment,
  saveMarks,
  updateAssignment,
} from "./facultyAssignments";

type InsertDescriptor = {
  kind: "insert";
  table: unknown;
  valuesData?: unknown;
  conflictData?: unknown;
  values: (data: unknown) => InsertDescriptor;
  onConflictDoUpdate: (config: unknown) => InsertDescriptor;
};

type UpdateDescriptor = {
  kind: "update";
  table: unknown;
  setData?: unknown;
  set: (data: unknown) => UpdateDescriptor;
  where: () => UpdateDescriptor;
  then: <TResult1 = unknown, TResult2 = never>(
    onFulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>;
};

type DeleteDescriptor = {
  kind: "delete";
  table: unknown;
  whereArg?: unknown;
  where: (arg: unknown) => DeleteDescriptor;
  returning: () => DeleteDescriptor;
  then: <TResult1 = unknown, TResult2 = never>(
    onFulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>;
};

type SelectBuilder = {
  from: () => SelectBuilder;
  innerJoin: () => SelectBuilder;
  leftJoin: () => SelectBuilder;
  where: () => SelectBuilder;
  orderBy: () => SelectBuilder;
  groupBy: () => SelectBuilder;
  limit: () => SelectBuilder;
  getSQL: () => unknown;
  then: <TResult1 = unknown, TResult2 = never>(
    onFulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>;
};

const mocks = vi.hoisted(() => {
  const selectQueue: unknown[] = [];
  const deleteReturningQueue: unknown[] = [];
  const updateCalls: UpdateDescriptor[] = [];
  const afterCallbacks: Array<() => unknown> = [];

  const makeSelectBuilder = (): SelectBuilder => {
    const builder: SelectBuilder = {
      from: () => builder,
      innerJoin: () => builder,
      leftJoin: () => builder,
      where: () => builder,
      orderBy: () => builder,
      groupBy: () => builder,
      limit: () => builder,
      getSQL: () => "mock_subquery",
      then: (onFulfilled, onRejected) => {
        const next = selectQueue.shift() ?? [];
        return Promise.resolve(next).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };

  const makeInsertBuilder = (table: unknown): InsertDescriptor => {
    const desc: InsertDescriptor = {
      kind: "insert",
      table,
      values(data: unknown) {
        desc.valuesData = data;
        return desc;
      },
      onConflictDoUpdate(config: unknown) {
        desc.conflictData = config;
        return desc;
      },
    };
    return desc;
  };

  const makeUpdateBuilder = (table: unknown): UpdateDescriptor => {
    const desc: UpdateDescriptor = {
      kind: "update",
      table,
      set(data: unknown) {
        desc.setData = data;
        return desc;
      },
      where() {
        return desc;
      },
      then(onFulfilled, onRejected) {
        updateCalls.push(desc);
        return Promise.resolve(undefined).then(onFulfilled, onRejected);
      },
    };
    return desc;
  };

  const makeDeleteBuilder = (table: unknown): DeleteDescriptor => {
    const desc: DeleteDescriptor = {
      kind: "delete",
      table,
      where(arg: unknown) {
        desc.whereArg = arg;
        return desc;
      },
      returning() {
        return desc;
      },
      then(onFulfilled, onRejected) {
        const next = deleteReturningQueue.shift() ?? [];
        return Promise.resolve(next).then(onFulfilled, onRejected);
      },
    };
    return desc;
  };

  return {
    selectQueue,
    deleteReturningQueue,
    updateCalls,
    afterCallbacks,
    getSessionFaculty: vi.fn(),
    revalidatePath: vi.fn(),
    after: vi.fn((cb: () => unknown) => {
      afterCallbacks.push(cb);
    }),
    notifyNewAssignment: vi.fn(),
    notifyStatusMarked: vi.fn(),
    select: vi.fn(() => makeSelectBuilder()),
    insert: vi.fn((table: unknown) => makeInsertBuilder(table)),
    update: vi.fn((table: unknown) => makeUpdateBuilder(table)),
    delete: vi.fn((table: unknown) => makeDeleteBuilder(table)),
    batch: vi.fn(async (ops: unknown[]) => ops.map(() => [])),
    reset: () => {
      selectQueue.length = 0;
      deleteReturningQueue.length = 0;
      updateCalls.length = 0;
      afterCallbacks.length = 0;
    },
  };
});

vi.mock("server-only", () => ({}));

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mocks.revalidatePath(...args),
}));

vi.mock("next/server", () => ({
  after: (cb: () => unknown) => mocks.after(cb),
}));

vi.mock("@/lib/auth/faculty", () => ({
  getSessionFaculty: () => mocks.getSessionFaculty(),
  canTeach: (
    f: Pick<SessionFaculty, "teaching">,
    subjectId: string,
    divisionId: string,
  ): boolean =>
    f.teaching.some((cls) => cls.subjectId === subjectId && cls.divisionId === divisionId),
}));

vi.mock("@/lib/db", () => ({
  db: {
    select: () => mocks.select(),
    insert: (table: unknown) => mocks.insert(table),
    update: (table: unknown) => mocks.update(table),
    delete: (table: unknown) => mocks.delete(table),
    batch: (ops: unknown[]) => mocks.batch(ops),
  },
}));

vi.mock("@/lib/db/queries/faculty/shared", async () => {
  const { sql } = await import("drizzle-orm");
  const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
  return {
    takesSubject: () => sql`true`,
    istToDate: (date: string, time: string): Date => {
      const [y, m, d] = date.split("-").map(Number);
      const [hh, mm] = time.split(":").map(Number);
      return new Date(Date.UTC(y, m - 1, d, hh, mm) - istOffsetMs);
    },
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

vi.mock("@/lib/push/reminders", () => ({
  notifyNewAssignment: (assignmentId: string) => mocks.notifyNewAssignment(assignmentId),
  notifyStatusMarked: (assignmentId: string, studentId: string) =>
    mocks.notifyStatusMarked(assignmentId, studentId),
}));

const USER_ID = "10000000-0000-4000-8000-000000000001";
const SUBJ_CN = "20000000-0000-4000-8000-000000000001";
const SUBJ_OS = "20000000-0000-4000-8000-000000000002";
const DIV_CSIT1 = "30000000-0000-4000-8000-000000000001";
const DIV_CSIT2 = "30000000-0000-4000-8000-000000000002";
const DIV_CY = "30000000-0000-4000-8000-000000000003";
const ASGN_1 = "40000000-0000-4000-8000-000000000001";
const UNIT_1 = "50000000-0000-4000-8000-000000000001";
const STU_1 = "60000000-0000-4000-8000-000000000001";
const STU_2 = "60000000-0000-4000-8000-000000000002";
const STU_3 = "60000000-0000-4000-8000-000000000003";
const STU_4 = "60000000-0000-4000-8000-000000000004";
const STU_5 = "60000000-0000-4000-8000-000000000005";
const STU_6 = "60000000-0000-4000-8000-000000000006";
const STU_7 = "60000000-0000-4000-8000-000000000007";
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

function makeFaculty(teaching: FacultyClassRef[] = [CN_CSIT1, CN_CSIT2]): SessionFaculty {
  return {
    userId: USER_ID,
    name: "Prof. Sharma",
    email: "sharma@college.edu",
    teaching,
  };
}

async function flushAfterCallbacks(): Promise<void> {
  while (mocks.afterCallbacks.length > 0) {
    const cb = mocks.afterCallbacks.shift();
    if (cb) {
      await cb();
    }
  }
}

describe("facultyAssignments server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reset();
    mocks.batch.mockImplementation(async (ops: unknown[]) => ops.map(() => []));
  });

  describe("authentication refusals", () => {
    it("refuses all actions when there is no faculty session", async () => {
      mocks.getSessionFaculty.mockResolvedValue(null);

      const expected = {
        ok: false,
        error: { code: "UNAUTHORIZED", message: "Please sign in again." },
      };

      expect(
        await createAssignment({
          subjectId: SUBJ_CN,
          divisionIds: [DIV_CSIT1],
          unitId: null,
          title: "TCP Assignment",
          description: "",
          dueDate: "2099-12-24",
          dueTime: "17:00",
          maxMarks: 20,
        }),
      ).toEqual(expected);

      expect(
        await updateAssignment({
          id: ASGN_1,
          unitId: null,
          title: "TCP Assignment",
          description: "",
          dueDate: "2099-12-24",
          dueTime: "17:00",
          maxMarks: 20,
        }),
      ).toEqual(expected);

      expect(await deleteAssignment(ASGN_1)).toEqual(expected);

      expect(
        await saveMarks({
          assignmentId: ASGN_1,
          marks: [{ studentId: STU_1, status: "submitted", marks: 15, remark: null }],
        }),
      ).toEqual(expected);

      expect(mocks.batch).not.toHaveBeenCalled();
    });
  });

  describe("createAssignment", () => {
    it("refuses when class is not taught or one of two divisions is not taught", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));

      const untaughtSubject = await createAssignment({
        subjectId: SUBJ_OS,
        divisionIds: [DIV_CSIT1],
        unitId: null,
        title: "OS Lab 1",
        description: "",
        dueDate: "2099-12-24",
        dueTime: "17:00",
        maxMarks: 10,
      });
      expect(untaughtSubject).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });

      const oneOfTwo = await createAssignment({
        subjectId: SUBJ_CN,
        divisionIds: [DIV_CSIT1, DIV_CSIT2],
        unitId: null,
        title: "CN Lab 1",
        description: "",
        dueDate: "2099-12-24",
        dueTime: "17:00",
        maxMarks: 10,
      });
      expect(oneOfTwo).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mocks.batch).not.toHaveBeenCalled();
    });

    it("refuses past due date and invalid calendar dates", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));

      const past = await createAssignment({
        subjectId: SUBJ_CN,
        divisionIds: [DIV_CSIT1],
        unitId: null,
        title: "Past Due Task",
        description: "",
        dueDate: "2020-01-01",
        dueTime: "10:00",
        maxMarks: 10,
      });
      expect(past.ok).toBe(false);
      if (!past.ok) {
        expect(past.error.code).toBe("INVALID_INPUT");
      }

      const invalidDate = await createAssignment({
        subjectId: SUBJ_CN,
        divisionIds: [DIV_CSIT1],
        unitId: null,
        title: "Feb 30 Task",
        description: "",
        dueDate: "2099-02-30",
        dueTime: "10:00",
        maxMarks: 10,
      });
      expect(invalidDate.ok).toBe(false);
      if (!invalidDate.ok) {
        expect(invalidDate.error.code).toBe("INVALID_INPUT");
      }

      expect(mocks.batch).not.toHaveBeenCalled();
    });

    it("creates assignment for two divisions in ONE db.batch and still returns ok if push fails", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1, CN_CSIT2]));
      mocks.selectQueue.push([{ id: UNIT_1 }]); // unit belongs to subject
      mocks.notifyNewAssignment.mockRejectedValueOnce(new Error("Push service down"));
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await createAssignment({
        subjectId: SUBJ_CN,
        divisionIds: [DIV_CSIT1, DIV_CSIT2],
        unitId: UNIT_1,
        title: "Wireshark Analysis",
        description: "Capture HTTP traffic.",
        dueDate: "2099-12-24",
        dueTime: "17:00",
        maxMarks: 25,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) {
        return;
      }

      expect(res.data.id).toMatch(/^[0-9a-f-]{36}$/i);
      expect(mocks.batch).toHaveBeenCalledTimes(1);

      const batchArg = mocks.batch.mock.calls[0][0] as InsertDescriptor[];
      expect(batchArg).toHaveLength(2);
      expect(batchArg[0].valuesData).toMatchObject({
        id: res.data.id,
        subjectId: SUBJ_CN,
        unitId: UNIT_1,
        title: "Wireshark Analysis",
        maxMarks: 25,
        createdBy: USER_ID,
      });
      expect(batchArg[1].valuesData).toHaveLength(2);
      expect(batchArg[1].valuesData).toEqual([
        expect.objectContaining({ assignmentId: res.data.id, divisionId: DIV_CSIT1 }),
        expect.objectContaining({ assignmentId: res.data.id, divisionId: DIV_CSIT2 }),
      ]);

      expect(mocks.revalidatePath).toHaveBeenCalledWith("/assignments");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/home");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/faculty", "layout");

      // Push runs inside after() and swallows/logs failure
      await expect(flushAfterCallbacks()).resolves.toBeUndefined();
      expect(mocks.notifyNewAssignment).toHaveBeenCalledWith(res.data.id);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe("updateAssignment", () => {
    it("refuses when !canEdit (one of two divisions not taught)", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push(
        [
          {
            id: ASGN_1,
            subjectId: SUBJ_CN,
            dueAt: new Date("2099-12-24T11:30:00.000Z"),
            divisionId: DIV_CSIT1,
          },
          {
            id: ASGN_1,
            subjectId: SUBJ_CN,
            dueAt: new Date("2099-12-24T11:30:00.000Z"),
            divisionId: DIV_CSIT2,
          },
        ],
        [{ maxGiven: null }],
      );

      const res = await updateAssignment({
        id: ASGN_1,
        unitId: null,
        title: "Updated Title",
        description: "",
        dueDate: "2099-12-24",
        dueTime: "17:00",
        maxMarks: 20,
      });

      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mocks.updateCalls).toHaveLength(0);
    });

    it("refuses MARKS_ABOVE_MAX when lowering maxMarks below highest mark or removing maxMarks", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));

      // Case 1: lowering maxMarks below highest existing mark (18)
      mocks.selectQueue.push(
        [
          {
            id: ASGN_1,
            subjectId: SUBJ_CN,
            dueAt: new Date("2020-01-10T11:30:00.000Z"),
            divisionId: DIV_CSIT1,
          },
        ],
        [{ maxGiven: 18 }],
      );

      const lowered = await updateAssignment({
        id: ASGN_1,
        unitId: null,
        title: "Updated Title",
        description: "",
        dueDate: "2020-01-10",
        dueTime: "17:00", // unchanged past due time
        maxMarks: 15,
      });

      expect(lowered.ok).toBe(false);
      if (!lowered.ok) {
        expect(lowered.error.code).toBe("MARKS_ABOVE_MAX");
        expect(lowered.error.message).toContain("18");
      }

      // Case 2: removing maxMarks while marks exist
      mocks.selectQueue.push(
        [
          {
            id: ASGN_1,
            subjectId: SUBJ_CN,
            dueAt: new Date("2020-01-10T11:30:00.000Z"),
            divisionId: DIV_CSIT1,
          },
        ],
        [{ maxGiven: 18 }],
      );

      const removed = await updateAssignment({
        id: ASGN_1,
        unitId: null,
        title: "Updated Title",
        description: "",
        dueDate: "2020-01-10",
        dueTime: "17:00",
        maxMarks: null,
      });

      expect(removed.ok).toBe(false);
      if (!removed.ok) {
        expect(removed.error.code).toBe("MARKS_ABOVE_MAX");
        expect(removed.error.message).toContain("18");
      }
      expect(mocks.updateCalls).toHaveLength(0);
    });

    it("allows unchanged past due date, but rejects a changed past due date", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));

      // Changed past due date -> rejected
      mocks.selectQueue.push(
        [
          {
            id: ASGN_1,
            subjectId: SUBJ_CN,
            dueAt: new Date("2020-01-10T11:30:00.000Z"), // 2020-01-10 17:00 IST
            divisionId: DIV_CSIT1,
          },
        ],
        [{ maxGiven: null }],
      );

      const changedPast = await updateAssignment({
        id: ASGN_1,
        unitId: null,
        title: "Updated Title",
        description: "",
        dueDate: "2020-01-11",
        dueTime: "17:00",
        maxMarks: 20,
      });
      expect(changedPast.ok).toBe(false);
      if (!changedPast.ok) {
        expect(changedPast.error.code).toBe("INVALID_INPUT");
      }

      // Unchanged past due date -> allowed
      mocks.selectQueue.push(
        [
          {
            id: ASGN_1,
            subjectId: SUBJ_CN,
            dueAt: new Date("2020-01-10T11:30:00.000Z"),
            divisionId: DIV_CSIT1,
          },
        ],
        [{ maxGiven: 15 }],
      );

      const unchangedPast = await updateAssignment({
        id: ASGN_1,
        unitId: null,
        title: "Updated Title",
        description: "Updated notes",
        dueDate: "2020-01-10",
        dueTime: "17:00",
        maxMarks: 15,
      });
      expect(unchangedPast).toEqual({ ok: true, data: null });
      expect(mocks.updateCalls).toHaveLength(1);
    });
  });

  describe("deleteAssignment", () => {
    it("refuses when class is not taught or !canEdit", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push([
        { id: ASGN_1, subjectId: SUBJ_CN, divisionId: DIV_CSIT1 },
        { id: ASGN_1, subjectId: SUBJ_CN, divisionId: DIV_CY },
      ]);

      const res = await deleteAssignment(ASGN_1);
      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mocks.delete).not.toHaveBeenCalled();
    });

    it("refuses with HAS_MARKS when conditional delete affects 0 rows", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push([{ id: ASGN_1, subjectId: SUBJ_CN, divisionId: DIV_CSIT1 }]);
      mocks.deleteReturningQueue.push([]); // NOT EXISTS marks prevented deletion

      const res = await deleteAssignment(ASGN_1);
      expect(res).toEqual({
        ok: false,
        error: {
          code: "HAS_MARKS",
          message: "Some students are already marked. Clear their marks first.",
        },
      });
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    });

    it("deletes cleanly when no marks exist", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push([{ id: ASGN_1, subjectId: SUBJ_CN, divisionId: DIV_CSIT1 }]);
      mocks.deleteReturningQueue.push([{ id: ASGN_1 }]);

      const res = await deleteAssignment(ASGN_1);
      expect(res).toEqual({ ok: true, data: null });
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/assignments");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/home");
      expect(mocks.revalidatePath).toHaveBeenCalledWith("/faculty", "layout");
    });
  });

  describe("saveMarks", () => {
    it("refuses when assignment class is not taught", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push(
        [{ id: ASGN_1, subjectId: SUBJ_CN, maxMarks: 20, divisionId: DIV_CY }],
        [],
      );

      const res = await saveMarks({
        assignmentId: ASGN_1,
        marks: [{ studentId: STU_1, status: "submitted", marks: 15, remark: null }],
      });
      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mocks.batch).not.toHaveBeenCalled();
    });

    it("refuses the entire call with NOT_YOUR_CLASS if any student is outside the roster", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push(
        [{ id: ASGN_1, subjectId: SUBJ_CN, maxMarks: 20, divisionId: DIV_CSIT1 }],
        [{ studentId: STU_1, status: null, marks: null, remark: null }], // STU_OUTSIDE missing
      );

      const res = await saveMarks({
        assignmentId: ASGN_1,
        marks: [
          { studentId: STU_1, status: "submitted", marks: 18, remark: null },
          { studentId: STU_OUTSIDE, status: "submitted", marks: 12, remark: null },
        ],
      });
      expect(res).toEqual({
        ok: false,
        error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
      });
      expect(mocks.batch).not.toHaveBeenCalled();
    });

    it("refuses marks above maxMarks and marks when assignment has no maxMarks", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));

      // Above max
      mocks.selectQueue.push(
        [{ id: ASGN_1, subjectId: SUBJ_CN, maxMarks: 20, divisionId: DIV_CSIT1 }],
        [{ studentId: STU_1, status: null, marks: null, remark: null }],
      );
      const aboveMax = await saveMarks({
        assignmentId: ASGN_1,
        marks: [{ studentId: STU_1, status: "submitted", marks: 25, remark: null }],
      });
      expect(aboveMax.ok).toBe(false);
      if (!aboveMax.ok) {
        expect(aboveMax.error.code).toBe("INVALID_INPUT");
      }

      // Marks without maxMarks
      mocks.selectQueue.push(
        [{ id: ASGN_1, subjectId: SUBJ_CN, maxMarks: null, divisionId: DIV_CSIT1 }],
        [{ studentId: STU_1, status: null, marks: null, remark: null }],
      );
      const withoutMax = await saveMarks({
        assignmentId: ASGN_1,
        marks: [{ studentId: STU_1, status: "late", marks: 10, remark: null }],
      });
      expect(withoutMax.ok).toBe(false);
      if (!withoutMax.ok) {
        expect(withoutMax.error.code).toBe("INVALID_INPUT");
      }

      expect(mocks.batch).not.toHaveBeenCalled();
    });

    it("drops marks on not_submitted, clears null status in the same batch, skips unchanged, and survives push failures", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      mocks.selectQueue.push(
        [{ id: ASGN_1, subjectId: SUBJ_CN, maxMarks: 20, divisionId: DIV_CSIT1 }],
        [
          { studentId: STU_1, status: null, marks: null, remark: null },
          { studentId: STU_2, status: "submitted", marks: 16, remark: "Ok" },
          { studentId: STU_3, status: "late", marks: 10, remark: "Late" },
        ],
      );
      mocks.notifyStatusMarked.mockRejectedValueOnce(new Error("Push failed"));
      const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await saveMarks({
        assignmentId: ASGN_1,
        marks: [
          // not_submitted must drop marks to null and empty remark to null
          { studentId: STU_1, status: "not_submitted", marks: 12, remark: "   " },
          // clear removes STU_2
          { studentId: STU_2, status: null, marks: null, remark: null },
          // STU_3 unchanged -> skipped
          { studentId: STU_3, status: "late", marks: 10, remark: "Late" },
        ],
      });

      expect(res).toEqual({ ok: true, data: { saved: 2 } });
      expect(mocks.batch).toHaveBeenCalledTimes(1);

      const batchOps = mocks.batch.mock.calls[0][0] as Array<InsertDescriptor | DeleteDescriptor>;
      expect(batchOps).toHaveLength(2);
      expect(batchOps[0].kind).toBe("insert");
      expect((batchOps[0] as InsertDescriptor).valuesData).toEqual([
        expect.objectContaining({
          assignmentId: ASGN_1,
          studentId: STU_1,
          status: "not_submitted",
          marks: null,
          remark: null,
          markedBy: USER_ID,
        }),
      ]);
      expect(batchOps[1].kind).toBe("delete");

      await expect(flushAfterCallbacks()).resolves.toBeUndefined();
      // Only STU_1 had status/marks changed (STU_2 was cleared, STU_3 unchanged)
      expect(mocks.notifyStatusMarked).toHaveBeenCalledTimes(1);
      expect(mocks.notifyStatusMarked).toHaveBeenCalledWith(ASGN_1, STU_1);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });

    it("dispatches status push notifications in parallel groups of at most 5", async () => {
      mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
      const studentIds = [STU_1, STU_2, STU_3, STU_4, STU_5, STU_6, STU_7];
      mocks.selectQueue.push(
        [{ id: ASGN_1, subjectId: SUBJ_CN, maxMarks: 20, divisionId: DIV_CSIT1 }],
        studentIds.map((studentId) => ({
          studentId,
          status: null,
          marks: null,
          remark: null,
        })),
      );

      let inFlight = 0;
      let maxInFlight = 0;
      mocks.notifyStatusMarked.mockImplementation(async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await Promise.resolve();
        inFlight -= 1;
        return { sent: 1, failed: 0 };
      });

      const res = await saveMarks({
        assignmentId: ASGN_1,
        marks: studentIds.map((studentId) => ({
          studentId,
          status: "submitted" as const,
          marks: 18,
          remark: null,
        })),
      });

      expect(res).toEqual({ ok: true, data: { saved: 7 } });
      await flushAfterCallbacks();
      expect(mocks.notifyStatusMarked).toHaveBeenCalledTimes(7);
      expect(maxInFlight).toBe(5);
    });
  });
});
