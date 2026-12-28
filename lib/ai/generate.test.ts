import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { APICallError, simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AiUnavailableError } from "./errors";
import { generateStructured, streamAnswer } from "./generate";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/env", () => ({
  env: {
    GROQ_API_KEY: undefined,
    GOOGLE_GENERATIVE_AI_API_KEY: undefined,
  },
}));

const USAGE = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: {
    total: 20,
    text: 20,
    reasoning: undefined,
  },
};

function makeApiError(statusCode: number, message = "API error"): APICallError {
  return new APICallError({
    message,
    url: "https://provider.example.test/v1/chat",
    requestBodyValues: {},
    statusCode,
    isRetryable: statusCode === 429 || statusCode >= 500,
  });
}

async function collectText(iterable: AsyncIterable<string>): Promise<string> {
  let out = "";
  for await (const chunk of iterable) {
    out += chunk;
  }
  return out;
}

describe("lib/ai/generate", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  describe("generateStructured", () => {
    const schema = z.object({ answer: z.string() });

    it("returns primary output without calling fallback when primary succeeds", async () => {
      const primary = new MockLanguageModelV4({
        doGenerate: async () => ({
          content: [{ type: "text", text: '{"answer":"from-primary"}' }],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        }),
      });
      const fallback = new MockLanguageModelV4({
        doGenerate: async () => ({
          content: [{ type: "text", text: '{"answer":"from-fallback"}' }],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        }),
      });

      const out = await generateStructured({
        task: "quiz",
        schema,
        instructions: "Test",
        prompt: "Prompt",
        maxOutputTokens: 200,
        models: [{ model: primary }, { model: fallback }],
      });

      expect(out).toEqual({ answer: "from-primary" });
      expect(primary.doGenerateCalls).toHaveLength(1);
      expect(fallback.doGenerateCalls).toHaveLength(0);
    });

    it("falls back when primary fails with 429", async () => {
      const primary = new MockLanguageModelV4({
        doGenerate: async () => {
          throw makeApiError(429, "Rate limit exceeded");
        },
      });
      const fallback = new MockLanguageModelV4({
        doGenerate: async () => ({
          content: [{ type: "text", text: '{"answer":"from-fallback"}' }],
          finishReason: { unified: "stop", raw: undefined },
          usage: USAGE,
          warnings: [],
        }),
      });

      const out = await generateStructured({
        task: "quiz",
        schema,
        instructions: "Test",
        prompt: "Prompt",
        maxOutputTokens: 200,
        models: [{ model: primary }, { model: fallback }],
      });

      expect(out).toEqual({ answer: "from-fallback" });
      expect(primary.doGenerateCalls).toHaveLength(1);
      expect(fallback.doGenerateCalls).toHaveLength(1);
    });

    it("throws AiUnavailableError('busy') when both primary and fallback fail with 429/5xx", async () => {
      const primary = new MockLanguageModelV4({
        doGenerate: async () => {
          throw makeApiError(429, "Rate limit exceeded");
        },
      });
      const fallback = new MockLanguageModelV4({
        doGenerate: async () => {
          throw makeApiError(503, "Service unavailable");
        },
      });

      await expect(
        generateStructured({
          task: "quiz",
          schema,
          instructions: "Test",
          prompt: "Prompt",
          maxOutputTokens: 200,
          models: [{ model: primary }, { model: fallback }],
        }),
      ).rejects.toMatchObject({
        name: "AiUnavailableError",
        reason: "busy",
      });
    });
  });

  describe("streamAnswer", () => {
    const messages = [{ role: "user" as const, content: "Explain paging" }];

    it("streams text from primary when primary succeeds", async () => {
      const primary = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Paging " },
              { type: "text-delta", id: "t1", delta: "splits memory." },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });
      const fallback = new MockLanguageModelV4();

      const stream = await streamAnswer({
        instructions: "Tutor",
        messages,
        maxOutputTokens: 600,
        models: [{ model: primary }, { model: fallback }],
      });

      expect(await collectText(stream)).toBe("Paging splits memory.");
      expect(primary.doStreamCalls).toHaveLength(1);
      expect(fallback.doStreamCalls).toHaveLength(0);
    });

    it("falls back when primary rejects with 429", async () => {
      const primary = new MockLanguageModelV4({
        doStream: async () => {
          throw makeApiError(429, "Too many requests");
        },
      });
      const fallback = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "From fallback" },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });

      const stream = await streamAnswer({
        instructions: "Tutor",
        messages,
        maxOutputTokens: 600,
        models: [{ model: primary }, { model: fallback }],
      });

      expect(await collectText(stream)).toBe("From fallback");
    });

    it("falls back when an error part arrives before the first text", async () => {
      const primary = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "error", error: makeApiError(429, "Rate limit") },
            ],
          }),
        }),
      });
      const fallback = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Recovered stream" },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });

      const stream = await streamAnswer({
        instructions: "Tutor",
        messages,
        maxOutputTokens: 600,
        models: [{ model: primary }, { model: fallback }],
      });

      expect(await collectText(stream)).toBe("Recovered stream");
      expect(fallback.doStreamCalls).toHaveLength(1);
    });

    it("throws AiUnavailableError from iterator when an error arrives after the first text", async () => {
      const primary = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "First part " },
              { type: "error", error: makeApiError(503, "Upstream failure") },
            ],
          }),
        }),
      });
      const fallback = new MockLanguageModelV4();

      const stream = await streamAnswer({
        instructions: "Tutor",
        messages,
        maxOutputTokens: 600,
        models: [{ model: primary }, { model: fallback }],
      });

      const received: string[] = [];
      let caught: unknown;
      try {
        for await (const chunk of stream) {
          received.push(chunk);
        }
      } catch (error) {
        caught = error;
      }

      expect(received).toEqual(["First part "]);
      expect(caught).toBeInstanceOf(AiUnavailableError);
      expect((caught as AiUnavailableError).reason).toBe("busy");
      expect(fallback.doStreamCalls).toHaveLength(0);
    });

    it("throws AiUnavailableError('busy') when both models fail", async () => {
      const primary = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "error", error: makeApiError(429, "Rate limit") },
            ],
          }),
        }),
      });
      const fallback = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "error", error: makeApiError(500, "Server error") },
            ],
          }),
        }),
      });

      await expect(
        streamAnswer({
          instructions: "Tutor",
          messages,
          maxOutputTokens: 600,
          models: [{ model: primary }, { model: fallback }],
        }),
      ).rejects.toMatchObject({
        name: "AiUnavailableError",
        reason: "busy",
      });
    });

    it("moves to next model when primary returns an empty stream", async () => {
      const primary = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "" },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });
      const fallback = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              { type: "stream-start", warnings: [] },
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Fallback text" },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });

      const stream = await streamAnswer({
        instructions: "Tutor",
        messages,
        maxOutputTokens: 600,
        models: [{ model: primary }, { model: fallback }],
      });

      expect(await collectText(stream)).toBe("Fallback text");
      expect(fallback.doStreamCalls).toHaveLength(1);
    });

    it("treats a provider that hangs as busy: next model before the first text, error after it", async () => {
      const hanging = (chunks: LanguageModelV4StreamPart[]) =>
        new MockLanguageModelV4({
          doStream: async ({ abortSignal }) => ({
            stream: new ReadableStream<LanguageModelV4StreamPart>({
              start(controller) {
                for (const chunk of chunks) controller.enqueue(chunk);
                abortSignal?.addEventListener("abort", () => controller.error(abortSignal.reason));
              },
            }),
          }),
        });
      const start: LanguageModelV4StreamPart = { type: "stream-start", warnings: [] };
      const fallback = new MockLanguageModelV4({
        doStream: async () => ({
          stream: simulateReadableStream({
            chunks: [
              start,
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Fallback text" },
              { type: "text-end", id: "t1" },
              { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage: USAGE },
            ],
          }),
        }),
      });
      const timeout = { firstChunkMs: 50, chunkMs: 50 };
      const base = { instructions: "Tutor", messages, maxOutputTokens: 600, timeout };

      const saved = await streamAnswer({ ...base, models: [{ model: hanging([start]) }, { model: fallback }] });
      expect(await collectText(saved)).toBe("Fallback text");

      const cut = await streamAnswer({
        ...base,
        models: [
          {
            model: hanging([
              start,
              { type: "text-start", id: "t1" },
              { type: "text-delta", id: "t1", delta: "Half an ans" },
            ]),
          },
        ],
      });
      await expect(collectText(cut)).rejects.toMatchObject({ name: "AiUnavailableError", reason: "busy" });
    });
  });
});
