import { describe, expect, it } from "vitest";
import type { MarkingData, MarkingStudent } from "@/components/faculty/types";
import {
  buildDirtyPayload,
  chunkSavePayload,
  computeMarkingStats,
  countUnsavedChanges,
  createInitialMarkingState,
  findFirstMarksErrorStudentId,
  findNextUnmarkedStudentId,
  getEffectiveRow,
  getVisibleStudents,
  markingReducer,
  rankStudentMatch,
  splitEnrollmentNo,
  validateMarksText,
} from "./state";

function makeStudent(overrides: Partial<MarkingStudent> & { studentId: string }): MarkingStudent {
  return {
    fullName: "Aarav Sharma",
    enrollmentNo: "0827CS231001",
    divisionId: "div-1",
    divisionName: "CSIT-1",
    status: null,
    marks: null,
    remark: null,
    ...overrides,
  };
}

function makeData(students: MarkingStudent[], maxMarks: number | null = 20): MarkingData {
  return {
    now: "2026-12-23T10:00:00+05:30",
    assignment: {
      id: "asgn-1",
      title: "CPU Scheduling Lab",
      description: "Implement FCFS and SJF in C.",
      averageMarks: null,
      marksCount: 0,
      subjectId: "sub-os",
      subjectCode: "CSIT-502",
      subjectName: "Operating Systems",
      subjectShort: "OS",
      colorIndex: 1,
      unitLabel: "2 · Process scheduling",
      dueAt: "2026-12-22T17:00:00+05:30",
      maxMarks,
      divisions: [
        { id: "div-1", name: "CSIT-1" },
        { id: "div-2", name: "CSIT-2" },
      ],
      studentCount: students.length,
      submitted: students.filter((s) => s.status === "submitted").length,
      late: students.filter((s) => s.status === "late").length,
      notSubmitted: students.filter((s) => s.status === "not_submitted").length,
      marked: students.filter((s) => s.status !== null).length,
      state: "to_mark",
      canEdit: true,
    },
    students,
  };
}

