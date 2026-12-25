import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ADMIN_SESSION_MAX_AGE_SECONDS,
  hasValidAdminSessionFormat,
  signAdminToken,
  verifyAdminToken,
} from "./adminCookie";
import { signSessionToken, verifySessionToken } from "./cookie";
import { signFacultyToken, verifyFacultyToken } from "./facultyCookie";

const TEST_SECRET = "test-session-secret-at-least-32-chars-long";
const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

describe("admin session cookie token", () => {
  it("signs and verifies a valid 12-hour token", () => {
    expect(ADMIN_SESSION_MAX_AGE_SECONDS).toBe(12 * 60 * 60);
    const now = Math.floor(Date.now() / 1000);
    const token = signAdminToken(USER_ID, TEST_SECRET, now);

    expect(hasValidAdminSessionFormat(token)).toBe(true);
    expect(verifyAdminToken(token, TEST_SECRET)).toEqual({
      userId: USER_ID,
      expiresAt: now + ADMIN_SESSION_MAX_AGE_SECONDS,
    });
  });

  it("rejects tokens signed with a different secret", () => {
    const token = signAdminToken(USER_ID, TEST_SECRET);
    expect(verifyAdminToken(token, "wrong-secret-value-for-testing-1234")).toBeNull();
  });

  it("rejects tampered payloads", () => {
    const token = signAdminToken(USER_ID, TEST_SECRET);
    const tampered = token.replace(USER_ID, "33333333-3333-4333-8333-333333333333");
    expect(verifyAdminToken(tampered, TEST_SECRET)).toBeNull();
  });

  it("rejects expired tokens", () => {
    const expiredNow = Math.floor(Date.now() / 1000) - ADMIN_SESSION_MAX_AGE_SECONDS - 10;
    const token = signAdminToken(USER_ID, TEST_SECRET, expiredNow);
    expect(hasValidAdminSessionFormat(token)).toBe(false);
    expect(verifyAdminToken(token, TEST_SECRET)).toBeNull();
  });

  it("rejects malformed tokens", () => {
    expect(verifyAdminToken("", TEST_SECRET)).toBeNull();
    expect(verifyAdminToken("not-a-valid-token", TEST_SECRET)).toBeNull();
    expect(verifyAdminToken("bad-uuid.9999999999.sig", TEST_SECRET)).toBeNull();
    expect(verifyAdminToken(signAdminToken(USER_ID, TEST_SECRET), "")).toBeNull();
  });

  it("never accepts a student or faculty token as an admin token and vice versa", () => {
    const studentToken = signSessionToken(STUDENT_ID, USER_ID, TEST_SECRET);
    const facultyToken = signFacultyToken(USER_ID, TEST_SECRET);
    const adminToken = signAdminToken(USER_ID, TEST_SECRET);

    expect(verifyAdminToken(studentToken, TEST_SECRET)).toBeNull();
    expect(verifyAdminToken(facultyToken, TEST_SECRET)).toBeNull();
    expect(verifySessionToken(adminToken, TEST_SECRET)).toBeNull();
    expect(verifyFacultyToken(adminToken, TEST_SECRET)).toBeNull();

    // Even a 3-part token signed without the "admin." domain prefix must be rejected.
    const expiresAt = Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE_SECONDS;
    const unprefixedSig = createHmac("sha256", TEST_SECRET)
      .update(`${USER_ID}.${expiresAt}`)
      .digest("base64url");
    expect(verifyAdminToken(`${USER_ID}.${expiresAt}.${unprefixedSig}`, TEST_SECRET)).toBeNull();
  });
});
