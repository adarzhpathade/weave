import { describe, expect, it } from "vitest";
import { assignments } from "@/lib/db/schema";
import { assignmentState, dateToIst, istToDate, takesSubject } from "./shared";

describe("faculty shared helpers", () => {
  describe("istToDate and dateToIst", () => {
    it("converts a typical IST date and time to UTC and back", () => {
      const utc = istToDate("2026-12-24", "17:00");
      expect(utc.toISOString()).toBe("2026-12-24T11:30:00.000Z");
      expect(dateToIst(utc)).toEqual({ date: "2026-12-24", time: "17:00" });
    });

    it("handles midnight (00:00) across year boundaries", () => {
      const newYearIst = istToDate("2026-01-01", "00:00");
      expect(newYearIst.toISOString()).toBe("2025-12-31T18:30:00.000Z");
      expect(dateToIst(newYearIst)).toEqual({ date: "2026-01-01", time: "00:00" });

      const nextYearIst = istToDate("2027-01-01", "00:00");
      expect(nextYearIst.toISOString()).toBe("2026-12-31T18:30:00.000Z");
      expect(dateToIst(nextYearIst)).toEqual({ date: "2027-01-01", time: "00:00" });

      const yearEndIst = istToDate("2026-12-31", "23:59");
      expect(yearEndIst.toISOString()).toBe("2026-12-31T18:29:00.000Z");
      expect(dateToIst(yearEndIst)).toEqual({ date: "2026-12-31", time: "23:59" });
    });

    it("handles month edges including non-leap and leap February", () => {
      const marchNonLeap = istToDate("2026-03-01", "00:00");
      expect(marchNonLeap.toISOString()).toBe("2026-02-28T18:30:00.000Z");
      expect(dateToIst(marchNonLeap)).toEqual({ date: "2026-03-01", time: "00:00" });

      const febLeap = istToDate("2028-02-29", "00:00");
      expect(febLeap.toISOString()).toBe("2028-02-28T18:30:00.000Z");
      expect(dateToIst(febLeap)).toEqual({ date: "2028-02-29", time: "00:00" });

      const marchLeap = istToDate("2028-03-01", "02:15");
      expect(marchLeap.toISOString()).toBe("2028-02-29T20:45:00.000Z");
      expect(dateToIst(marchLeap)).toEqual({ date: "2028-03-01", time: "02:15" });

      const beforeUtcMidnight = istToDate("2026-05-01", "05:29");
      expect(beforeUtcMidnight.toISOString()).toBe("2026-04-30T23:59:00.000Z");
      expect(dateToIst(beforeUtcMidnight)).toEqual({ date: "2026-05-01", time: "05:29" });

      const atUtcMidnight = istToDate("2026-05-01", "05:30");
      expect(atUtcMidnight.toISOString()).toBe("2026-05-01T00:00:00.000Z");
      expect(dateToIst(atUtcMidnight)).toEqual({ date: "2026-05-01", time: "05:30" });
    });

    it("rejects invalid dates and times", () => {
      expect(() => istToDate("2026-02-29", "10:00")).toThrow(RangeError);
      expect(() => istToDate("2026-04-31", "10:00")).toThrow(RangeError);
      expect(() => istToDate("2026-12-24", "24:00")).toThrow(RangeError);
      expect(() => istToDate("2026-12-24", "12:60")).toThrow(RangeError);
      expect(() => istToDate("not-a-date", "10:00")).toThrow(RangeError);
      expect(() => dateToIst(new Date("invalid"))).toThrow(RangeError);
    });
  });

  describe("assignmentState", () => {
    const now = new Date("2026-12-24T12:00:00.000Z");
    const past = new Date("2026-12-23T12:00:00.000Z");
    const future = new Date("2026-12-26T12:00:00.000Z");

    it("returns done when all students are marked and studentCount > 0", () => {
      expect(assignmentState({ dueAt: past, now, marked: 30, studentCount: 30 })).toBe("done");
      expect(assignmentState({ dueAt: future, now, marked: 30, studentCount: 30 })).toBe("done");
      expect(assignmentState({ dueAt: past, now, marked: 32, studentCount: 30 })).toBe("done");
    });

    it("returns open when due in the future and not all students are marked", () => {
      expect(assignmentState({ dueAt: future, now, marked: 0, studentCount: 30 })).toBe("open");
      expect(assignmentState({ dueAt: future, now, marked: 10, studentCount: 30 })).toBe("open");
    });

    it("returns to_mark when past due (or due now) and unmarked students remain", () => {
      expect(assignmentState({ dueAt: past, now, marked: 0, studentCount: 30 })).toBe("to_mark");
      expect(assignmentState({ dueAt: past, now, marked: 18, studentCount: 30 })).toBe("to_mark");
      expect(assignmentState({ dueAt: now, now, marked: 0, studentCount: 30 })).toBe("to_mark");
    });

    it("never marks an assignment with studentCount === 0 as done", () => {
      expect(assignmentState({ dueAt: future, now, marked: 0, studentCount: 0 })).toBe("open");
      expect(assignmentState({ dueAt: past, now, marked: 0, studentCount: 0 })).toBe("to_mark");
    });
  });

  describe("takesSubject", () => {
    it("builds a SQL expression for both a string UUID and a Drizzle column", () => {
      const fromString = takesSubject("11111111-1111-4111-8111-111111111111");
      const fromColumn = takesSubject(assignments.subjectId);

      expect(fromString.queryChunks.length).toBeGreaterThan(0);
      expect(fromColumn.queryChunks.length).toBeGreaterThan(0);
    });
  });
});
