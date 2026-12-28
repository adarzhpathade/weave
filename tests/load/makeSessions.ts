import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import { neon } from "@neondatabase/serverless";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { signSessionToken } from "../../lib/auth/cookie";
import { students } from "../../lib/db/schema/people";

loadEnvConfig(process.cwd());

const FORBIDDEN_HOST = "weave-sigma-sepia.vercel.app";

function assertSafeTarget(): void {
  const candidate = process.env.BASE_URL?.trim() || process.env.E2E_BASE_URL?.trim();
  if (!candidate) return;
  const host = new URL(candidate).hostname.toLowerCase();
  if (host === FORBIDDEN_HOST || host.endsWith(".vercel.app")) {
    throw new Error(`Refusing to generate load-test sessions for "${host}".`);
  }
}

async function main(): Promise<void> {
  assertSafeTarget();

  const databaseUrl = process.env.DATABASE_URL?.trim();
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required.");
  }
  if (!sessionSecret) {
    throw new Error("SESSION_SECRET is required.");
  }

  const limit = Number.parseInt(process.env.LOAD_SESSION_LIMIT ?? "200", 10);
  const db = drizzle({ client: neon(databaseUrl) });

  const rows = await db
    .select({
      studentId: students.id,
      userId: students.userId,
      email: students.email,
    })
    .from(students)
    .where(and(eq(students.status, "active"), isNotNull(students.userId)))
    .orderBy(asc(students.enrollmentNo))
    .limit(Number.isFinite(limit) && limit > 0 ? limit : 200);

  if (rows.length === 0) {
    throw new Error("No active students with a linked user_id found.");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const sessions = rows
    .filter((row): row is { studentId: string; userId: string; email: string } => Boolean(row.userId))
    .map((row) => ({
      studentId: row.studentId,
      email: row.email,
      token: signSessionToken(row.studentId, row.userId, sessionSecret, nowSeconds),
    }));

  const outPath = resolve(process.cwd(), "tests/load/sessions.json");
  await writeFile(outPath, `${JSON.stringify(sessions, null, 2)}\n`, "utf8");
  console.log(`Wrote ${sessions.length} signed student sessions to ${outPath}`);
}

main().catch((error) => {
  console.error("makeSessions failed:", error);
  process.exitCode = 1;
});
