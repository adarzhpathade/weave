import { createHmac, timingSafeEqual } from "node:crypto";

export const FACULTY_COOKIE_NAME = "weave_faculty";
export const FACULTY_SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export type FacultySessionPayload = {
  userId: string;
  /** Unix timestamp in seconds when the session expires. */
  expiresAt: number;
};

const FACULTY_SIGNATURE_PREFIX = "faculty.";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXPIRY_PATTERN = /^\d+$/;

function computeFacultySignature(userId: string, expiryStr: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${FACULTY_SIGNATURE_PREFIX}${userId}.${expiryStr}`)
    .digest("base64url");
}

function parseUnverifiedFacultyToken(
  token: string,
): { userId: string; expiryStr: string; parsed: FacultySessionPayload; signature: string } | null {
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
 * Signs `userId.expiry` with HMAC-SHA256 over `"faculty." + userId + "." + expiry`.
 * The domain prefix prevents a student token from ever verifying as a faculty token.
 */
export function signFacultyToken(
  userId: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const expiresAt = nowSeconds + FACULTY_SESSION_MAX_AGE_SECONDS;
  const expiryStr = String(expiresAt);
  const signature = computeFacultySignature(userId, expiryStr, secret);
  return `${userId}.${expiryStr}.${signature}`;
}

/**
 * Verifies the cookie format, expiry, and HMAC-SHA256 signature in constant time.
 */
export function verifyFacultyToken(token: string, secret: string): FacultySessionPayload | null {
  if (!secret) {
    return null;
  }

  const unverified = parseUnverifiedFacultyToken(token);
  if (!unverified) {
    return null;
  }

  const expectedSig = computeFacultySignature(unverified.userId, unverified.expiryStr, secret);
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
export function hasValidFacultySessionFormat(token: string): boolean {
  return parseUnverifiedFacultyToken(token) !== null;
}
