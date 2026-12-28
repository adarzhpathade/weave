import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { aiUsage } from "@/lib/db/schema";
import { AI_LIMITS } from "./config";

export type AiUsageKind = "tutor" | "quiz";

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/**
 * Returns today's calendar day in IST (`Asia/Kolkata`) formatted as `YYYY-MM-DD`.
 */
export function getIstDateString(referenceDate: Date = new Date()): string {
  const ist = new Date(referenceDate.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const day = String(ist.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getLimitsForKind(kind: AiUsageKind): { studentLimit: number; globalLimit: number } {
  return kind === "tutor"
    ? {
        studentLimit: AI_LIMITS.tutorPerStudentPerDay,
        globalLimit: AI_LIMITS.tutorPerDay,
      }
    : {
        studentLimit: AI_LIMITS.quizPerStudentPerDay,
        globalLimit: AI_LIMITS.quizPerDay,
      };
}

export async function getUsage(
  userId: string,
  kind: AiUsageKind,
): Promise<{ used: number; limit: number }> {
  const day = getIstDateString();
  const { studentLimit } = getLimitsForKind(kind);

  const [row] = await db
    .select({ count: aiUsage.count })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, day), eq(aiUsage.kind, kind)))
    .limit(1);

  return {
    used: row?.count ?? 0,
    limit: studentLimit,
  };
}

/**
 * Atomically consumes one quota unit for `(userId, today IST, kind)` in a
 * single SQL statement checking both the global daily cap and the per-student
 * daily cap.
 */
export async function consumeQuota(
  userId: string,
  kind: AiUsageKind,
): Promise<
  | { ok: true; used: number; limit: number }
  | { ok: false; reason: "student" | "global"; limit: number }
> {
  const day = getIstDateString();
  const { studentLimit, globalLimit } = getLimitsForKind(kind);

  const result = await db.execute<{ count: number }>(sql`
    INSERT INTO ${aiUsage} (user_id, day, kind, count)
    SELECT ${userId}, ${day}::date, ${kind}::ai_usage_kind, 1
    WHERE (
      SELECT COALESCE(SUM(count), 0)
      FROM ${aiUsage}
      WHERE day = ${day}::date AND kind = ${kind}::ai_usage_kind
    ) < ${globalLimit}
    ON CONFLICT (user_id, day, kind)
    DO UPDATE SET
      count = ai_usage.count + 1,
      updated_at = NOW()
    WHERE ai_usage.count < ${studentLimit}
    RETURNING count
  `);

  const consumed = result.rows[0];
  if (consumed) {
    return {
      ok: true,
      used: Number(consumed.count),
      limit: studentLimit,
    };
  }

  const current = await getUsage(userId, kind);
  if (current.used >= studentLimit) {
    return {
      ok: false,
      reason: "student",
      limit: studentLimit,
    };
  }

  return {
    ok: false,
    reason: "global",
    limit: globalLimit,
  };
}

/**
 * Refunds one quota unit after a failed AI call, clamping at 0.
 */
export async function refundQuota(userId: string, kind: AiUsageKind): Promise<void> {
  const day = getIstDateString();
  await db
    .update(aiUsage)
    .set({
      count: sql`GREATEST(${aiUsage.count} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(aiUsage.userId, userId),
        eq(aiUsage.day, day),
        eq(aiUsage.kind, kind),
        gt(aiUsage.count, 0),
      ),
    );
}
