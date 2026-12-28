import { describe, expect, it } from "vitest";
import { computeGraphProgress } from "./progress";
import type { GraphData } from "./types";

describe("computeGraphProgress", () => {
  it("computes unit and subject percentages from notes and quiz scores via lib/progress", () => {
    const data: GraphData = {
      subject: { id: "s1", shortName: "CN", name: "Computer Networking", colorIndex: 1 },
      semester: 5,
      subjects: [{ id: "s1", shortName: "CN", name: "Computer Networking" }],
      units: [
        {
          id: "u1",
          order: 1,
          title: "Transport",
          quizAverage: 60, // mean of t1=40 and t2=80
          topics: [
            { id: "t1", title: "TCP", covered: false, bestQuizScore: 40 },
            { id: "t2", title: "UDP", covered: true, bestQuizScore: 80 },
          ],
        },
        {
          id: "u2",
          order: 2,
          title: "Network",
          quizAverage: null,
          topics: [
            { id: "t3", title: "IPv4", covered: false, bestQuizScore: null },
          ],
        },
      ],
      notes: [
        { id: "n1", title: "TCP & UDP notes", topicIds: ["t1", "t2"], noteIds: [] },
      ],
    };

    const progress = computeGraphProgress(data);

    // u1: 1/2 covered (t1 failed 40%) + quizAvg 60 -> 0.7*0.5 + 0.3*0.6 = 0.53 -> 53%
    expect(progress.unitById.get("u1")).toMatchObject({
      coveredTopics: 1,
      totalTopics: 2,
      percent: 53,
      quizAverage: 60,
      firstUncoveredTopic: { id: "t1" },
    });

    // u2: 0/1 covered, no quiz -> 0%
    expect(progress.unitById.get("u2")).toMatchObject({
      coveredTopics: 0,
      totalTopics: 1,
      percent: 0,
      quizAverage: null,
      firstUncoveredTopic: { id: "t3" },
    });

    // subject: unrounded avg of (0.53 + 0) / 2 = 0.265 -> 27%
    expect(progress.subjectPercent).toBe(27);
    expect(progress.subjectBand).toBe("low");
    expect(progress.coveredTopics).toBe(1);
    expect(progress.totalTopics).toBe(3);
    expect(progress.nextTopic?.id).toBe("t1");
    expect(progress.allCovered).toBe(false);
  });

  it("matches note-only progress when no quizzes have been attempted", () => {
    const data: GraphData = {
      subject: { id: "s1", shortName: "CN", name: "Computer Networking", colorIndex: 1 },
      semester: 5,
      subjects: [{ id: "s1", shortName: "CN", name: "Computer Networking" }],
      units: [
        {
          id: "u1",
          order: 1,
          title: "Transport",
          quizAverage: null,
          topics: [
            { id: "t1", title: "TCP", covered: true, bestQuizScore: null },
            { id: "t2", title: "UDP", covered: true, bestQuizScore: null },
          ],
        },
      ],
      notes: [
        { id: "n1", title: "Transport", topicIds: ["t1", "t2"], noteIds: [] },
      ],
    };

    const progress = computeGraphProgress(data);

    expect(progress.subjectPercent).toBe(100);
    expect(progress.subjectBand).toBe("mastered");
    expect(progress.allCovered).toBe(true);
    expect(progress.nextTopic).toBeNull();
  });
});
