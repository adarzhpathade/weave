import { APICallError } from "ai";
import { MockEmbeddingModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { EMBEDDING_DIMENSIONS, EMBEDDING_PROVIDER_OPTIONS } from "../config";
import { AiUnavailableError } from "../errors";
import { embedDocuments, embedQuery } from "./embed";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/env", () => ({
  env: {
    GROQ_API_KEY: undefined,
    GOOGLE_GENERATIVE_AI_API_KEY: undefined,
  },
}));

function makeVector(fill: number, length = EMBEDDING_DIMENSIONS): number[] {
  return Array.from({ length }, () => fill);
}

describe("lib/ai/rag/embed", () => {
  it("formats document items and checks count and dimensionality", async () => {
    const model = new MockEmbeddingModelV4({
      maxEmbeddingsPerCall: 100,
      doEmbed: async ({ values }) => ({
        embeddings: values.map((_, idx) => makeVector(idx + 0.1)),
        warnings: [],
      }),
    });

    const vectors = await embedDocuments(
      [
        { title: "OS Unit 3", content: "Round Robin scheduling uses a time quantum." },
        { title: "CN Unit 2", content: "Sliding window regulates flow control." },
      ],
      model,
    );

    expect(model.doEmbedCalls).toHaveLength(1);
    expect(model.doEmbedCalls[0]!.values).toEqual([
      "title: OS Unit 3 | text: Round Robin scheduling uses a time quantum.",
      "title: CN Unit 2 | text: Sliding window regulates flow control.",
    ]);
    expect(model.doEmbedCalls[0]!.providerOptions).toEqual(EMBEDDING_PROVIDER_OPTIONS);
    expect(vectors).toHaveLength(2);
    expect(vectors[0]).toHaveLength(768);
    expect(vectors[1]).toHaveLength(768);
  });

  it("returns empty array without calling model when items is empty", async () => {
    const model = new MockEmbeddingModelV4();
    const vectors = await embedDocuments([], model);

    expect(vectors).toEqual([]);
    expect(model.doEmbedCalls).toHaveLength(0);
  });

  it("rejects mismatched embedding count or wrong dimensionality", async () => {
    const wrongCountModel = new MockEmbeddingModelV4({
      maxEmbeddingsPerCall: 100,
      doEmbed: async () => ({
        embeddings: [makeVector(0.5)],
        warnings: [],
      }),
    });

    await expect(
      embedDocuments(
        [
          { title: "A", content: "one" },
          { title: "B", content: "two" },
        ],
        wrongCountModel,
      ),
    ).rejects.toMatchObject({
      name: "AiUnavailableError",
      reason: "failed",
    });

    const wrongDimModel = new MockEmbeddingModelV4({
      doEmbed: async () => ({
        embeddings: [makeVector(0.5, 512)],
        warnings: [],
      }),
    });

    await expect(
      embedDocuments([{ title: "A", content: "one" }], wrongDimModel),
    ).rejects.toMatchObject({
      name: "AiUnavailableError",
      reason: "failed",
    });
  });

  it("formats query input and verifies 768-dim output", async () => {
    const model = new MockEmbeddingModelV4({
      doEmbed: async () => ({
        embeddings: [makeVector(0.25)],
        warnings: [],
      }),
    });

    const vector = await embedQuery("What is thrashing?", model);

    expect(model.doEmbedCalls).toHaveLength(1);
    expect(model.doEmbedCalls[0]!.values).toEqual([
      "task: question answering | query: What is thrashing?",
    ]);
    expect(model.doEmbedCalls[0]!.providerOptions).toEqual(EMBEDDING_PROVIDER_OPTIONS);
    expect(vector).toHaveLength(768);
  });

  it("rejects wrong dimensionality and maps 429 to busy in embedQuery", async () => {
    const badDimModel = new MockEmbeddingModelV4({
      doEmbed: async () => ({
        embeddings: [makeVector(0.1, 256)],
        warnings: [],
      }),
    });

    await expect(embedQuery("test", badDimModel)).rejects.toThrowError(AiUnavailableError);

    const rateLimitedModel = new MockEmbeddingModelV4({
      doEmbed: async () => {
        throw new APICallError({
          message: "Rate limited",
          url: "https://generativelanguage.googleapis.com",
          requestBodyValues: {},
          statusCode: 429,
          isRetryable: true,
        });
      },
    });

    await expect(embedQuery("test", rateLimitedModel)).rejects.toMatchObject({
      name: "AiUnavailableError",
      reason: "busy",
    });
  });
});
