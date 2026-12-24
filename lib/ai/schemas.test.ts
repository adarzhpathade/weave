import { describe, expect, it } from "vitest";
import { z } from "zod";
import { quizOutputSchema, toStoredQuiz, type QuizOutput } from "./schemas";

const TOPICS = [
  { key: "t1", id: "11111111-1111-4111-8111-111111111111" },
  { key: "t2", id: "22222222-2222-4222-8222-222222222222" },
];

function makeQuestion(overrides: Partial<QuizOutput["questions"][number]> = {}) {
  return {
    question: "Which scheduling algorithm prevents starvation using aging?",
    options: ["Priority scheduling", "FCFS", "Shortest Job First", "Round Robin"],
    correctIndex: 0,
    explanation: "Priority scheduling with aging gradually increases priority of waiting processes.",
    topicKey: "t1",
    ...overrides,
  };
}

describe("lib/ai/schemas", () => {
  it("produces a strict JSON schema with required fields and no unsupported keywords", () => {
    const jsonSchema = z.toJSONSchema(quizOutputSchema) as Record<string, unknown>;
    const serialized = JSON.stringify(jsonSchema);

    expect(serialized).not.toContain('"minItems"');
    expect(serialized).not.toContain('"maxItems"');
    expect(serialized).not.toContain('"minLength"');
    expect(serialized).not.toContain('"maxLength"');
    expect(serialized).not.toContain('"prefixItems"');
    expect(jsonSchema.required).toEqual(["questions"]);
  });

  it("drops invalid questions and returns null when fewer than 4 remain", () => {
    const output: QuizOutput = {
      questions: [
        // 1. Valid
        makeQuestion({ question: "Valid 1" }),
        // 2. Duplicate options (case-insensitive)
        makeQuestion({
          question: "Duplicate opt",
          options: ["Alpha", "Beta", "alpha ", "Gamma"],
        }),
        // 3. Index out of range
        makeQuestion({ question: "Bad index", correctIndex: 4 }),
        // 4. Negative index
        makeQuestion({ question: "Negative index", correctIndex: -1 }),
        // 5. Empty text
        makeQuestion({ question: "   " }),
        // 6. Wrong option count
        makeQuestion({ question: "Three opts", options: ["A", "B", "C"] }),
        // 7. Empty option
        makeQuestion({ question: "Blank opt", options: ["A", " ", "C", "D"] }),
        // 8. Empty explanation
        makeQuestion({ question: "No explanation", explanation: "" }),
        // 9. Valid
        makeQuestion({ question: "Valid 2" }),
        // 10. Valid
        makeQuestion({ question: "Valid 3" }),
      ],
    };

    expect(toStoredQuiz(output, TOPICS)).toBeNull();
  });

  it("maps topic keys to IDs and preserves correctIndex after shuffling options", () => {
    const output: QuizOutput = {
      questions: [
        makeQuestion({
          question: "Q1",
          options: ["Correct A", "Wrong B", "Wrong C", "Wrong D"],
          correctIndex: 0,
          topicKey: "t1",
        }),
        makeQuestion({
          question: "Q2",
          options: ["Wrong 1", "Correct 2", "Wrong 3", "Wrong 4"],
          correctIndex: 1,
          topicKey: "t2",
        }),
        makeQuestion({
          question: "Q3",
          options: ["Wrong X", "Wrong Y", "Correct Z", "Wrong W"],
          correctIndex: 2,
          topicKey: null,
        }),
        makeQuestion({
          question: "Q4",
          options: ["Wrong P", "Wrong Q", "Wrong R", "Correct S"],
          correctIndex: 3,
          topicKey: "unknown-key",
        }),
      ],
    };

    // Deterministic RNG returning 0.75 / 0.25 sequence so shuffle actually reorders options.
    let step = 0;
    const rng = () => {
      const values = [0.1, 0.9, 0.2, 0.8, 0.3, 0.7];
      const v = values[step % values.length]!;
      step += 1;
      return v;
    };

    const stored = toStoredQuiz(output, TOPICS, rng);
    expect(stored).not.toBeNull();
    expect(stored).toHaveLength(4);

    expect(stored![0]!.topicId).toBe(TOPICS[0]!.id);
    expect(stored![0]!.options[stored![0]!.correctIndex]).toBe("Correct A");

    expect(stored![1]!.topicId).toBe(TOPICS[1]!.id);
    expect(stored![1]!.options[stored![1]!.correctIndex]).toBe("Correct 2");

    expect(stored![2]!.topicId).toBeNull();
    expect(stored![2]!.options[stored![2]!.correctIndex]).toBe("Correct Z");

    expect(stored![3]!.topicId).toBeNull();
    expect(stored![3]!.options[stored![3]!.correctIndex]).toBe("Correct S");
  });
});
