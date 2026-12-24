import { APICallError, LoadAPIKeyError, RetryError, StreamProviderError } from "ai";
import { describe, expect, it } from "vitest";
import { AiUnavailableError, getSafeAiErrorSummary, toAiError } from "./errors";

describe("lib/ai/errors", () => {
  it("preserves an existing AiUnavailableError instance", () => {
    const err = new AiUnavailableError("busy");
    expect(toAiError(err)).toBe(err);
  });

  it("maps LoadAPIKeyError to not_configured", () => {
    const err = new LoadAPIKeyError({ message: "Missing key" });
    const mapped = toAiError(err);
    expect(mapped).toBeInstanceOf(AiUnavailableError);
    expect(mapped.reason).toBe("not_configured");
  });

  it("maps 429, 408, 5xx, timeouts, and rate-limit RetryErrors to busy", () => {
    const api429 = new APICallError({
      message: "Too many requests",
      url: "https://api.example.test",
      requestBodyValues: {},
      statusCode: 429,
      isRetryable: true,
    });
    expect(toAiError(api429).reason).toBe("busy");

    const api502 = new APICallError({
      message: "Bad gateway",
      url: "https://api.example.test",
      requestBodyValues: {},
      statusCode: 502,
      isRetryable: true,
    });
    expect(toAiError(api502).reason).toBe("busy");

    const stream503 = new StreamProviderError({
      message: "Unavailable",
      statusCode: 503,
      isRetryable: true,
    });
    expect(toAiError(stream503).reason).toBe("busy");

    const retry429 = new RetryError({
      message: "Failed after retries",
      reason: "maxRetriesExceeded",
      errors: [api429],
    });
    expect(toAiError(retry429).reason).toBe("busy");

    const timeoutErr = new DOMException("Timed out", "TimeoutError");
    expect(toAiError(timeoutErr).reason).toBe("busy");
  });

  it("maps non-transient errors to failed", () => {
    const api400 = new APICallError({
      message: "Invalid request",
      url: "https://api.example.test",
      requestBodyValues: {},
      statusCode: 400,
      isRetryable: false,
    });
    expect(toAiError(api400).reason).toBe("failed");
    expect(toAiError(new Error("Unexpected parse issue")).reason).toBe("failed");
  });

  it("formats safe error summaries without leaking message bodies", () => {
    const api429 = new APICallError({
      message: "Secret prompt leaked here",
      url: "https://api.example.test",
      requestBodyValues: {},
      statusCode: 429,
      isRetryable: true,
    });
    const summary = getSafeAiErrorSummary(api429);
    expect(summary).toContain("429");
    expect(summary).not.toContain("Secret prompt");
  });
});
