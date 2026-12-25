import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestSignInCode,
  signIn,
  signOut,
  signOutAdmin,
  signOutFaculty,
  verifySignInCode,
} from "./auth";

vi.mock("server-only", () => ({}));

const mockRedirect = vi.fn();
vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

const mockSendEmailCode = vi.fn();
const mockVerifyEmailCode = vi.fn();
const mockAuthSignOut = vi.fn();

vi.mock("@/lib/auth/server", () => ({
  auth: {
    signOut: () => mockAuthSignOut(),
  },
  sendEmailCode: (email: string) => mockSendEmailCode(email),
  verifyEmailCode: (email: string, code: string) => mockVerifyEmailCode(email, code),
}));

const mockCreateSession = vi.fn();
const mockDestroySession = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  createSession: (studentId: string, userId: string) => mockCreateSession(studentId, userId),
  destroySession: () => mockDestroySession(),
}));

const mockCreateFacultySession = vi.fn();
const mockDestroyFacultySession = vi.fn();
const mockGetFacultyUserByEmail = vi.fn();

vi.mock("@/lib/auth/faculty", () => ({
  createFacultySession: (userId: string) => mockCreateFacultySession(userId),
  destroyFacultySession: () => mockDestroyFacultySession(),
  getFacultyUserByEmail: (email: string) => mockGetFacultyUserByEmail(email),
}));

const mockCreateAdminSession = vi.fn();
const mockDestroyAdminSession = vi.fn();
const mockGetAdminUserByEmail = vi.fn();

vi.mock("@/lib/auth/admin", () => ({
  createAdminSession: (userId: string) => mockCreateAdminSession(userId),
  destroyAdminSession: () => mockDestroyAdminSession(),
  getAdminUserByEmail: (email: string) => mockGetAdminUserByEmail(email),
}));

const mockHitRateLimit = vi.fn();

vi.mock("@/lib/rateLimit", () => ({
  hitRateLimit: (input: { action: string; subject: string; limit: number; windowSeconds: number }) =>
    mockHitRateLimit(input),
}));

const mockGetStudentByEmail = vi.fn();
const mockEnsureStudentUser = vi.fn();

vi.mock("@/lib/db/queries", () => ({
  getStudentByEmail: (email: string) => mockGetStudentByEmail(email),
  ensureStudentUser: (studentId: string, email: string, name: string) =>
    mockEnsureStudentUser(studentId, email, name),
}));

const mockLinkStudentToAuthUser = vi.fn();

vi.mock("@/lib/db/queries/students", () => ({
  linkStudentToAuthUser: (studentId: string, authUserId: string, email: string, name: string) =>
    mockLinkStudentToAuthUser(studentId, authUserId, email, name),
}));

vi.mock("@/lib/env", () => ({
  env: {
    ALLOWED_EMAIL_DOMAINS: [],
  },
}));

const DEMO_EMAIL = "demo.student@weave.test";
const DEMO_FACULTY_EMAIL = "demo.faculty@weave.test";
const DEMO_ADMIN_EMAIL = "demo.admin@weave.test";
const ACTIVE_STUDENT_EMAIL = "student@example.com";
const FACULTY_EMAIL = "prof.meera@weave.test";
const ADMIN_EMAIL = "admin@weave.test";
const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const AUTH_USER_ID = "33333333-3333-4333-8333-333333333333";
const FACULTY_USER_ID = "44444444-4444-4444-8444-444444444444";
const ADMIN_USER_ID = "55555555-5555-4555-8555-555555555555";

