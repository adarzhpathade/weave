import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "./cookie";
import {
  FACULTY_SESSION_MAX_AGE_SECONDS,
  hasValidFacultySessionFormat,
  signFacultyToken,
  verifyFacultyToken,
} from "./facultyCookie";

const TEST_SECRET = "test-session-secret-at-least-32-chars-long";
const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

describe("faculty session cookie token", () => {
  it("signs and verifies a valid token", () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signFacultyToken(USER_ID, TEST_SECRET, now);

    expect(hasValidFacultySessionFormat(token)).toBe(true);
    expect(verifyFacultyToken(token, TEST_SECRET)).toEqual({
      userId: USER_ID,
      expiresAt: now + FACULTY_SESSION_MAX_AGE_SECONDS,
    });
  });

  it("rejects tokens signed with a different secret", () => {
    const token = signFacultyToken(USER_ID, TEST_SECRET);
    expect(verifyFacultyToken(token, "wrong-secret-value-for-testing-1234")).toBeNull();
  });

  it("rejects tampered payloads", () => {
    const token = signFacultyToken(USER_ID, TEST_SECRET);
    const tampered = token.replace(USER_ID, "33333333-3333-4333-8333-333333333333");
    expect(verifyFacultyToken(tampered, TEST_SECRET)).toBeNull();
  });

  it("rejects expired tokens", () => {
    const expiredNow = Math.floor(Date.now() / 1000) - FACULTY_SESSION_MAX_AGE_SECONDS - 10;
    const token = signFacultyToken(USER_ID, TEST_SECRET, expiredNow);
    expect(hasValidFacultySessionFormat(token)).toBe(false);
    expect(verifyFacultyToken(token, TEST_SECRET)).toBeNull();
  });

  it("rejects malformed tokens", () => {
    expect(verifyFacultyToken("", TEST_SECRET)).toBeNull();
    expect(verifyFacultyToken("not-a-valid-token", TEST_SECRET)).toBeNull();
    expect(verifyFacultyToken("bad-uuid.9999999999.sig", TEST_SECRET)).toBeNull();
    expect(verifyFacultyToken(signFacultyToken(USER_ID, TEST_SECRET), "")).toBeNull();
  });

  it("never accepts a student token as a faculty token and vice versa", () => {
    const studentToken = signSessionToken(STUDENT_ID, USER_ID, TEST_SECRET);
    const facultyToken = signFacultyToken(USER_ID, TEST_SECRET);

    expect(verifyFacultyToken(studentToken, TEST_SECRET)).toBeNull();
    expect(verifySessionToken(facultyToken, TEST_SECRET)).toBeNull();

    // Even a 3-part token signed without the "faculty." domain prefix must be rejected.
    const expiresAt = Math.floor(Date.now() / 1000) + FACULTY_SESSION_MAX_AGE_SECONDS;
    const unprefixedSig = createHmac("sha256", TEST_SECRET)
      .update(`${USER_ID}.${expiresAt}`)
      .digest("base64url");
    expect(verifyFacultyToken(`${USER_ID}.${expiresAt}.${unprefixedSig}`, TEST_SECRET)).toBeNull();
  });
});
