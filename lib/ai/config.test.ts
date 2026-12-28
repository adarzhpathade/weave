import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_LIMITS,
  EMBEDDING_DIMENSIONS,
  EMBEDDING_PROVIDER_OPTIONS,
  getEmbeddingModel,
  getModels,
  isAiConfigured,
} from "./config";
import { AiUnavailableError } from "./errors";

vi.mock("server-only", () => ({}));

const mockEnv = vi.hoisted<{
  GROQ_API_KEY: string | undefined;
  GOOGLE_GENERATIVE_AI_API_KEY: string | undefined;
}>(() => ({
  GROQ_API_KEY: undefined,
  GOOGLE_GENERATIVE_AI_API_KEY: undefined,
}));

vi.mock("@/lib/env", () => ({
  env: mockEnv,
}));

describe("lib/ai/config", () => {
  beforeEach(() => {
    mockEnv.GROQ_API_KEY = undefined;
    mockEnv.GOOGLE_GENERATIVE_AI_API_KEY = undefined;
  });

  it("reports not configured and throws when no keys are set", () => {
    expect(isAiConfigured()).toBe(false);

    expect(() => getModels("tutor")).toThrowError(AiUnavailableError);
    try {
      getModels("tutor");
    } catch (error) {
      expect(error).toBeInstanceOf(AiUnavailableError);
      expect((error as AiUnavailableError).reason).toBe("not_configured");
    }

    expect(() => getModels("quiz")).toThrowError(AiUnavailableError);
    expect(() => getEmbeddingModel()).toThrowError(AiUnavailableError);
  });

  it("uses Google directly when only Google key is set", () => {
    mockEnv.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-key";

    expect(isAiConfigured()).toBe(true);

    const tutorModels = getModels("tutor");
    expect(tutorModels).toHaveLength(1);
    expect(tutorModels[0]!.model).toMatchObject({ modelId: "gemini-4-hydrogen" });
    expect(tutorModels[0]!.providerOptions).toBeUndefined();

    const quizModels = getModels("quiz");
    expect(quizModels).toHaveLength(1);
    expect(quizModels[0]!.model).toMatchObject({ modelId: "gemini-4-hydrogen" });

    const embeddingModel = getEmbeddingModel();
    expect(embeddingModel).toMatchObject({ modelId: "gemini-embedding-2" });
  });

  it("orders Groq primary then Google fallback when both keys are set", () => {
    mockEnv.GROQ_API_KEY = "test-groq-key";
    mockEnv.GOOGLE_GENERATIVE_AI_API_KEY = "test-google-key";

    expect(isAiConfigured()).toBe(true);

    const tutorModels = getModels("tutor");
    expect(tutorModels).toHaveLength(2);
    expect(tutorModels[0]!.model).toMatchObject({ modelId: "openai/gpt-oss-120b" });
    expect(tutorModels[0]!.providerOptions).toEqual({
      groq: {
        reasoningEffort: "low",
        reasoningFormat: "hidden",
      },
    });
    expect(tutorModels[1]!.model).toMatchObject({ modelId: "gemini-4-hydrogen" });

    const quizModels = getModels("quiz");
    expect(quizModels).toHaveLength(2);
    expect(quizModels[0]!.model).toMatchObject({ modelId: "openai/gpt-oss-20b" });
    expect(quizModels[0]!.providerOptions).toEqual({
      groq: {
        reasoningEffort: "medium",
        structuredOutputs: true,
        strictJsonSchema: true,
      },
    });
    expect(quizModels[1]!.model).toMatchObject({ modelId: "gemini-4-hydrogen" });
  });

  it("treats only Groq key as unconfigured for embeddings while still returning Groq chat model", () => {
    mockEnv.GROQ_API_KEY = "test-groq-key";

    expect(isAiConfigured()).toBe(false);
    expect(() => getEmbeddingModel()).toThrowError(AiUnavailableError);

    const tutorModels = getModels("tutor");
    expect(tutorModels).toHaveLength(1);
    expect(tutorModels[0]!.model).toMatchObject({ modelId: "openai/gpt-oss-120b" });
  });

  it("exports fixed embedding dimensions and free-tier limits", () => {
    expect(EMBEDDING_DIMENSIONS).toBe(768);
    expect(EMBEDDING_PROVIDER_OPTIONS).toEqual({
      google: { outputDimensionality: 768 },
    });
    expect(AI_LIMITS).toEqual({
      tutorPerStudentPerDay: 20,
      quizPerStudentPerDay: 5,
      tutorPerDay: 300,
      quizPerDay: 80,
    });
  });
});
