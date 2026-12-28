import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME = "weave_admin";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

export type AdminSessionPayload = {
  userId: string;
  /** Unix timestamp in seconds when the session expires. */
  expiresAt: number;
};

const ADMIN_SIGNATURE_PREFIX = "admin.";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXPIRY_PATTERN = /^\d+$/;

function computeAdminSignature(userId: string, expiryStr: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${ADMIN_SIGNATURE_PREFIX}${userId}.${expiryStr}`)
    .digest("base64url");
}

function parseUnverifiedAdminToken(
  token: string,
): { userId: string; expiryStr: string; parsed: AdminSessionPayload; signature: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }

  const [userId, expiryStr, signature] = parts;
  if (!userId || !expiryStr || !signature) {
    return null;
  }

  if (!UUID_PATTERN.test(userId) || !EXPIRY_PATTERN.test(expiryStr)) {
    return null;
  }

  const expiresAt = Number.parseInt(expiryStr, 10);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  return {
    userId,
    expiryStr,
    parsed: { userId, expiresAt },
    signature,
  };
}

/**
 * Signs `userId.expiry` with HMAC-SHA256 over `"admin." + userId + "." + expiry`.
 * The domain prefix prevents a student or faculty token from ever verifying as an admin token.
 */
export function signAdminToken(
  userId: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const expiresAt = nowSeconds + ADMIN_SESSION_MAX_AGE_SECONDS;
  const expiryStr = String(expiresAt);
  const signature = computeAdminSignature(userId, expiryStr, secret);
  return `${userId}.${expiryStr}.${signature}`;
}

/**
 * Verifies the cookie format, expiry, and HMAC-SHA256 signature in constant time.
 */
export function verifyAdminToken(token: string, secret: string): AdminSessionPayload | null {
  if (!secret) {
    return null;
  }

  const unverified = parseUnverifiedAdminToken(token);
  if (!unverified) {
    return null;
  }

  const expectedSig = computeAdminSignature(unverified.userId, unverified.expiryStr, secret);
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const actualBuf = Buffer.from(unverified.signature, "utf8");

  if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
    return null;
  }

  return unverified.parsed;
}

/**
 * Lightweight format + expiry check (used by proxy when no secret is configured).
 */
export function hasValidAdminSessionFormat(token: string): boolean {
  return parseUnverifiedAdminToken(token) !== null;
}
