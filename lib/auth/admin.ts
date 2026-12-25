import "server-only";
import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  signAdminToken,
  verifyAdminToken,
  type AdminSessionPayload,
} from "./adminCookie";
import { SESSION_COOKIE_NAME } from "./cookie";
import { FACULTY_COOKIE_NAME } from "./facultyCookie";

export type { AdminSessionPayload };

export type SessionAdmin = {
  userId: string;
  name: string;
  email: string;
};

export type AdminUserByEmail = {
  id: string;
  email: string;
  name: string;
};

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error("SESSION_SECRET environment variable is required.");
  }
  return secret;
}

function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/**
 * Sets the signed httpOnly `weave_admin` cookie for 12 hours and clears any
 * student or faculty session cookies so only one role cookie is active at a time.
 */
export async function createAdminSession(userId: string): Promise<void> {
  const token = signAdminToken(userId, getSessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(
    ADMIN_COOKIE_NAME,
    token,
    sessionCookieOptions(ADMIN_SESSION_MAX_AGE_SECONDS),
  );
  cookieStore.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
  cookieStore.set(FACULTY_COOKIE_NAME, "", sessionCookieOptions(0));
}

/**
 * Reads and verifies the `weave_admin` cookie. Returns null if missing,
 * expired, malformed, or tampered with.
 */
export async function readAdminSession(): Promise<AdminSessionPayload | null> {
  await connection();
  const cookieStore = await cookies();
  const raw = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!raw) {
    return null;
  }

  return verifyAdminToken(raw, getSessionSecret());
}

/**
 * Clears the `weave_admin` cookie.
 */
export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, "", sessionCookieOptions(0));
}

/**
 * Looks up an admin user by email (normalized lowercase).
 */
export async function getAdminUserByEmail(email: string): Promise<AdminUserByEmail | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
    })
    .from(users)
    .where(and(eq(users.email, normalized), eq(users.role, "admin")))
    .limit(1);

  return row ?? null;
}

/**
 * Resolves the signed-in admin user and re-checks `role = 'admin'` in the DB.
 * Memoized per request with React `cache()`.
 */
export const getSessionAdmin = cache(async (): Promise<SessionAdmin | null> => {
  const session = await readAdminSession();
  if (!session) {
    return null;
  }

  const [row] = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(and(eq(users.id, session.userId), eq(users.role, "admin")))
    .limit(1);

  return row ?? null;
});
