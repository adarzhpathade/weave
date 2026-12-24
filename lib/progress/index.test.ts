import { describe, expect, it } from "vitest";
import {
  computeSemesterPercent,
  computeSubjectPercent,
  computeUnitPercent,
  computeUnitProgress,
  getProgressStatusBand,
  isTopicCovered,
  summarizeUnitQuizScopes,
} from "./index";

describe("progress formula", () => {
  describe("isTopicCovered", () => {
    it("treats 0 or negative note counts as not covered", () => {
      expect(isTopicCovered(0)).toBe(false);
      expect(isTopicCovered(-1)).toBe(false);
    });

    it("treats 1 or more linked notes as covered", () => {
      expect(isTopicCovered(1)).toBe(true);
      expect(isTopicCovered(4)).toBe(true);
    });

    it("treats a note with a failed quiz (< 50) as not covered", () => {
      expect(isTopicCovered(1, 0)).toBe(false);
      expect(isTopicCovered(2, 40)).toBe(false);
      expect(isTopicCovered(1, 49)).toBe(false);
    });

    it("treats a passing quiz (>= 50) without a note as not covered", () => {
      expect(isTopicCovered(0, 50)).toBe(false);
      expect(isTopicCovered(0, 95)).toBe(false);
    });

    it("treats a note with null or passing quiz (>= 50) as covered", () => {
      expect(isTopicCovered(1, null)).toBe(true);
      expect(isTopicCovered(1, 50)).toBe(true);
      expect(isTopicCovered(3, 85)).toBe(true);
    });

    it("clamps out-of-range quiz scores", () => {
      expect(isTopicCovered(1, -20)).toBe(false);
      expect(isTopicCovered(1, 140)).toBe(true);
      expect(isTopicCovered(1, Number.NaN)).toBe(false);
    });
  });

  describe("summarizeUnitQuizScopes", () => {
    it("returns empty map and null average when no scopes were attempted", () => {
      const summary = summarizeUnitQuizScopes([]);
      expect(summary.topicBest.size).toBe(0);
      expect(summary.unitAverage).toBeNull();
    });

    it("averages scope bests across topic scopes and whole-unit scopes", () => {
      const summary = summarizeUnitQuizScopes([
        { topicId: "t1", bestScore: 60 },
        { topicId: "t2", bestScore: 90 },
        { topicId: null, bestScore: 75 },
      ]);
      expect(summary.topicBest.get("t1")).toBe(60);
      expect(summary.topicBest.get("t2")).toBe(90);
      expect(summary.unitAverage).toBe(75);
    });

    it("keeps the highest score per scope and clamps out-of-range values", () => {
      const summary = summarizeUnitQuizScopes([
        { topicId: "t1", bestScore: 30 },
        { topicId: "t1", bestScore: 120 }, // clamped to 100
        { topicId: null, bestScore: -10 }, // clamped to 0
        { topicId: null, bestScore: 40 },
        { topicId: "t2", bestScore: Number.NaN }, // ignored
      ]);
      expect(summary.topicBest.get("t1")).toBe(100);
      expect(summary.topicBest.has("t2")).toBe(false);
      // attempted scopes: t1=100, whole-unit=40 -> mean = 70
      expect(summary.unitAverage).toBe(70);
    });
  });

  describe("computeUnitPercent", () => {
    it("returns 0 when a unit has no topics", () => {
      expect(computeUnitPercent(0, 0)).toBe(0);
      expect(computeUnitPercent(2, 0)).toBe(0);
    });

    it("computes rounded covered/total percentage", () => {
      expect(computeUnitPercent(0, 5)).toBe(0);
      expect(computeUnitPercent(1, 3)).toBe(33);
      expect(computeUnitPercent(2, 3)).toBe(67);
      expect(computeUnitPercent(1, 2)).toBe(50);
      expect(computeUnitPercent(5, 5)).toBe(100);
    });

    it("clamps out-of-range covered counts", () => {
      expect(computeUnitPercent(-2, 4)).toBe(0);
      expect(computeUnitPercent(7, 4)).toBe(100);
    });

    it("applies the 0.7/0.3 mix when quizAverage is provided and clamps quizAverage", () => {
      // 2/4 covered (0.5) and quizAverage 100 -> 0.7*0.5 + 0.3*1.0 = 0.65 -> 65%
      expect(computeUnitPercent(2, 4, 100)).toBe(65);
      // 4/4 covered (1.0) and quizAverage 0 -> 0.7*1.0 + 0.3*0 = 0.70 -> 70%
      expect(computeUnitPercent(4, 4, 0)).toBe(70);
      // 0/4 covered (0.0) and quizAverage 80 -> 0.7*0 + 0.3*0.8 = 0.24 -> 24%
      expect(computeUnitPercent(0, 4, 80)).toBe(24);
      // clamping quizAverage: 150 -> 100, -25 -> 0
      expect(computeUnitPercent(2, 4, 150)).toBe(65);
      expect(computeUnitPercent(2, 4, -25)).toBe(35);
    });
  });

  describe("computeUnitProgress", () => {
    it("counts topics with >=1 note and computes unit percentage", () => {
      expect(computeUnitProgress([])).toEqual({
        coveredTopics: 0,
        totalTopics: 0,
        percent: 0,
      });

      expect(computeUnitProgress([0, 1, 3, 0])).toEqual({
        coveredTopics: 2,
        totalTopics: 4,
        percent: 50,
      });

      expect(computeUnitProgress([2, 1, 5])).toEqual({
        coveredTopics: 3,
        totalTopics: 3,
        percent: 100,
      });
    });

    it("excludes topics with notes but a failed quiz and applies 0.7/0.3 mix", () => {
      // t0: note + 40% quiz (not covered), t1: note + null (covered), t2: no note + 80% quiz (not covered)
      // unitQuizAverage = (40 + 80) / 2 = 60
      // coveredTopics = 1/3 -> 0.7*(1/3) + 0.3*(0.6) = 0.2333... + 0.18 = 0.4133... -> 41%
      expect(
        computeUnitProgress([1, 2, 0], {
          topicBestScores: [40, null, 80],
          unitQuizAverage: 60,
        }),
      ).toEqual({
        coveredTopics: 1,
        totalTopics: 3,
        percent: 41,
        quizAverage: 60,
      });
    });

    it("treats whole-unit-only quiz attempts as quizAverage without failing topic coverage", () => {
      expect(
        computeUnitProgress([1, 1], {
          topicBestScores: [null, null],
          unitQuizAverage: 80,
        }),
      ).toEqual({
        coveredTopics: 2,
        totalTopics: 2,
        percent: 94,
        quizAverage: 80,
      });
    });
  });

  describe("computeSubjectPercent", () => {
    it("returns 0 when a subject has no units", () => {
      expect(computeSubjectPercent([])).toBe(0);
    });

    it("averages unit percentages rather than raw topic totals", () => {
      // Unit 1: 1/1 = 100%, Unit 2: 0/9 = 0% -> average is 50%, not 1/10 (10%)
      expect(
        computeSubjectPercent([
          { coveredTopics: 1, totalTopics: 1 },
          { coveredTopics: 0, totalTopics: 9 },
        ]),
      ).toBe(50);
    });

    it("rounds the average of unit percentages to the nearest integer", () => {
      // (1/3 + 1/3 + 1/3) / 3 = 33.33% -> 33
      expect(
        computeSubjectPercent([
          { coveredTopics: 1, totalTopics: 3 },
          { coveredTopics: 1, totalTopics: 3 },
          { coveredTopics: 1, totalTopics: 3 },
        ]),
      ).toBe(33);

      // (1/2 + 1/4) / 2 = 37.5% -> 38
      expect(
        computeSubjectPercent([
          { coveredTopics: 1, totalTopics: 2 },
          { coveredTopics: 1, totalTopics: 4 },
        ]),
      ).toBe(38);
    });

    it("treats units with 0 topics as 0% in the average", () => {
      expect(
        computeSubjectPercent([
          { coveredTopics: 0, totalTopics: 0 },
          { coveredTopics: 2, totalTopics: 2 },
        ]),
      ).toBe(50);
    });

    it("uses unrounded unit ratios including quizzes", () => {
      // Unit 1: 1/3 covered, quiz 50 -> 0.7*(1/3) + 0.3*(0.5) = 0.383333... (rounds to 38)
      // Unit 2: 1/3 covered, quiz 50 -> 0.383333... (rounds to 38)
      // Unit 3: 1/3 covered, quiz 50 -> 0.383333... (rounds to 38)
      // Unrounded avg = 38.333... -> 38; now compare with 1/3 + quiz 55:
      // 0.7*(1/3) + 0.3*(0.55) = 0.233333 + 0.165 = 0.398333 -> unit % rounds to 40,
      // but two units at 0.398333 + one unit at 0.35 -> (0.398333*2 + 0.35)/3 = 0.38222 -> 38 (vs rounded (40+40+35)/3 = 38.33 -> 38).
      // Better unrounded proof:
      // Unit 1: 1/3 covered, quiz 45 -> 0.7/3 + 0.135 = 0.368333... (rounds to 37)
      // Unit 2: 1/3 covered, quiz 45 -> 0.368333... (rounds to 37)
      // Unit 3: 1/3 covered, no quiz -> 0.333333... (rounds to 33)
      // Rounded mean = (37 + 37 + 33) / 3 = 35.67 -> 36
      // Unrounded mean = (0.368333 + 0.368333 + 0.333333) / 3 = 1.07 / 3 = 0.35666... -> 36
      // Let's use 2 units:
      // Unit 1: 1/3 covered, quiz 40 -> 0.7/3 + 0.12 = 0.353333... (rounds to 35)
      // Unit 2: 2/3 covered, quiz 40 -> 1.4/3 + 0.12 = 0.586666... (rounds to 59)
      // Note: rounded avg = (35 + 59) / 2 = 47; unrounded avg = 0.94 / 2 = 47.
      // With Unit 1: 1/3 covered, quiz 30 -> 0.233333 + 0.09 = 0.323333 (rounds to 32)
      // Unit 2: 1/3 covered, quiz 30 -> 0.323333 (rounds to 32)
      // Unit 3: 1/3 covered, quiz 30 -> 0.323333 (rounds to 32)
      // Or 2 units:
      // Unit 1: 1/3 covered, quiz 35 -> 0.233333 + 0.105 = 0.338333 (rounds to 34)
      // Unit 2: 1/3 covered, quiz 35 -> 0.338333 (rounds to 34)
      // Unit 3: 1/6 covered, quiz 40 -> 0.116667 + 0.12 = 0.236667 (rounds to 24)
      // Rounded avg = (34 + 34 + 24)/3 = 92/3 = 30.67 -> 31!
      // Unrounded avg = (0.338333 + 0.338333 + 0.236667)/3 = 0.913333 / 3 = 0.304444 -> 30!
      expect(
        computeSubjectPercent([
          { coveredTopics: 1, totalTopics: 3, quizAverage: 35 },
          { coveredTopics: 1, totalTopics: 3, quizAverage: 35 },
          { coveredTopics: 1, totalTopics: 6, quizAverage: 40 },
        ]),
      ).toBe(30);
    });
  });

  describe("computeSemesterPercent", () => {
    it("returns 0 when there are no subjects", () => {
      expect(computeSemesterPercent([])).toBe(0);
    });

    it("averages subject percentages and rounds to integer", () => {
      expect(computeSemesterPercent([100, 50, 0])).toBe(50);
      expect(computeSemesterPercent([33, 67, 50])).toBe(50);
      expect(computeSemesterPercent([10, 20, 20])).toBe(17);
    });
  });

  describe("getProgressStatusBand", () => {
    it("maps boundary values to AGENTS.md §4 status bands", () => {
      expect(getProgressStatusBand(0)).toBe("not_started");
      expect(getProgressStatusBand(1)).toBe("low");
      expect(getProgressStatusBand(39)).toBe("low");
      expect(getProgressStatusBand(40)).toBe("in_progress");
      expect(getProgressStatusBand(75)).toBe("in_progress");
      expect(getProgressStatusBand(76)).toBe("mastered");
      expect(getProgressStatusBand(100)).toBe("mastered");
    });
  });
});