describe("auth actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DEMO_STUDENT_EMAIL = DEMO_EMAIL;
    delete process.env.DEMO_FACULTY_EMAIL;
    delete process.env.DEMO_ADMIN_EMAIL;
    delete process.env.VERCEL_ENV;
    mockGetAdminUserByEmail.mockResolvedValue(null);
    mockGetStudentByEmail.mockResolvedValue(null);
    mockGetFacultyUserByEmail.mockResolvedValue(null);
    mockHitRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 900 });
  });

  describe("requestSignInCode", () => {
    it("rejects invalid email formats", async () => {
      const res = await requestSignInCode("not-an-email");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "INVALID_EMAIL",
          message: "Enter your college email.",
        },
      });
      expect(mockSendEmailCode).not.toHaveBeenCalled();
      expect(mockHitRateLimit).not.toHaveBeenCalled();
    });

    it("rejects email not found on admin, student, or faculty list", async () => {
      const res = await requestSignInCode("unknown@example.com");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "NOT_ON_LIST",
          message: "This email isn't on the department list.",
        },
      });
      expect(mockSendEmailCode).not.toHaveBeenCalled();
      expect(mockHitRateLimit).toHaveBeenCalledWith({
        action: "requestSignInCode",
        subject: "unknown@example.com",
        limit: 5,
        windowSeconds: 900,
      });
    });

    it("returns RATE_LIMITED when requestSignInCode exceeds 5 tries in 15 minutes", async () => {
      mockHitRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 720 });

      const res = await requestSignInCode(ACTIVE_STUDENT_EMAIL);
      expect(res).toEqual({
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many tries. Please wait 12 minutes and try again.",
        },
      });
      expect(mockGetAdminUserByEmail).not.toHaveBeenCalled();
      expect(mockSendEmailCode).not.toHaveBeenCalled();
    });

    it("checks admin before student and teacher, and sends code for non-demo admin", async () => {
      mockGetAdminUserByEmail.mockResolvedValueOnce({
        id: ADMIN_USER_ID,
        email: ADMIN_EMAIL,
        name: "HOD CSIT",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: true });

      const res = await requestSignInCode(ADMIN_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: false, role: "admin" },
      });
      expect(mockGetStudentByEmail).not.toHaveBeenCalled();
      expect(mockGetFacultyUserByEmail).not.toHaveBeenCalled();
      expect(mockSendEmailCode).toHaveBeenCalledWith(ADMIN_EMAIL);
    });

    it("demo admin email skips code and rate limit only when VERCEL_ENV is not production", async () => {
      process.env.DEMO_ADMIN_EMAIL = DEMO_ADMIN_EMAIL;
      mockGetAdminUserByEmail.mockResolvedValueOnce({
        id: ADMIN_USER_ID,
        email: DEMO_ADMIN_EMAIL,
        name: "Demo Admin",
      });

      const res = await requestSignInCode(DEMO_ADMIN_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: true, role: "admin" },
      });
      expect(mockHitRateLimit).not.toHaveBeenCalled();
      expect(mockSendEmailCode).not.toHaveBeenCalled();
      expect(mockCreateAdminSession).toHaveBeenCalledWith(ADMIN_USER_ID);
    });

    it("ignores DEMO_ADMIN_EMAIL when VERCEL_ENV is production", async () => {
      process.env.DEMO_ADMIN_EMAIL = DEMO_ADMIN_EMAIL;
      process.env.VERCEL_ENV = "production";
      mockGetAdminUserByEmail.mockResolvedValueOnce({
        id: ADMIN_USER_ID,
        email: DEMO_ADMIN_EMAIL,
        name: "Demo Admin",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: true });

      const res = await requestSignInCode(DEMO_ADMIN_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: false, role: "admin" },
      });
      expect(mockHitRateLimit).toHaveBeenCalled();
      expect(mockCreateAdminSession).not.toHaveBeenCalled();
      expect(mockSendEmailCode).toHaveBeenCalledWith(DEMO_ADMIN_EMAIL);
    });

    it("rejects inactive students", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: "inactive@example.com",
        fullName: "Inactive Student",
        status: "inactive",
      });

      const res = await requestSignInCode("inactive@example.com");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "NOT_ON_LIST",
          message: "This email isn't on the department list.",
        },
      });
      expect(mockSendEmailCode).not.toHaveBeenCalled();
    });

    it("demo student email skips the code and rate limit, clears admin cookie, and creates student session", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        userId: USER_ID,
        email: DEMO_EMAIL,
        fullName: "Demo Student",
        status: "active",
      });

      const res = await requestSignInCode(DEMO_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: true, role: "student" },
      });
      expect(mockHitRateLimit).not.toHaveBeenCalled();
      expect(mockSendEmailCode).not.toHaveBeenCalled();
      expect(mockDestroyAdminSession).toHaveBeenCalled();
      expect(mockCreateSession).toHaveBeenCalledWith(STUDENT_ID, USER_ID);
    });

    it("sends a code for an active listed student", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: ACTIVE_STUDENT_EMAIL,
        fullName: "Active Student",
        status: "active",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: true });

      const res = await requestSignInCode(ACTIVE_STUDENT_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: false, role: "student" },
      });
      expect(mockSendEmailCode).toHaveBeenCalledWith(ACTIVE_STUDENT_EMAIL);
    });

    it("demo faculty email skips the code and rate limit, clears admin cookie, when DEMO_FACULTY_EMAIL is set", async () => {
      process.env.DEMO_FACULTY_EMAIL = DEMO_FACULTY_EMAIL;
      mockGetFacultyUserByEmail.mockResolvedValueOnce({
        id: FACULTY_USER_ID,
        email: DEMO_FACULTY_EMAIL,
        name: "Prof. Meera Joshi",
      });

      const res = await requestSignInCode(DEMO_FACULTY_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: true, role: "faculty" },
      });
      expect(mockHitRateLimit).not.toHaveBeenCalled();
      expect(mockSendEmailCode).not.toHaveBeenCalled();
      expect(mockDestroyAdminSession).toHaveBeenCalled();
      expect(mockCreateFacultySession).toHaveBeenCalledWith(FACULTY_USER_ID);
    });

    it("sends a code instead of demo sign-in when DEMO_FACULTY_EMAIL is unset or empty", async () => {
      delete process.env.DEMO_FACULTY_EMAIL;
      mockGetFacultyUserByEmail.mockResolvedValueOnce({
        id: FACULTY_USER_ID,
        email: DEMO_FACULTY_EMAIL,
        name: "Prof. Meera Joshi",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: true });

      const resUnset = await requestSignInCode(DEMO_FACULTY_EMAIL);
      expect(resUnset).toEqual({
        ok: true,
        data: { demo: false, role: "faculty" },
      });
      expect(mockCreateFacultySession).not.toHaveBeenCalled();
      expect(mockSendEmailCode).toHaveBeenCalledWith(DEMO_FACULTY_EMAIL);

      process.env.DEMO_FACULTY_EMAIL = "   ";
      mockGetFacultyUserByEmail.mockResolvedValueOnce({
        id: FACULTY_USER_ID,
        email: DEMO_FACULTY_EMAIL,
        name: "Prof. Meera Joshi",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: true });

      const resEmpty = await requestSignInCode(DEMO_FACULTY_EMAIL);
      expect(resEmpty).toEqual({
        ok: true,
        data: { demo: false, role: "faculty" },
      });
      expect(mockCreateFacultySession).not.toHaveBeenCalled();
    });

    it("sends a code for a non-demo faculty user", async () => {
      process.env.DEMO_FACULTY_EMAIL = DEMO_FACULTY_EMAIL;
      mockGetFacultyUserByEmail.mockResolvedValueOnce({
        id: FACULTY_USER_ID,
        email: FACULTY_EMAIL,
        name: "Dr. Vikram Kulkarni",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: true });

      const res = await requestSignInCode(FACULTY_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { demo: false, role: "faculty" },
      });
      expect(mockCreateFacultySession).not.toHaveBeenCalled();
      expect(mockSendEmailCode).toHaveBeenCalledWith(FACULTY_EMAIL);
    });

    it("handles rate limiting when sending code", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: ACTIVE_STUDENT_EMAIL,
        fullName: "Active Student",
        status: "active",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: false, error: "rate_limited" });

      const res = await requestSignInCode(ACTIVE_STUDENT_EMAIL);
      expect(res).toEqual({
        ok: false,
        error: {
          code: "TOO_MANY_TRIES",
          message: "Too many tries. Wait a minute and try again.",
        },
      });
    });

    it("handles generic failure when sending code", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: ACTIVE_STUDENT_EMAIL,
        fullName: "Active Student",
        status: "active",
      });
      mockSendEmailCode.mockResolvedValueOnce({ ok: false, error: "failed" });

      const res = await requestSignInCode(ACTIVE_STUDENT_EMAIL);
      expect(res).toEqual({
        ok: false,
        error: {
          code: "SIGN_IN_FAILED",
          message: "Couldn't sign you in right now. Please try again.",
        },
      });
    });
  });

  describe("verifySignInCode", () => {
    it("rejects invalid email formats", async () => {
      const res = await verifySignInCode("invalid", "123456");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "INVALID_EMAIL",
          message: "Enter your college email.",
        },
      });
    });

    it("rejects invalid code formats (not 6 digits)", async () => {
      const res1 = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "12345");
      expect(res1).toEqual({
        ok: false,
        error: {
          code: "INVALID_CODE",
          message: "That code is wrong or has expired. Try again.",
        },
      });

      const res2 = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "abcdef");
      expect(res2).toEqual({
        ok: false,
        error: {
          code: "INVALID_CODE",
          message: "That code is wrong or has expired. Try again.",
        },
      });
    });

    it("returns RATE_LIMITED when verifySignInCode exceeds 10 tries in 15 minutes", async () => {
      mockHitRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 45 });

      const res = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "123456");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many tries. Please wait 1 minute and try again.",
        },
      });
      expect(mockHitRateLimit).toHaveBeenCalledWith({
        action: "verifySignInCode",
        subject: ACTIVE_STUDENT_EMAIL,
        limit: 10,
        windowSeconds: 900,
      });
      expect(mockVerifyEmailCode).not.toHaveBeenCalled();
    });

    it("rejects when email is not on admin, student, or faculty list", async () => {
      const res = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "123456");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "NOT_ON_LIST",
          message: "This email isn't on the department list.",
        },
      });
      expect(mockVerifyEmailCode).not.toHaveBeenCalled();
    });

    it("verifies admin email code and creates admin session", async () => {
      mockGetAdminUserByEmail.mockResolvedValueOnce({
        id: ADMIN_USER_ID,
        email: ADMIN_EMAIL,
        name: "HOD CSIT",
      });
      mockVerifyEmailCode.mockResolvedValueOnce({
        ok: true,
        user: { id: AUTH_USER_ID, email: ADMIN_EMAIL.toUpperCase(), name: "HOD" },
      });

      const res = await verifySignInCode(ADMIN_EMAIL, "123456");
      expect(res).toEqual({
        ok: true,
        data: { role: "admin" },
      });
      expect(mockCreateAdminSession).toHaveBeenCalledWith(ADMIN_USER_ID);
      expect(mockCreateSession).not.toHaveBeenCalled();
      expect(mockCreateFacultySession).not.toHaveBeenCalled();
    });

    it("returns INVALID_CODE when verifyEmailCode returns invalid_code", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: ACTIVE_STUDENT_EMAIL,
        fullName: "Active Student",
        status: "active",
      });
      mockVerifyEmailCode.mockResolvedValueOnce({ ok: false, error: "invalid_code" });

      const res = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "123456");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "INVALID_CODE",
          message: "That code is wrong or has expired. Try again.",
        },
      });
    });

    it("returns TOO_MANY_TRIES when verifyEmailCode is rate limited", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: ACTIVE_STUDENT_EMAIL,
        fullName: "Active Student",
        status: "active",
      });
      mockVerifyEmailCode.mockResolvedValueOnce({ ok: false, error: "rate_limited" });

      const res = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "123456");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "TOO_MANY_TRIES",
          message: "Too many tries. Wait a minute and try again.",
        },
      });
    });

    it("links student user, destroys admin cookie, and creates student session on valid code", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        email: ACTIVE_STUDENT_EMAIL,
        fullName: "Active Student",
        status: "active",
      });
      mockVerifyEmailCode.mockResolvedValueOnce({
        ok: true,
        user: { id: AUTH_USER_ID, email: ACTIVE_STUDENT_EMAIL, name: "Active Student" },
      });
      mockLinkStudentToAuthUser.mockResolvedValueOnce(USER_ID);

      const res = await verifySignInCode(ACTIVE_STUDENT_EMAIL, "123456");
      expect(res).toEqual({
        ok: true,
        data: { role: "student" },
      });
      expect(mockLinkStudentToAuthUser).toHaveBeenCalledWith(
        STUDENT_ID,
        AUTH_USER_ID,
        ACTIVE_STUDENT_EMAIL,
        "Active Student",
      );
      expect(mockDestroyAdminSession).toHaveBeenCalled();
      expect(mockCreateSession).toHaveBeenCalledWith(STUDENT_ID, USER_ID);
    });

    it("verifies faculty email code, destroys admin cookie, and creates session using existing users.id", async () => {
      mockGetFacultyUserByEmail.mockResolvedValueOnce({
        id: FACULTY_USER_ID,
        email: FACULTY_EMAIL,
        name: "Prof. Meera Joshi",
      });
      mockVerifyEmailCode.mockResolvedValueOnce({
        ok: true,
        user: { id: AUTH_USER_ID, email: FACULTY_EMAIL.toUpperCase(), name: "Meera" },
      });

      const res = await verifySignInCode(FACULTY_EMAIL, "654321");
      expect(res).toEqual({
        ok: true,
        data: { role: "faculty" },
      });
      expect(mockDestroyAdminSession).toHaveBeenCalled();
      expect(mockCreateFacultySession).toHaveBeenCalledWith(FACULTY_USER_ID);
      expect(mockCreateSession).not.toHaveBeenCalled();
    });

    it("refuses faculty sign-in when verified email does not match requested email", async () => {
      mockGetFacultyUserByEmail.mockResolvedValueOnce({
        id: FACULTY_USER_ID,
        email: FACULTY_EMAIL,
        name: "Prof. Meera Joshi",
      });
      mockVerifyEmailCode.mockResolvedValueOnce({
        ok: true,
        user: { id: AUTH_USER_ID, email: "other@weave.test", name: "Other" },
      });

      const res = await verifySignInCode(FACULTY_EMAIL, "654321");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "SIGN_IN_FAILED",
          message: "Couldn't sign you in right now. Please try again.",
        },
      });
      expect(mockCreateFacultySession).not.toHaveBeenCalled();
    });
  });

  describe("signIn", () => {
    it("rejects non-demo email with CODE_REQUIRED", async () => {
      const res = await signIn(ACTIVE_STUDENT_EMAIL);
      expect(res).toEqual({
        ok: false,
        error: {
          code: "CODE_REQUIRED",
          message: "We've moved to email codes. Request a code to sign in.",
        },
      });
    });

    it("rejects invalid email formats", async () => {
      const res = await signIn("bad-email");
      expect(res).toEqual({
        ok: false,
        error: {
          code: "INVALID_EMAIL",
          message: "Enter your college email.",
        },
      });
    });

    it("signs in demo student successfully", async () => {
      mockGetStudentByEmail.mockResolvedValueOnce({
        id: STUDENT_ID,
        userId: USER_ID,
        email: DEMO_EMAIL,
        fullName: "Demo Student",
        status: "active",
      });

      const res = await signIn(DEMO_EMAIL);
      expect(res).toEqual({
        ok: true,
        data: { studentId: STUDENT_ID },
      });
      expect(mockDestroyAdminSession).toHaveBeenCalled();
      expect(mockCreateSession).toHaveBeenCalledWith(STUDENT_ID, USER_ID);
    });
  });

  describe("signOut", () => {
    it("calls auth.signOut, destroySession, and redirects to /login", async () => {
      mockAuthSignOut.mockResolvedValueOnce({});
      await signOut();
      expect(mockAuthSignOut).toHaveBeenCalled();
      expect(mockDestroySession).toHaveBeenCalled();
      expect(mockRedirect).toHaveBeenCalledWith("/login");
    });
  });

  describe("signOutFaculty", () => {
    it("calls auth.signOut, destroyFacultySession, and redirects to /login", async () => {
      mockAuthSignOut.mockResolvedValueOnce({});
      await signOutFaculty();
      expect(mockAuthSignOut).toHaveBeenCalled();
      expect(mockDestroyFacultySession).toHaveBeenCalled();
      expect(mockRedirect).toHaveBeenCalledWith("/login");
    });
  });

  describe("signOutAdmin", () => {
    it("calls auth.signOut, destroyAdminSession, and redirects to /login", async () => {
      mockAuthSignOut.mockResolvedValueOnce({});
      await signOutAdmin();
      expect(mockAuthSignOut).toHaveBeenCalled();
      expect(mockDestroyAdminSession).toHaveBeenCalled();
      expect(mockRedirect).toHaveBeenCalledWith("/login");
    });
  });
});
