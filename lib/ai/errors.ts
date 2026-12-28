import { APICallError, LoadAPIKeyError, RetryError, StreamProviderError } from "ai";

export type AiUnavailableReason = "not_configured" | "busy" | "failed";

const ERROR_MESSAGES: Record<AiUnavailableReason, string> = {
  not_configured: "AI isn't set up yet.",
  busy: "AI is busy right now. Please try again in a moment.",
  failed: "Couldn't complete the AI request. Please try again.",
};

export class AiUnavailableError extends Error {
  constructor(readonly reason: AiUnavailableReason) {
    super(ERROR_MESSAGES[reason]);
    this.name = "AiUnavailableError";
  }
}

const BUSY_NETWORK_CODES = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "ECONNREFUSED",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
]);

const BUSY_MESSAGE_PATTERN =
  /\b429\b|rate.?limit|too many requests|timed?\s*out|timeout|overloaded|capacity|service unavailable|bad gateway|gateway timeout/i;

function isBusyStatusCode(statusCode: number | undefined): boolean {
  if (statusCode === undefined) {
    return false;
  }
  return statusCode === 429 || statusCode === 408 || (statusCode >= 500 && statusCode < 600);
}

function extractStatusCode(error: unknown): number | undefined {
  if (APICallError.isInstance(error) || StreamProviderError.isInstance(error)) {
    return error.statusCode;
  }
  if (!error || typeof error !== "object") {
    return undefined;
  }
  const record = error as { statusCode?: unknown; status?: unknown };
  if (typeof record.statusCode === "number") {
    return record.statusCode;
  }
  if (typeof record.status === "number") {
    return record.status;
  }
  return undefined;
}

function classifyError(error: unknown, visited: Set<unknown>, depth: number): AiUnavailableReason | null {
  if (!error || depth > 5 || visited.has(error)) {
    return null;
  }
  visited.add(error);

  if (error instanceof AiUnavailableError) {
    return error.reason;
  }

  if (LoadAPIKeyError.isInstance(error)) {
    return "not_configured";
  }

  const statusCode = extractStatusCode(error);
  if (isBusyStatusCode(statusCode)) {
    return "busy";
  }

  if (error instanceof Error) {
    if (error.name === "TimeoutError") {
      return "busy";
    }
    const withCode = error as Error & { code?: unknown };
    if (typeof withCode.code === "string" && BUSY_NETWORK_CODES.has(withCode.code)) {
      return "busy";
    }
    if (BUSY_MESSAGE_PATTERN.test(error.message)) {
      return "busy";
    }
  } else if (typeof error === "object") {
    const record = error as { code?: unknown; name?: unknown; message?: unknown };
    if (record.name === "TimeoutError") {
      return "busy";
    }
    if (typeof record.code === "string" && BUSY_NETWORK_CODES.has(record.code)) {
      return "busy";
    }
    if (typeof record.message === "string" && BUSY_MESSAGE_PATTERN.test(record.message)) {
      return "busy";
    }
  }

  if (RetryError.isInstance(error) && error.lastError) {
    const nested = classifyError(error.lastError, visited, depth + 1);
    if (nested) {
      return nested;
    }
  }

  if (typeof error === "object" && "cause" in error && error.cause !== undefined) {
    return classifyError(error.cause, visited, depth + 1);
  }

  return null;
}

/**
 * Maps any provider, network, or SDK error to a safe `AiUnavailableError`
 * without leaking prompts, notes, or keys.
 */
export function toAiError(error: unknown): AiUnavailableError {
  if (error instanceof AiUnavailableError) {
    return error;
  }
  const reason = classifyError(error, new Set(), 0) ?? "failed";
  return new AiUnavailableError(reason);
}

/**
 * Returns only the error name and HTTP status (if any) for safe server logs.
 */
export function getSafeAiErrorSummary(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const status = extractStatusCode(error);
  return status !== undefined ? `${name} (${status})` : name;
}
