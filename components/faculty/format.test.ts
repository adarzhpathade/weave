import { describe, expect, it } from "vitest";
import { dueText, greetingName, papersText, splitTeacherName, studentsText } from "./format";

describe("faculty formatters", () => {
  describe("splitTeacherName", () => {
    it("splits honorific, first, last and initials", () => {
      expect(splitTeacherName("Prof. Meera Joshi")).toEqual({
        honorific: "Prof.",
        first: "Meera",
        last: "Joshi",
        initials: "MJ",
      });
    });

    it("handles all standard honorifics with or without dots and casing", () => {
      expect(splitTeacherName("Dr. Vikram Shah").honorific).toBe("Dr.");
      expect(splitTeacherName("dr Vikram Shah").honorific).toBe("Dr.");
      expect(splitTeacherName("Prof Meera Joshi").honorific).toBe("Prof.");
      expect(splitTeacherName("Mr. Arun Nair").honorific).toBe("Mr.");
      expect(splitTeacherName("Mrs. Kavita Rao").honorific).toBe("Mrs.");
      expect(splitTeacherName("Ms Neha Verma").honorific).toBe("Ms.");
    });

    it("handles multi-word surnames and builds initials from first and last name", () => {
      expect(splitTeacherName("Dr. Rajesh Kumar Patel")).toEqual({
        honorific: "Dr.",
        first: "Rajesh",
        last: "Kumar Patel",
        initials: "RP",
      });
    });

    it("handles names without an honorific", () => {
      expect(splitTeacherName("Meera Joshi")).toEqual({
        honorific: null,
        first: "Meera",
        last: "Joshi",
        initials: "MJ",
      });
    });

    it("handles one-word names with or without honorific", () => {
      expect(splitTeacherName("Meera")).toEqual({
        honorific: null,
        first: "Meera",
        last: "",
        initials: "M",
      });
      expect(splitTeacherName("Prof. Meera")).toEqual({
        honorific: "Prof.",
        first: "Meera",
        last: "",
        initials: "M",
      });
    });

    it("handles empty or whitespace input safely", () => {
      expect(splitTeacherName("   ")).toEqual({
        honorific: null,
        first: "",
        last: "",
        initials: "?",
      });
    });
  });

  describe("greetingName", () => {
    it("uses honorific + surname when both exist", () => {
      expect(greetingName("Prof. Meera Joshi")).toBe("Prof. Joshi");
      expect(greetingName("Dr. Rajesh Kumar Patel")).toBe("Dr. Patel");
    });

    it("falls back to honorific + first for single-word names", () => {
      expect(greetingName("Prof. Meera")).toBe("Prof. Meera");
    });

    it("uses first name when there is no honorific", () => {
      expect(greetingName("Meera Joshi")).toBe("Meera");
      expect(greetingName("Meera")).toBe("Meera");
    });
  });

  describe("papersText and studentsText", () => {
    it("pluralizes papers correctly", () => {
      expect(papersText(0)).toBe("0 papers");
      expect(papersText(1)).toBe("1 paper");
      expect(papersText(12)).toBe("12 papers");
      expect(papersText(-3)).toBe("0 papers");
    });

    it("pluralizes students correctly", () => {
      expect(studentsText(0)).toBe("0 students");
      expect(studentsText(1)).toBe("1 student");
      expect(studentsText(60)).toBe("60 students");
      expect(studentsText(-1)).toBe("0 students");
    });
  });

  describe("dueText", () => {
    // Wed, 23 Dec 2026 10:00 IST
    const now = "2026-12-23T10:00:00+05:30";

    it("shows time when due later today in IST", () => {
      expect(dueText("2026-12-23T17:00:00+05:30", now)).toBe("Due today, 5:00 pm");
    });

    it("shows time when due earlier today in IST", () => {
      expect(dueText("2026-12-23T09:00:00+05:30", now)).toBe("Was due today, 9:00 am");
    });

    it("shows weekday and date for future days in IST", () => {
      expect(dueText("2026-12-25T17:00:00+05:30", now)).toBe("Due Fri, 25 Dec");
    });

    it("shows 'Was due' with weekday and date for past days in IST", () => {
      expect(dueText("2026-12-22T17:00:00+05:30", now)).toBe("Was due Tue, 22 Dec");
    });

    it("respects IST midnight boundaries rather than UTC dates", () => {
      // 2026-12-23T18:00:00Z = 23:30 IST on Wed 23 Dec
      // 2026-12-23T19:00:00Z = 00:30 IST on Thu 24 Dec (same UTC day, next IST day)
      expect(dueText("2026-12-23T19:00:00Z", "2026-12-23T18:00:00Z")).toBe("Due Thu, 24 Dec");
    });
  });
});