describe("marking state reducer and selectors", () => {
  describe("suffix match ranking", () => {
    const students = [
      makeStudent({ studentId: "s-310", fullName: "Riya Verma", enrollmentNo: "0827CS231310" }),
      makeStudent({ studentId: "s-131", fullName: "Kabir Mehta", enrollmentNo: "0827CS231131" }),
      makeStudent({ studentId: "s-031", fullName: "Diya Patel", enrollmentNo: "0827CS231031" }),
      makeStudent({ studentId: "s-013", fullName: "Aarav Joshi", enrollmentNo: "0827CS231013" }),
      makeStudent({ studentId: "s-003", fullName: "Neha Kulkarni", enrollmentNo: "0827CS231003" }),
    ];

    it("ranks exact roll suffix (...031) before broader suffix (...131) before substring (...310)", () => {
      const initial = createInitialMarkingState(makeData(students));
      const state = markingReducer(initial, { type: "SET_QUERY", query: "31" });
      const visible = getVisibleStudents(state);

      expect(visible.map((s) => s.studentId)).toEqual(["s-031", "s-131", "s-310"]);
      expect(state.activeStudentId).toBe("s-031");
    });

    it("ranks single-digit exact roll (...003) before suffix (...013) before substring", () => {
      const initial = createInitialMarkingState(makeData(students));
      const state = markingReducer(initial, { type: "SET_QUERY", query: "3" });
      const visible = getVisibleStudents(state);

      expect(visible[0]?.studentId).toBe("s-003");
      expect(visible[1]?.studentId).toBe("s-013");
      expect(state.activeStudentId).toBe("s-003");
    });

    it("matches 1–3 digit queries only inside the last 3 characters, ignoring shared prefixes", () => {
      const cohort = [
        makeStudent({ studentId: "s-001", fullName: "Aarav Sharma", enrollmentNo: "0827CI241001" }),
        makeStudent({ studentId: "s-024", fullName: "Diya Patel", enrollmentNo: "0827CI241024" }),
        makeStudent({ studentId: "s-124", fullName: "Kabir Mehta", enrollmentNo: "0827CI241124" }),
      ];
      const initial = createInitialMarkingState(makeData(cohort));
      const state = markingReducer(initial, { type: "SET_QUERY", query: "24" });
      const visible = getVisibleStudents(state);

      expect(visible.map((s) => s.studentId)).toEqual(["s-024", "s-124"]);
      expect(state.activeStudentId).toBe("s-024");
    });

    it("matches letters against any part of the name with start-of-name/word prioritized", () => {
      const nameStudents = [
        makeStudent({ studentId: "s-sub", fullName: "Aarav Deshmukh", enrollmentNo: "23CSIT001" }),
        makeStudent({ studentId: "s-word", fullName: "Kiran Sharma", enrollmentNo: "23CSIT002" }),
        makeStudent({ studentId: "s-start", fullName: "Shreya Nair", enrollmentNo: "23CSIT003" }),
      ];
      const initial = createInitialMarkingState(makeData(nameStudents));
      const state = markingReducer(initial, { type: "SET_QUERY", query: "sh" });

      expect(getVisibleStudents(state).map((s) => s.studentId)).toEqual([
        "s-start",
        "s-word",
        "s-sub",
      ]);
      expect(state.activeStudentId).toBe("s-start");
    });

    it("returns null rank and empty list when no student matches", () => {
      expect(rankStudentMatch(students[0]!, "99")).toBeNull();
      const initial = createInitialMarkingState(makeData(students));
      const state = markingReducer(initial, { type: "SET_QUERY", query: "99" });

      expect(getVisibleStudents(state)).toEqual([]);
      expect(state.activeStudentId).toBeNull();
    });

    it("splits enrollment number into muted prefix and last 3 ink digits", () => {
      expect(splitEnrollmentNo("0827CS231031")).toEqual({ prefix: "0827CS231", suffix: "031" });
      expect(splitEnrollmentNo("031")).toEqual({ prefix: "", suffix: "031" });
    });
  });

  describe("draft disappears when reverted", () => {
    it("removes draft when status and marks return to server values", () => {
      const students = [
        makeStudent({
          studentId: "s-1",
          status: "submitted",
          marks: 16,
          remark: "Neat diagrams",
        }),
        makeStudent({ studentId: "s-2", status: null, marks: null, remark: null }),
      ];
      let state = createInitialMarkingState(makeData(students));

      state = markingReducer(state, { type: "SET_STATUS", studentId: "s-1", status: "late" });
      expect(countUnsavedChanges(state)).toBe(1);

      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "s-1",
        status: "submitted",
      });
      expect(countUnsavedChanges(state)).toBe(0);
      expect(state.drafts["s-1"]).toBeUndefined();

      state = markingReducer(state, { type: "SET_MARKS", studentId: "s-1", raw: "18" });
      expect(countUnsavedChanges(state)).toBe(1);
      state = markingReducer(state, { type: "SET_MARKS", studentId: "s-1", raw: "16" });
      expect(countUnsavedChanges(state)).toBe(0);

      // Unmarked student marked then cleared back to null also disappears.
      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "s-2",
        status: "submitted",
      });
      expect(countUnsavedChanges(state)).toBe(1);
      state = markingReducer(state, { type: "SET_STATUS", studentId: "s-2", status: null });
      expect(countUnsavedChanges(state)).toBe(0);
    });

    it("removes draft when remark is edited and then reverted or trimmed back to server value", () => {
      const students = [
        makeStudent({ studentId: "s-1", status: "submitted", marks: 14, remark: "Good" }),
      ];
      let state = createInitialMarkingState(makeData(students));

      state = markingReducer(state, {
        type: "SET_REMARK",
        studentId: "s-1",
        remark: "Good work",
      });
      expect(countUnsavedChanges(state)).toBe(1);

      state = markingReducer(state, { type: "SET_REMARK", studentId: "s-1", remark: "Good " });
      state = markingReducer(state, { type: "TRIM_REMARK", studentId: "s-1" });
      expect(countUnsavedChanges(state)).toBe(0);
    });
  });

  describe("fill-the-rest respects division filter and existing marks", () => {
    it("marks only unmarked students in the active division filter and leaves existing marks intact", () => {
      const students = [
        makeStudent({
          studentId: "d1-done",
          divisionId: "div-1",
          divisionName: "CSIT-1",
          status: "late",
          marks: 12,
        }),
        makeStudent({
          studentId: "d1-open",
          divisionId: "div-1",
          divisionName: "CSIT-1",
          status: null,
        }),
        makeStudent({
          studentId: "d2-open",
          divisionId: "div-2",
          divisionName: "CSIT-2",
          status: null,
        }),
        makeStudent({
          studentId: "d2-draft-not-sub",
          divisionId: "div-2",
          divisionName: "CSIT-2",
          status: null,
        }),
      ];

      let state = createInitialMarkingState(makeData(students));
      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "d2-draft-not-sub",
        status: "not_submitted",
      });
      state = markingReducer(state, { type: "SET_DIVISION_FILTER", divisionId: "div-1" });
      state = markingReducer(state, { type: "FILL_REMAINING_SUBMITTED" });

      expect(state.drafts["d1-open"]?.status).toBe("submitted");
      expect(state.drafts["d1-done"]).toBeUndefined();
      expect(state.drafts["d2-open"]).toBeUndefined();
      expect(state.drafts["d2-draft-not-sub"]?.status).toBe("not_submitted");

      // Discard undoes the fill-the-rest cleanly.
      state = markingReducer(state, { type: "DISCARD_ALL" });
      expect(countUnsavedChanges(state)).toBe(0);
    });
  });

  describe("N clears marks", () => {
    it("clears entered marks when switching a student to not_submitted while keeping remark", () => {
      const students = [
        makeStudent({
          studentId: "s-1",
          status: "submitted",
          marks: 17,
          remark: "Medical note",
        }),
      ];
      let state = createInitialMarkingState(makeData(students));
      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "s-1",
        status: "not_submitted",
      });

      const effective = getEffectiveRow(students[0]!, state.drafts["s-1"], 20);
      expect(effective.status).toBe("not_submitted");
      expect(effective.marksText).toBe("");
      expect(effective.marks).toBeNull();
      expect(effective.remark).toBe("Medical note");

      const payload = buildDirtyPayload(state);
      expect(payload).toEqual([
        { studentId: "s-1", status: "not_submitted", marks: null, remark: "Medical note" },
      ]);
    });
  });

  describe("digit on empty row", () => {
    it("sets status to submitted and starts marks with that digit on an unmarked row", () => {
      const students = [
        makeStudent({ studentId: "s-empty", status: null }),
        makeStudent({ studentId: "s-late", status: "late", marks: null }),
        makeStudent({ studentId: "s-not-sub", status: "not_submitted" }),
      ];
      let state = createInitialMarkingState(makeData(students, 20));

      state = markingReducer(state, {
        type: "APPLY_DIGIT_SHORTCUT",
        studentId: "s-empty",
        digit: "1",
      });
      const emptyEff = getEffectiveRow(students[0]!, state.drafts["s-empty"], 20);
      expect(emptyEff.status).toBe("submitted");
      expect(emptyEff.marksText).toBe("1");
      expect(emptyEff.marks).toBe(1);

      // Existing Late stays Late when starting marks with a digit.
      state = markingReducer(state, {
        type: "APPLY_DIGIT_SHORTCUT",
        studentId: "s-late",
        digit: "9",
      });
      const lateEff = getEffectiveRow(students[1]!, state.drafts["s-late"], 20);
      expect(lateEff.status).toBe("late");
      expect(lateEff.marksText).toBe("9");

      // Not submitted ignores digit shortcuts.
      state = markingReducer(state, {
        type: "APPLY_DIGIT_SHORTCUT",
        studentId: "s-not-sub",
        digit: "5",
      });
      expect(state.drafts["s-not-sub"]).toBeUndefined();
    });

    it("does nothing when the assignment has no maxMarks", () => {
      const students = [makeStudent({ studentId: "s-empty", status: null })];
      const initial = createInitialMarkingState(makeData(students, null));
      const next = markingReducer(initial, {
        type: "APPLY_DIGIT_SHORTCUT",
        studentId: "s-empty",
        digit: "8",
      });
      expect(next).toBe(initial);
    });
  });

  describe("next-unmarked order and finish paper", () => {
    const students = [
      makeStudent({ studentId: "s-1", status: "submitted" }),
      makeStudent({ studentId: "s-2", status: null }),
      makeStudent({ studentId: "s-3", status: "late" }),
      makeStudent({ studentId: "s-4", status: null }),
      makeStudent({ studentId: "s-5", status: null }),
    ];

    it("skips marked rows forward and wraps around to earlier unmarked rows", () => {
      const state = createInitialMarkingState(makeData(students));
      const ids = students.map((s) => s.studentId);

      expect(findNextUnmarkedStudentId(ids, "s-2", state)).toBe("s-4");
      expect(findNextUnmarkedStudentId(ids, "s-4", state)).toBe("s-5");
      expect(findNextUnmarkedStudentId(ids, "s-5", state)).toBe("s-2");
    });

    it("returns null when all visible students are marked", () => {
      const allMarked = students.map((s) => ({ ...s, status: "submitted" as const }));
      const state = createInitialMarkingState(makeData(allMarked));
      expect(
        findNextUnmarkedStudentId(
          allMarked.map((s) => s.studentId),
          "s-1",
          state,
        ),
      ).toBeNull();
    });

    it("clears the Find query when finishing a paper reached from the find box", () => {
      let state = createInitialMarkingState(makeData(students));
      state = markingReducer(state, { type: "SET_QUERY", query: "001" });
      state = markingReducer(state, {
        type: "SET_ACTIVE",
        studentId: "s-2",
        reachedFromFind: true,
      });
      state = markingReducer(state, { type: "FINISH_PAPER" });

      expect(state.query).toBe("");
      expect(state.reachedFromFind).toBe(false);
    });

    it("advances to the next unmarked student when not reached from the find box", () => {
      let state = createInitialMarkingState(makeData(students));
      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "s-2",
        status: "submitted",
      });
      state = markingReducer(state, { type: "FINISH_PAPER" });

      expect(state.activeStudentId).toBe("s-4");
    });

    it("keeps position when moving to the next unmarked row under the Left filter", () => {
      let state = createInitialMarkingState(makeData(students));
      state = markingReducer(state, { type: "SET_STATUS_FILTER", filter: "left" });
      state = markingReducer(state, { type: "SET_ACTIVE", studentId: "s-4" });
      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "s-4",
        status: "submitted",
        pin: true,
      });
      expect(getVisibleStudents(state).map((s) => s.studentId)).toEqual(["s-2", "s-4", "s-5"]);

      state = markingReducer(state, { type: "FINISH_PAPER" });
      expect(state.activeStudentId).toBe("s-5");
      expect(getVisibleStudents(state).map((s) => s.studentId)).toEqual(["s-2", "s-5"]);
    });
  });

  describe("counts and average", () => {
    it("computes live status counts, papers left and class average from server + drafts", () => {
      const students = [
        makeStudent({
          studentId: "s-1",
          divisionId: "div-1",
          status: "submitted",
          marks: 18,
        }),
        makeStudent({
          studentId: "s-2",
          divisionId: "div-1",
          status: "late",
          marks: 10,
        }),
        makeStudent({
          studentId: "s-3",
          divisionId: "div-1",
          status: "not_submitted",
          marks: null,
        }),
        makeStudent({ studentId: "s-4", divisionId: "div-2", status: null, marks: null }),
      ];

      let state = createInitialMarkingState(makeData(students, 20));
      state = markingReducer(state, {
        type: "SET_STATUS",
        studentId: "s-4",
        status: "submitted",
      });
      state = markingReducer(state, { type: "SET_MARKS", studentId: "s-4", raw: "15" });

      const allStats = computeMarkingStats(state, "all");
      expect(allStats).toEqual({
        total: 4,
        submitted: 2,
        late: 1,
        notSubmitted: 1,
        marked: 4,
        left: 0,
        marksCount: 3,
        averageMarks: 14.3, // (18 + 10 + 15) / 3 = 14.333... -> 14.3
      });

      const div1Stats = computeMarkingStats(state, "div-1");
      expect(div1Stats).toEqual({
        total: 3,
        submitted: 1,
        late: 1,
        notSubmitted: 1,
        marked: 3,
        left: 0,
        marksCount: 2,
        averageMarks: 14,
      });
    });

    it("handles 0 students cleanly", () => {
      const state = createInitialMarkingState(makeData([], 20));
      expect(computeMarkingStats(state)).toEqual({
        total: 0,
        submitted: 0,
        late: 0,
        notSubmitted: 0,
        marked: 0,
        left: 0,
        marksCount: 0,
        averageMarks: null,
      });
    });
  });

  describe("above-max error and save batching", () => {
    it("flags marks above maxMarks with 'Max <N>' and reports the first offending student", () => {
      expect(validateMarksText("20", 20)).toEqual({ value: 20, error: null });
      expect(validateMarksText("0", 20)).toEqual({ value: 0, error: null });
      expect(validateMarksText("", 20)).toEqual({ value: null, error: null });
      expect(validateMarksText("21", 20)).toEqual({ value: 21, error: "Max 20" });

      const students = [
        makeStudent({ studentId: "s-1", status: "submitted", marks: 15 }),
        makeStudent({ studentId: "s-2", status: "submitted", marks: 10 }),
      ];
      let state = createInitialMarkingState(makeData(students, 20));
      state = markingReducer(state, { type: "SET_MARKS", studentId: "s-2", raw: "25" });

      expect(findFirstMarksErrorStudentId(state)).toBe("s-2");
      const eff = getEffectiveRow(students[1]!, state.drafts["s-2"], 20);
      expect(eff.marksError).toBe("Max 20");
      // Invalid marks are excluded from the class average until fixed.
      expect(computeMarkingStats(state).averageMarks).toBe(15);
    });

    it("chunks save payloads at 200 rows and merges only committed batches into serverRows", () => {
      const students = Array.from({ length: 205 }, (_, i) =>
        makeStudent({
          studentId: `s-${i + 1}`,
          enrollmentNo: `23CSIT${String(i + 1).padStart(3, "0")}`,
          status: null,
        }),
      );
      let state = createInitialMarkingState(makeData(students, 20));
      state = markingReducer(state, { type: "FILL_REMAINING_SUBMITTED" });

      const payload = buildDirtyPayload(state);
      const chunks = chunkSavePayload(payload);
      expect(chunks).toHaveLength(2);
      expect(chunks[0]).toHaveLength(200);
      expect(chunks[1]).toHaveLength(5);

      // Simulate batch 1 succeeding and batch 2 failing: first 200 commit, last 5 stay as drafts.
      state = markingReducer(state, { type: "COMMIT_SAVED_BATCH", savedRows: chunks[0]! });
      expect(countUnsavedChanges(state)).toBe(5);
      expect(state.serverRows[0]?.status).toBe("submitted");
      expect(state.serverRows[200]?.status).toBeNull();
      expect(state.drafts["s-201"]?.status).toBe("submitted");
    });
  });
});
