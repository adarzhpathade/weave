import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import type { EmbeddingModel, GenerateTextStartEvent, LanguageModel } from "ai";
import { env } from "@/lib/env";
import { AiUnavailableError } from "./errors";

type ProviderOptions = NonNullable<GenerateTextStartEvent["providerOptions"]>;

export type AiTask = "tutor" | "quiz";

export type ModelChoice = {
  model: LanguageModel;
  providerOptions?: ProviderOptions;
};

export const EMBEDDING_DIMENSIONS = 768;

export const EMBEDDING_PROVIDER_OPTIONS: ProviderOptions = {
  google: {
    outputDimensionality: EMBEDDING_DIMENSIONS,
  },
};

export const AI_LIMITS = {
  tutorPerStudentPerDay: 20,
  quizPerStudentPerDay: 5,
  tutorPerDay: 300,
  quizPerDay: 80,
} as const;

export const RETRIEVAL = {
  maxSources: 5,
  minSimilarity: 0.6,
} as const;

export const QUIZ_VARIANTS_PER_SCOPE = 3;
export const QUIZ_QUESTION_COUNT = 6;
export const QUIZ_PASS_SCORE = 50;

const TUTOR_GROQ_MODEL_ID = "openai/gpt-oss-120b";
const QUIZ_GROQ_MODEL_ID = "openai/gpt-oss-20b";
const FALLBACK_GOOGLE_MODEL_ID = "gemini-4-hydrogen";
const EMBEDDING_GOOGLE_MODEL_ID = "gemini-embedding-2";

function readKey(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

/**
 * Returns true when embeddings (and the Google fallback) are configured.
 * Groq is optional; without it, generation uses Google directly.
 */
export function isAiConfigured(): boolean {
  return readKey(env.GOOGLE_GENERATIVE_AI_API_KEY) !== null;
}

/**
 * Returns ordered language model choices for the given task (primary first),
 * filtered to providers whose API key is configured.
 */
export function getModels(task: AiTask): ModelChoice[] {
  const choices: ModelChoice[] = [];
  const groqKey = readKey(env.GROQ_API_KEY);
  const googleKey = readKey(env.GOOGLE_GENERATIVE_AI_API_KEY);

  if (groqKey) {
    const groq = createGroq({ apiKey: groqKey });
    if (task === "tutor") {
      choices.push({
        model: groq(TUTOR_GROQ_MODEL_ID),
        providerOptions: {
          groq: {
            reasoningEffort: "low",
            reasoningFormat: "hidden",
          },
        },
      });
    } else {
      choices.push({
        model: groq(QUIZ_GROQ_MODEL_ID),
        providerOptions: {
          groq: {
            reasoningEffort: "medium",
            structuredOutputs: true,
            strictJsonSchema: true,
          },
        },
      });
    }
  }

  if (googleKey) {
    const google = createGoogleGenerativeAI({ apiKey: googleKey });
    choices.push({
      model: google(FALLBACK_GOOGLE_MODEL_ID),
    });
  }

  if (choices.length === 0) {
    throw new AiUnavailableError("not_configured");
  }

  return choices;
}

export function getEmbeddingModel(): EmbeddingModel {
  const googleKey = readKey(env.GOOGLE_GENERATIVE_AI_API_KEY);
  if (!googleKey) {
    throw new AiUnavailableError("not_configured");
  }
  const google = createGoogleGenerativeAI({ apiKey: googleKey });
  return google.embeddingModel(EMBEDDING_GOOGLE_MODEL_ID);
}
