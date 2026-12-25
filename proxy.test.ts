import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, signAdminToken } from "@/lib/auth/adminCookie";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/cookie";
import { FACULTY_COOKIE_NAME, signFacultyToken } from "@/lib/auth/facultyCookie";
import { proxy } from "./proxy";

const TEST_SECRET = "test-session-secret-at-least-32-chars-long";
const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";

function makeRequest(path: string, cookie?: { name: string; value: string }): NextRequest {
  const headers = new Headers();
  if (cookie) {
    headers.set("cookie", `${cookie.name}=${cookie.value}`);
  }
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

function redirectLocation(res: Response): string | null {
  const location = res.headers.get("location");
  return location ? new URL(location).pathname : null;
}

describe("proxy role routing and guards", () => {
  const prevSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    if (prevSecret === undefined) {
      delete process.env.SESSION_SECRET;
    } else {
      process.env.SESSION_SECRET = prevSecret;
    }
  });

  it("allows admins onto /admin and /admin/* and redirects others away", () => {
    const adminCookie = { name: ADMIN_COOKIE_NAME, value: signAdminToken(USER_ID, TEST_SECRET) };
    const facultyCookie = {
      name: FACULTY_COOKIE_NAME,
      value: signFacultyToken(USER_ID, TEST_SECRET),
    };
    const studentCookie = {
      name: SESSION_COOKIE_NAME,
      value: signSessionToken(STUDENT_ID, USER_ID, TEST_SECRET),
    };

    expect(proxy(makeRequest("/admin", adminCookie)).status).toBe(200);
    expect(proxy(makeRequest("/admin/students", adminCookie)).status).toBe(200);

    expect(redirectLocation(proxy(makeRequest("/admin", facultyCookie)))).toBe("/faculty");
    expect(redirectLocation(proxy(makeRequest("/admin/classes", studentCookie)))).toBe("/home");
    expect(redirectLocation(proxy(makeRequest("/admin")))).toBe("/login");
  });

  it("redirects signed-in admins on /login, /faculty, and student pages to /admin", () => {
    const adminCookie = { name: ADMIN_COOKIE_NAME, value: signAdminToken(USER_ID, TEST_SECRET) };

    expect(redirectLocation(proxy(makeRequest("/login", adminCookie)))).toBe("/admin");
    expect(redirectLocation(proxy(makeRequest("/faculty", adminCookie)))).toBe("/admin");
    expect(redirectLocation(proxy(makeRequest("/home", adminCookie)))).toBe("/admin");
    expect(redirectLocation(proxy(makeRequest("/", adminCookie)))).toBe("/admin");
  });

  it("clears all three role cookies on /login?expired=1", () => {
    const adminCookie = { name: ADMIN_COOKIE_NAME, value: signAdminToken(USER_ID, TEST_SECRET) };
    const res = proxy(makeRequest("/login?expired=1", adminCookie));

    expect(res.status).toBe(200);
    const setCookies = res.headers.getSetCookie().join(";");
    expect(setCookies).toContain(`${ADMIN_COOKIE_NAME}=`);
    expect(setCookies).toContain(`${FACULTY_COOKIE_NAME}=`);
    expect(setCookies).toContain(`${SESSION_COOKIE_NAME}=`);
  });

  it("keeps /api/files/* and /api/tutor closed for admins", () => {
    const adminCookie = { name: ADMIN_COOKIE_NAME, value: signAdminToken(USER_ID, TEST_SECRET) };
    const facultyCookie = {
      name: FACULTY_COOKIE_NAME,
      value: signFacultyToken(USER_ID, TEST_SECRET),
    };
    const studentCookie = {
      name: SESSION_COOKIE_NAME,
      value: signSessionToken(STUDENT_ID, USER_ID, TEST_SECRET),
    };

    expect(proxy(makeRequest("/api/files/123", adminCookie)).status).toBe(401);
    expect(proxy(makeRequest("/api/tutor", adminCookie)).status).toBe(401);

    expect(proxy(makeRequest("/api/files/123", facultyCookie)).status).toBe(200);
    expect(proxy(makeRequest("/api/files/123", studentCookie)).status).toBe(200);
    expect(proxy(makeRequest("/api/tutor", studentCookie)).status).toBe(200);
    expect(proxy(makeRequest("/api/tutor", facultyCookie)).status).toBe(401);
  });

  it("rejects tampered or cross-role cookies", () => {
    const facultyTokenInAdminCookie = {
      name: ADMIN_COOKIE_NAME,
      value: signFacultyToken(USER_ID, TEST_SECRET),
    };
    expect(redirectLocation(proxy(makeRequest("/admin", facultyTokenInAdminCookie)))).toBe("/login");

    const studentTokenInAdminCookie = {
      name: ADMIN_COOKIE_NAME,
      value: signSessionToken(STUDENT_ID, USER_ID, TEST_SECRET),
    };
    expect(redirectLocation(proxy(makeRequest("/admin", studentTokenInAdminCookie)))).toBe("/login");
  });
});
