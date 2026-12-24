import { describe, expect, it } from "vitest";
import { computeClassProgress } from "./class";
import {
  computeSubjectPercent,
  computeUnitProgress,
  summarizeUnitQuizScopes,
} from "./index";

describe("computeClassProgress", () => {
  it("returns zeros and never NaN for an empty class", () => {
    const result = computeClassProgress({
      units: [
        { id: "u1", topicIds: ["t1", "t2"] },
        { id: "u2", topicIds: ["t3"] },
      ],
      studentIds: [],
      coveredPairs: [{ studentId: "ghost", topicId: "t1" }],
    });

    expect(result).toEqual({
      averagePercent: 0,
      bands: {
        not_started: 0,
        low: 0,
        in_progress: 0,
        mastered: 0,
      },
      units: [
        {
          unitId: "u1",
          averagePercent: 0,
          topics: [
            { topicId: "t1", coveredPercent: 0 },
            { topicId: "t2", coveredPercent: 0 },
          ],
        },
        {
          unitId: "u2",
          averagePercent: 0,
          topics: [{ topicId: "t3", coveredPercent: 0 }],
        },
      ],
    });
    expect(Number.isNaN(result.averagePercent)).toBe(false);
  });

  it("handles a class with one student across partial and full coverage", () => {
    const units = [
      { id: "u1", topicIds: ["t1", "t2"] },
      { id: "u2", topicIds: ["t3", "t4"] },
    ];

    const partial = computeClassProgress({
      units,
      studentIds: ["s1"],
      coveredPairs: [
        { studentId: "s1", topicId: "t1" },
        { studentId: "s1", topicId: "t2" },
        { studentId: "s1", topicId: "t3" },
      ],
    });

    // u1 = 100%, u2 = 50%, subject = 75% (in_progress)
    expect(partial).toEqual({
      averagePercent: 75,
      bands: {
        not_started: 0,
        low: 0,
        in_progress: 1,
        mastered: 0,
      },
      units: [
        {
          unitId: "u1",
          averagePercent: 100,
          topics: [
            { topicId: "t1", coveredPercent: 100 },
            { topicId: "t2", coveredPercent: 100 },
          ],
        },
        {
          unitId: "u2",
          averagePercent: 50,
          topics: [
            { topicId: "t3", coveredPercent: 100 },
            { topicId: "t4", coveredPercent: 0 },
          ],
        },
      ],
    });

    const none = computeClassProgress({
      units,
      studentIds: ["s1"],
      coveredPairs: [],
    });

    expect(none.averagePercent).toBe(0);
    expect(none.bands).toEqual({
      not_started: 1,
      low: 0,
      in_progress: 0,
      mastered: 0,
    });
  });

  it("classifies students into all four status bands and counts students without notes as 0%", () => {
    // Single unit with 10 topics so each topic is 10%
    const topicIds = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9", "t10"];
    const units = [{ id: "u1", topicIds }];

    const coveredPairs = [
      // s1: 0 topics -> 0% -> not_started (student without login or notes)
      // s2: 3 topics -> 30% -> low (1..39)
      ...topicIds.slice(0, 3).map((topicId) => ({ studentId: "s2", topicId })),
      // s3: 6 topics -> 60% -> in_progress (40..75)
      ...topicIds.slice(0, 6).map((topicId) => ({ studentId: "s3", topicId })),
      // s4: 8 topics -> 80% -> mastered (>75)
      ...topicIds.slice(0, 8).map((topicId) => ({ studentId: "s4", topicId })),
    ];

    const result = computeClassProgress({
      units,
      studentIds: ["s1", "s2", "s3", "s4"],
      coveredPairs,
    });

    // (0 + 30 + 60 + 80) / 4 = 42.5 -> 43
    expect(result.averagePercent).toBe(43);
    expect(result.bands).toEqual({
      not_started: 1,
      low: 1,
      in_progress: 1,
      mastered: 1,
    });
    expect(result.units[0]?.averagePercent).toBe(43);
    // t1..t3 covered by 3/4 = 75%, t4..t6 by 2/4 = 50%, t7..t8 by 1/4 = 25%, t9..t10 by 0/4 = 0%
    expect(result.units[0]?.topics.map((t) => t.coveredPercent)).toEqual([
      75, 75, 75, 50, 50, 50, 25, 25, 0, 0,
    ]);
  });

  it("handles rounding, duplicate pairs, and ignores out-of-class students or unknown topics", () => {
    const units = [
      { id: "u1", topicIds: ["t1", "t2", "t3"] },
      { id: "u2", topicIds: ["t4", "t5", "t6"] },
    ];

    const result = computeClassProgress({
      units,
      studentIds: ["s1", "s2", "s3", "s1"], // duplicate studentId
      coveredPairs: [
        // s1: u1 = 1/3 (33%), u2 = 0/3 (0%) -> subject = round((1/3 + 0) / 2 * 100) = 17%
        { studentId: "s1", topicId: "t1" },
        { studentId: "s1", topicId: "t1" }, // duplicate pair
        { studentId: "s1", topicId: "unknown-topic" },
        // s2: u1 = 2/3 (67%), u2 = 1/3 (33%) -> subject = round((2/3 + 1/3) / 2 * 100) = 50%
        { studentId: "s2", topicId: "t1" },
        { studentId: "s2", topicId: "t2" },
        { studentId: "s2", topicId: "t4" },
        // s3: 0%
        // outsider: ignored
        { studentId: "outsider", topicId: "t1" },
        { studentId: "outsider", topicId: "t4" },
      ],
    });

    // subject percents: 17, 50, 0 -> avg = 67 / 3 = 22.33 -> 22
    expect(result.averagePercent).toBe(22);
    expect(result.bands).toEqual({
      not_started: 1,
      low: 1,
      in_progress: 1,
      mastered: 0,
    });
    // u1 percents: 33, 67, 0 -> avg = 100 / 3 = 33.33 -> 33
    // u2 percents: 0, 33, 0 -> avg = 33 / 3 = 11
    expect(result.units).toEqual([
      {
        unitId: "u1",
        averagePercent: 33,
        topics: [
          { topicId: "t1", coveredPercent: 67 },
          { topicId: "t2", coveredPercent: 33 },
          { topicId: "t3", coveredPercent: 0 },
        ],
      },
      {
        unitId: "u2",
        averagePercent: 11,
        topics: [
          { topicId: "t4", coveredPercent: 33 },
          { topicId: "t5", coveredPercent: 0 },
          { topicId: "t6", coveredPercent: 0 },
        ],
      },
    ]);
  });

  it("handles subjects with zero units or units with zero topics without NaN", () => {
    const noUnits = computeClassProgress({
      units: [],
      studentIds: ["s1", "s2"],
      coveredPairs: [],
    });
    expect(noUnits).toEqual({
      averagePercent: 0,
      bands: { not_started: 2, low: 0, in_progress: 0, mastered: 0 },
      units: [],
    });

    const emptyUnit = computeClassProgress({
      units: [
        { id: "u1", topicIds: [] },
        { id: "u2", topicIds: ["t1"] },
      ],
      studentIds: ["s1"],
      coveredPairs: [{ studentId: "s1", topicId: "t1" }],
    });
    // u1 = 0%, u2 = 100%, subject = 50%
    expect(emptyUnit).toEqual({
      averagePercent: 50,
      bands: { not_started: 0, low: 0, in_progress: 1, mastered: 0 },
      units: [
        { unitId: "u1", averagePercent: 0, topics: [] },
        {
          unitId: "u2",
          averagePercent: 100,
          topics: [{ topicId: "t1", coveredPercent: 100 }],
        },
      ],
    });
  });

  it("matches the average of what students see when quiz scores are included", () => {
    const units = [
      { id: "u1", topicIds: ["t1", "t2"] },
      { id: "u2", topicIds: ["t3", "t4"] },
    ];

    const coveredPairs = [
      // s1: notes on t1, t2, t3
      { studentId: "s1", topicId: "t1" },
      { studentId: "s1", topicId: "t2" },
      { studentId: "s1", topicId: "t3" },
      // s2: note on t1 only
      { studentId: "s2", topicId: "t1" },
      // s3: no notes
    ];

    const quizScopes = [
      // s1: failed t1 (40), passed t2 (80), whole-unit u2 (90)
      { studentId: "s1", unitId: "u1", topicId: "t1", bestScore: 40 },
      { studentId: "s1", unitId: "u1", topicId: "t2", bestScore: 80 },
      { studentId: "s1", unitId: "u2", topicId: null, bestScore: 90 },
      // s2: passed t1 (100), passed t4 without note (90) -> t4 stays uncovered
      { studentId: "s2", unitId: "u1", topicId: "t1", bestScore: 100 },
      { studentId: "s2", unitId: "u2", topicId: "t4", bestScore: 90 },
      // outsider / unknown unit ignored
      { studentId: "outsider", unitId: "u1", topicId: "t1", bestScore: 100 },
      { studentId: "s1", unitId: "u-unknown", topicId: null, bestScore: 100 },
    ];

    const result = computeClassProgress({
      units,
      studentIds: ["s1", "s2", "s3"],
      coveredPairs,
      quizScopes,
    });

    // Compute what each student sees independently using lib/progress:
    // s1: u1 notes=[1,1], quiz={topicBest=[40,80], avg=60} -> covered 1/2 (t1 failed!), unit%=0.7*0.5+0.3*0.6=53
    //     u2 notes=[1,0], quiz={topicBest=[null,null], avg=90} -> covered 1/2, unit%=0.7*0.5+0.3*0.9=62
    const s1U1Sum = summarizeUnitQuizScopes([
      { topicId: "t1", bestScore: 40 },
      { topicId: "t2", bestScore: 80 },
    ]);
    const s1U1 = computeUnitProgress([1, 1], {
      topicBestScores: [s1U1Sum.topicBest.get("t1") ?? null, s1U1Sum.topicBest.get("t2") ?? null],
      unitQuizAverage: s1U1Sum.unitAverage,
    });
    const s1U2Sum = summarizeUnitQuizScopes([{ topicId: null, bestScore: 90 }]);
    const s1U2 = computeUnitProgress([1, 0], {
      topicBestScores: [null, null],
      unitQuizAverage: s1U2Sum.unitAverage,
    });
    const s1Subject = computeSubjectPercent([s1U1, s1U2]); // round((0.53+0.62)/2*100) = 58 (in_progress)

    // s2: u1 notes=[1,0], quiz={topicBest=[100,null], avg=100} -> covered 1/2, unit%=0.7*0.5+0.3*1=65
    //     u2 notes=[0,0], quiz={topicBest=[null,90], avg=90} -> covered 0/2, unit%=0.7*0+0.3*0.9=27
    const s2U1 = computeUnitProgress([1, 0], {
      topicBestScores: [100, null],
      unitQuizAverage: 100,
    });
    const s2U2 = computeUnitProgress([0, 0], {
      topicBestScores: [null, 90],
      unitQuizAverage: 90,
    });
    const s2Subject = computeSubjectPercent([s2U1, s2U2]); // round((0.65+0.27)/2*100) = 46 (in_progress)

    // s3: 0% (not_started)
    const expectedClassAverage = Math.round((s1Subject + s2Subject + 0) / 3);

    expect(result.averagePercent).toBe(expectedClassAverage);
    expect(result.bands).toEqual({
      not_started: 1,
      low: 0,
      in_progress: 2,
      mastered: 0,
    });
    expect(result.units).toEqual([
      {
        unitId: "u1",
        averagePercent: Math.round((s1U1.percent + s2U1.percent + 0) / 3),
        topics: [
          // t1 covered only by s2 (s1 failed quiz): 1/3 = 33%
          { topicId: "t1", coveredPercent: 33 },
          // t2 covered only by s1: 1/3 = 33%
          { topicId: "t2", coveredPercent: 33 },
        ],
      },
      {
        unitId: "u2",
        averagePercent: Math.round((s1U2.percent + s2U2.percent + 0) / 3),
        topics: [
          // t3 covered only by s1: 1/3 = 33%
          { topicId: "t3", coveredPercent: 33 },
          // t4 has no notes for anyone: 0%
          { topicId: "t4", coveredPercent: 0 },
        ],
      },
    ]);
  });
});
