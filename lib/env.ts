import "server-only";
import { parseServerEnv } from "@/lib/envSchema";

function parseOptionalEmail(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim().toLowerCase();
  return trimmed ? trimmed : undefined;
}

/**
 * Validated server environment. Importing this module fails fast (at boot / first use)
 * when a required variable is missing or malformed, instead of failing deep inside a request.
 * Never import this from client components.
 *
 * WARNING: Never set `DEMO_ADMIN_EMAIL` in production. Even if set, admin demo sign-in is
 * disabled whenever `VERCEL_ENV === "production"`.
 */
export const env = {
  ...parseServerEnv(process.env),
  DEMO_ADMIN_EMAIL: parseOptionalEmail(process.env.DEMO_ADMIN_EMAIL),
};
