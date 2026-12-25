import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rateLimits } from "@/lib/db/schema";

export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

/**
 * Counts one request in a fixed window and says whether it is still allowed.
 * The counter lives in Postgres, so it holds across server instances.
 * `subject` (an email, a student id) is hashed and never stored in plain text.
 */
export async function hitRateLimit(input: {
  action: string;
  subject: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const windowMs = input.windowSeconds * 1000;
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const expiresAt = new Date(windowStart + windowMs);
  const subjectHash = createHash("sha256").update(input.subject).digest("hex").slice(0, 32);

  const [row] = await db
    .insert(rateLimits)
    .values({ key: `${input.action}:${subjectHash}:${windowStart}`, expiresAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: { count: sql`${rateLimits.count} + 1`, updatedAt: new Date(now) },
    })
    .returning({ count: rateLimits.count });

  if (!row) {
    throw new Error("Rate limit counter was not saved.");
  }
  return {
    allowed: row.count <= input.limit,
    retryAfterSeconds: Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000)),
  };
}
