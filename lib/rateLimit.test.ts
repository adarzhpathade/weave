import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hitRateLimit } from "./rateLimit";

vi.mock("server-only", () => ({}));

let capturedValues: { key: string; expiresAt: Date } | null = null;
let returningRows: Array<{ count: number }> = [{ count: 1 }];

const mockReturning = vi.fn(async () => returningRows);
const mockOnConflictDoUpdate = vi.fn(() => ({ returning: mockReturning }));
const mockValues = vi.fn((vals: { key: string; expiresAt: Date }) => {
  capturedValues = vals;
  return { onConflictDoUpdate: mockOnConflictDoUpdate };
});
const mockInsert = vi.fn(() => ({ values: mockValues }));

vi.mock("@/lib/db", () => ({
  db: {
    insert: () => mockInsert(),
  },
}));

vi.mock("@/lib/db/schema", () => ({
  rateLimits: {
    key: "rl.key",
    count: "rl.count",
  },
}));

describe("hitRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T10:00:15.000Z"));
    capturedValues = null;
    returningRows = [{ count: 1 }];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests within the window limit and hashes the subject", async () => {
    returningRows = [{ count: 5 }];
    const result = await hitRateLimit({
      action: "notes.save",
      subject: "student-secret-id-123",
      limit: 120,
      windowSeconds: 60,
    });

    expect(result).toEqual({ allowed: true, retryAfterSeconds: 45 });
    expect(capturedValues).not.toBeNull();
    expect(capturedValues!.key).toMatch(/^notes\.save:[0-9a-f]{32}:\d+$/);
    expect(capturedValues!.key).not.toContain("student-secret-id-123");
    expect(capturedValues!.expiresAt.toISOString()).toBe("2026-12-25T10:01:00.000Z");
  });

  it("blocks requests when count exceeds the limit", async () => {
    returningRows = [{ count: 31 }];
    const result = await hitRateLimit({
      action: "profile.updateNotify",
      subject: "student-1",
      limit: 30,
      windowSeconds: 60,
    });

    expect(result).toEqual({ allowed: false, retryAfterSeconds: 45 });
  });

  it("allows exact boundary count equal to limit", async () => {
    returningRows = [{ count: 30 }];
    const result = await hitRateLimit({
      action: "profile.updateNotify",
      subject: "student-1",
      limit: 30,
      windowSeconds: 60,
    });

    expect(result).toEqual({ allowed: true, retryAfterSeconds: 45 });
  });

  it("throws when the database does not return a counter row", async () => {
    returningRows = [];
    await expect(
      hitRateLimit({
        action: "push.save",
        subject: "student-1",
        limit: 30,
        windowSeconds: 60,
      }),
    ).rejects.toThrow("Rate limit counter was not saved.");
  });
});
