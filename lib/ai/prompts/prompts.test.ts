import { describe, expect, it } from "vitest";
import { buildQuizInstructions, buildQuizPrompt } from "./quiz";
import { buildTutorInstructions, buildTutorPrompt, NOT_COVERED_TEXT } from "./tutor";

describe("lib/ai/prompts", () => {
  it("builds tutor instructions with word limit, structure, citations, and injection defense", () => {
    const instructions = buildTutorInstructions();
    expect(instructions).toContain("250 words");
    expect(instructions).toContain("[1]");
    expect(instructions).toContain(NOT_COVERED_TEXT);
    expect(instructions.toLowerCase()).toContain("untrusted data");
  });

  it("builds tutor prompt with numbered material and note sources", () => {
    const prompt = buildTutorPrompt({
      question: "How does Round Robin scheduling work?",
      sources: [
        {
          n: 1,
          kind: "material",
          title: "OS Unit 3",
          page: 12,
          content: "Each ready process receives a fixed time quantum.",
        },
        {
          n: 2,
          kind: "note",
          title: "CPU Scheduling",
          page: null,
          content: "Smaller quantum increases context switches.",
        },
      ],
    });

    expect(prompt).toContain("[1] OS Unit 3 (material, p. 12)");
    expect(prompt).toContain("[2] CPU Scheduling (my note)");
    expect(prompt).toContain("How does Round Robin scheduling work?");
  });

  it("builds quiz instructions and prompt with topic keys and avoid list", () => {
    const instructions = buildQuizInstructions();
    expect(instructions).toContain("4");
    expect(instructions.toLowerCase()).toContain("all of the above");

    const prompt = buildQuizPrompt({
      subjectName: "Operating Systems",
      unitTitle: "CPU Scheduling",
      topics: [
        { key: "t1", title: "Round Robin" },
        { key: "t2", title: "Priority Scheduling" },
      ],
      sources: [
        {
          n: 1,
          title: "OS Slides",
          page: 4,
          content: "Round Robin cycles through ready queue.",
        },
      ],
      count: 6,
      avoidQuestions: ["What is the default time quantum?"],
    });

    expect(prompt).toContain("Subject: Operating Systems");
    expect(prompt).toContain("Unit: CPU Scheduling");
    expect(prompt).toContain("Question count: 6");
    expect(prompt).toContain("- t1: Round Robin");
    expect(prompt).toContain("What is the default time quantum?");
    expect(prompt).toContain("[1] OS Slides (p. 4)");
  });
});
