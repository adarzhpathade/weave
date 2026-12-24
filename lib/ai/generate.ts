import "server-only";
import { generateText, Output, streamText, type ModelMessage } from "ai";
import type { z } from "zod";
import { getModels, type AiTask, type ModelChoice } from "./config";
import { AiUnavailableError, getSafeAiErrorSummary, toAiError } from "./errors";

/** A provider that hangs counts as busy, so the next model gets its turn. */
const QUIZ_TIMEOUT_MS = 60_000;
const ANSWER_TIMEOUT = { firstChunkMs: 20_000, chunkMs: 20_000 } as const;

/**
 * Generates a Zod-validated structured object, trying each model choice once
 * with `maxRetries: 0` and falling back on failure.
 */
export async function generateStructured<T>(input: {
  task: AiTask;
  schema: z.ZodType<T>;
  instructions: string;
  prompt: string;
  maxOutputTokens: number;
  models?: ModelChoice[];
}): Promise<T> {
  const models = input.models ?? getModels(input.task);
  if (models.length === 0) {
    throw new AiUnavailableError("not_configured");
  }

  let lastError: AiUnavailableError | null = null;

  for (const choice of models) {
    try {
      const result = await generateText({
        model: choice.model,
        providerOptions: choice.providerOptions,
        instructions: input.instructions,
        prompt: input.prompt,
        maxOutputTokens: input.maxOutputTokens,
        maxRetries: 0,
        timeout: QUIZ_TIMEOUT_MS,
        output: Output.object<T>({ schema: input.schema }),
      });

      return result.output;
    } catch (error) {
      lastError = toAiError(error);
      console.warn("AI generateStructured attempt failed:", getSafeAiErrorSummary(error));
    }
  }

  throw lastError ?? new AiUnavailableError("failed");
}

/**
 * Streams a text answer, trying each model choice once with `maxRetries: 0`.
 * Resolves only after the first non-empty text delta arrives; errors or empty
 * streams before the first text delta fall back to the next model. Errors
 * arriving after the first text delta throw `AiUnavailableError` from the
 * returned iterable.
 */
export async function streamAnswer(input: {
  instructions: string;
  messages: ModelMessage[];
  maxOutputTokens: number;
  abortSignal?: AbortSignal;
  models?: ModelChoice[];
  timeout?: { firstChunkMs: number; chunkMs: number };
}): Promise<AsyncIterable<string>> {
  const models = input.models ?? getModels("tutor");
  if (models.length === 0) {
    throw new AiUnavailableError("not_configured");
  }

  let lastError: AiUnavailableError | null = null;

  for (const choice of models) {
    if (input.abortSignal?.aborted) {
      throw toAiError(input.abortSignal.reason ?? new DOMException("Aborted", "AbortError"));
    }

    let result;
    try {
      result = streamText({
        model: choice.model,
        providerOptions: choice.providerOptions,
        instructions: input.instructions,
        messages: input.messages,
        maxOutputTokens: input.maxOutputTokens,
        maxRetries: 0,
        timeout: input.timeout ?? ANSWER_TIMEOUT,
        abortSignal: input.abortSignal,
        onError: () => {
          // Errors are observed via `result.stream` parts and logged safely below.
        },
      });
    } catch (error) {
      if (input.abortSignal?.aborted) {
        throw toAiError(error);
      }
      lastError = toAiError(error);
      console.warn("AI streamAnswer start failed:", getSafeAiErrorSummary(error));
      continue;
    }

    const iterator = result.stream[Symbol.asyncIterator]();
    let firstText: string | null = null;
    let preFirstTextError: AiUnavailableError | null = null;

    try {
      while (true) {
        const next = await iterator.next();
        if (next.done) {
          break;
        }
        const part = next.value;
        if (part.type === "error") {
          preFirstTextError = toAiError(part.error);
          console.warn("AI streamAnswer error before first text:", getSafeAiErrorSummary(part.error));
          break;
        }
        if (part.type === "abort" && !input.abortSignal?.aborted) {
          preFirstTextError = new AiUnavailableError("busy");
          console.warn("AI streamAnswer timed out before first text.");
          break;
        }
        if (part.type === "text-delta" && part.text.length > 0) {
          firstText = part.text;
          break;
        }
      }
    } catch (error) {
      if (input.abortSignal?.aborted) {
        await iterator.return?.().catch(() => {});
        throw toAiError(error);
      }
      preFirstTextError = toAiError(error);
      console.warn("AI streamAnswer threw before first text:", getSafeAiErrorSummary(error));
    }

    if (firstText === null) {
      await iterator.return?.().catch(() => {});
      lastError = preFirstTextError ?? new AiUnavailableError("failed");
      continue;
    }

    const initialChunk = firstText;

    async function* iterateText(): AsyncIterable<string> {
      try {
        yield initialChunk;
        while (true) {
          const next = await iterator.next();
          if (next.done) {
            break;
          }
          const part = next.value;
          if (part.type === "error") {
            console.warn(
              "AI streamAnswer error after first text:",
              getSafeAiErrorSummary(part.error),
            );
            throw toAiError(part.error);
          }
          if (part.type === "abort" && !input.abortSignal?.aborted) {
            // Our own timeout, not the student's "Stop": a cut answer must not look finished.
            console.warn("AI streamAnswer timed out after first text.");
            throw new AiUnavailableError("busy");
          }
          if (part.type === "text-delta" && part.text.length > 0) {
            yield part.text;
          }
        }
      } catch (error) {
        throw toAiError(error);
      } finally {
        await iterator.return?.().catch(() => {});
      }
    }

    return iterateText();
  }

  throw lastError ?? new AiUnavailableError("failed");
}
