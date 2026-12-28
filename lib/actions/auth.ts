"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createAdminSession,
  destroyAdminSession,
  getAdminUserByEmail,
} from "@/lib/auth/admin";
import {
  createFacultySession,
  destroyFacultySession,
  getFacultyUserByEmail,
} from "@/lib/auth/faculty";
import { auth, sendEmailCode, verifyEmailCode } from "@/lib/auth/server";
import { createSession, destroySession } from "@/lib/auth/session";
import { ensureStudentUser, getStudentByEmail } from "@/lib/db/queries";
import { linkStudentToAuthUser } from "@/lib/db/queries/students";
import { env } from "@/lib/env";
import { hitRateLimit } from "@/lib/rateLimit";
import type { ActionResult } from "./types";

export type SignInRole = "admin" | "student" | "faculty";

const NOT_ON_LIST_MESSAGE = "This email isn't on the department list.";
const INVALID_EMAIL_MESSAGE = "Enter your college email.";
const INVALID_CODE_MESSAGE = "That code is wrong or has expired. Try again.";
const TOO_MANY_TRIES_MESSAGE = "Too many tries. Wait a minute and try again.";
const CODE_REQUIRED_MESSAGE = "We've moved to email codes. Request a code to sign in.";
const SIGN_IN_FAILED_MESSAGE = "Couldn't sign you in right now. Please try again.";

const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;
const REQUEST_CODE_LIMIT = 5;
const VERIFY_CODE_LIMIT = 10;

const signInEmailSchema = z.string().trim().toLowerCase().email(INVALID_EMAIL_MESSAGE);
const signInCodeSchema = z.string().trim().regex(/^\d{6}$/, INVALID_CODE_MESSAGE);

function getDemoAdminEmail(): string {
  if (process.env.VERCEL_ENV === "production") {
    return "";
  }
  return process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase() ?? "";
}

function getDemoStudentEmail(): string {
  return process.env.DEMO_STUDENT_EMAIL?.trim().toLowerCase() ?? "";
}

function getDemoFacultyEmail(): string {
  return process.env.DEMO_FACULTY_EMAIL?.trim().toLowerCase() ?? "";
}

function isActiveDemoEmail(
  email: string,
  demoAdminEmail: string,
  demoStudentEmail: string,
  demoFacultyEmail: string,
): boolean {
  return (
    (demoAdminEmail !== "" && email === demoAdminEmail) ||
    (demoStudentEmail !== "" && email === demoStudentEmail) ||
    (demoFacultyEmail !== "" && email === demoFacultyEmail)
  );
}

function isDomainAllowed(
  email: string,
  demoAdminEmail: string,
  demoStudentEmail: string,
  demoFacultyEmail: string,
): boolean {
  if (env.ALLOWED_EMAIL_DOMAINS.length === 0) {
    return true;
  }
  if (isActiveDemoEmail(email, demoAdminEmail, demoStudentEmail, demoFacultyEmail)) {
    return true;
  }
  const domain = email.split("@")[1] ?? "";
  return env.ALLOWED_EMAIL_DOMAINS.includes(domain);
}

function rateLimitedResult(retryAfterSeconds: number): ActionResult<never> {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return {
    ok: false,
    error: {
      code: "RATE_LIMITED",
      message: `Too many tries. Please wait ${minutes} ${minutes === 1 ? "minute" : "minutes"} and try again.`,
    },
  };
}

function mapSendCodeFailure(error: "rate_limited" | "failed"): ActionResult<never> {
  if (error === "rate_limited") {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_TRIES",
        message: TOO_MANY_TRIES_MESSAGE,
      },
    };
  }
  return {
    ok: false,
    error: {
      code: "SIGN_IN_FAILED",
      message: SIGN_IN_FAILED_MESSAGE,
    },
  };
}

function mapVerifyCodeFailure(
  error: "invalid_code" | "rate_limited" | "failed",
): ActionResult<never> {
  if (error === "rate_limited") {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_TRIES",
        message: TOO_MANY_TRIES_MESSAGE,
      },
    };
  }
  if (error === "invalid_code") {
    return {
      ok: false,
      error: {
        code: "INVALID_CODE",
        message: INVALID_CODE_MESSAGE,
      },
    };
  }
  return {
    ok: false,
    error: {
      code: "SIGN_IN_FAILED",
      message: SIGN_IN_FAILED_MESSAGE,
    },
  };
}

async function signOutNeonAuth(): Promise<void> {
  try {
    const result = await auth.signOut();
    if (result && typeof result === "object" && "error" in result && result.error) {
      const err = result.error as { message?: string; status?: number; code?: string };
      const msg = err.message?.toLowerCase() ?? "";
      if (err.status !== 401 && err.code !== "SESSION_EXPIRED" && !msg.includes("session")) {
        console.error("auth.signOut error:", result.error);
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    if (!msg.includes("session")) {
      console.error("auth.signOut exception:", error);
    }
  }
}

/**
 * Step 1: validate email, check admin -> student -> teacher, and send the code.
 * For configured demo accounts: do NOT send a code; sign in straight away and return { demo: true, role }.
 */
export async function requestSignInCode(
  email: string,
): Promise<ActionResult<{ demo: boolean; role: SignInRole }>> {
  const parsed = signInEmailSchema.safeParse(email);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_EMAIL",
        message: parsed.error.issues[0]?.message ?? INVALID_EMAIL_MESSAGE,
      },
    };
  }

  const normalizedEmail = parsed.data;
  const demoAdminEmail = getDemoAdminEmail();
  const demoStudentEmail = getDemoStudentEmail();
  const demoFacultyEmail = getDemoFacultyEmail();

  if (!isDomainAllowed(normalizedEmail, demoAdminEmail, demoStudentEmail, demoFacultyEmail)) {
    return {
      ok: false,
      error: {
        code: "NOT_ON_LIST",
        message: NOT_ON_LIST_MESSAGE,
      },
    };
  }

  try {
    const isDemo = isActiveDemoEmail(
      normalizedEmail,
      demoAdminEmail,
      demoStudentEmail,
      demoFacultyEmail,
    );
    if (!isDemo) {
      const limit = await hitRateLimit({
        action: "requestSignInCode",
        subject: normalizedEmail,
        limit: REQUEST_CODE_LIMIT,
        windowSeconds: RATE_LIMIT_WINDOW_SECONDS,
      });
      if (!limit.allowed) {
        return rateLimitedResult(limit.retryAfterSeconds);
      }
    }

    const admin = await getAdminUserByEmail(normalizedEmail);
    if (admin) {
      if (demoAdminEmail !== "" && normalizedEmail === demoAdminEmail) {
        await createAdminSession(admin.id);
        return { ok: true, data: { demo: true, role: "admin" } };
      }

      const sendResult = await sendEmailCode(normalizedEmail);
      if (!sendResult.ok) {
        return mapSendCodeFailure(sendResult.error);
      }

      return { ok: true, data: { demo: false, role: "admin" } };
    }

    const student = await getStudentByEmail(normalizedEmail);
    if (student) {
      if (student.status !== "active") {
        return {
          ok: false,
          error: {
            code: "NOT_ON_LIST",
            message: NOT_ON_LIST_MESSAGE,
          },
        };
      }

      if (demoStudentEmail !== "" && normalizedEmail === demoStudentEmail) {
        const userId =
          student.userId ?? (await ensureStudentUser(student.id, student.email, student.fullName));
        await destroyAdminSession();
        await createSession(student.id, userId);
        return { ok: true, data: { demo: true, role: "student" } };
      }

      const sendResult = await sendEmailCode(normalizedEmail);
      if (!sendResult.ok) {
        return mapSendCodeFailure(sendResult.error);
      }

      return { ok: true, data: { demo: false, role: "student" } };
    }

    const faculty = await getFacultyUserByEmail(normalizedEmail);
    if (!faculty) {
      return {
        ok: false,
        error: {
          code: "NOT_ON_LIST",
          message: NOT_ON_LIST_MESSAGE,
        },
      };
    }

    // Fail closed: demo teacher login is only active when DEMO_FACULTY_EMAIL is explicitly set.
    if (demoFacultyEmail !== "" && normalizedEmail === demoFacultyEmail) {
      await destroyAdminSession();
      await createFacultySession(faculty.id);
      return { ok: true, data: { demo: true, role: "faculty" } };
    }

    const sendResult = await sendEmailCode(normalizedEmail);
    if (!sendResult.ok) {
      return mapSendCodeFailure(sendResult.error);
    }

    return { ok: true, data: { demo: false, role: "faculty" } };
  } catch (error) {
    console.error("requestSignInCode failed:", error);
    return {
      ok: false,
      error: {
        code: "SIGN_IN_FAILED",
        message: SIGN_IN_FAILED_MESSAGE,
      },
    };
  }
}

/**
 * Step 2: check the code with Neon Auth, then create the role-appropriate session cookie.
 * Lookup order is admin -> student -> teacher.
 */
export async function verifySignInCode(
  email: string,
  code: string,
): Promise<ActionResult<{ role: SignInRole }>> {
  const parsedEmail = signInEmailSchema.safeParse(email);
  if (!parsedEmail.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_EMAIL",
        message: parsedEmail.error.issues[0]?.message ?? INVALID_EMAIL_MESSAGE,
      },
    };
  }

  const parsedCode = signInCodeSchema.safeParse(code);
  if (!parsedCode.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_CODE",
        message: INVALID_CODE_MESSAGE,
      },
    };
  }

  const normalizedEmail = parsedEmail.data;
  const trimmedCode = parsedCode.data;
  const demoAdminEmail = getDemoAdminEmail();
  const demoStudentEmail = getDemoStudentEmail();
  const demoFacultyEmail = getDemoFacultyEmail();

  if (!isDomainAllowed(normalizedEmail, demoAdminEmail, demoStudentEmail, demoFacultyEmail)) {
    return {
      ok: false,
      error: {
        code: "NOT_ON_LIST",
        message: NOT_ON_LIST_MESSAGE,
      },
    };
  }

  try {
    const isDemo = isActiveDemoEmail(
      normalizedEmail,
      demoAdminEmail,
      demoStudentEmail,
      demoFacultyEmail,
    );
    if (!isDemo) {
      const limit = await hitRateLimit({
        action: "verifySignInCode",
        subject: normalizedEmail,
        limit: VERIFY_CODE_LIMIT,
        windowSeconds: RATE_LIMIT_WINDOW_SECONDS,
      });
      if (!limit.allowed) {
        return rateLimitedResult(limit.retryAfterSeconds);
      }
    }

    const admin = await getAdminUserByEmail(normalizedEmail);
    if (admin) {
      const verifyResult = await verifyEmailCode(normalizedEmail, trimmedCode);
      if (!verifyResult.ok) {
        return mapVerifyCodeFailure(verifyResult.error);
      }

      const verifiedEmail = verifyResult.user.email.trim().toLowerCase();
      if (verifiedEmail !== normalizedEmail) {
        console.error("verifySignInCode email mismatch for admin sign-in.");
        return {
          ok: false,
          error: {
            code: "SIGN_IN_FAILED",
            message: SIGN_IN_FAILED_MESSAGE,
          },
        };
      }

      await createAdminSession(admin.id);
      return { ok: true, data: { role: "admin" } };
    }

    const student = await getStudentByEmail(normalizedEmail);
    if (student) {
      if (student.status !== "active") {
        return {
          ok: false,
          error: {
            code: "NOT_ON_LIST",
            message: NOT_ON_LIST_MESSAGE,
          },
        };
      }

      const verifyResult = await verifyEmailCode(normalizedEmail, trimmedCode);
      if (!verifyResult.ok) {
        return mapVerifyCodeFailure(verifyResult.error);
      }

      const authUser = verifyResult.user;
      const userId = await linkStudentToAuthUser(
        student.id,
        authUser.id,
        student.email,
        authUser.name || student.fullName,
      );

      await destroyAdminSession();
      await createSession(student.id, userId);

      return { ok: true, data: { role: "student" } };
    }

    const faculty = await getFacultyUserByEmail(normalizedEmail);
    if (!faculty) {
      return {
        ok: false,
        error: {
          code: "NOT_ON_LIST",
          message: NOT_ON_LIST_MESSAGE,
        },
      };
    }

    const verifyResult = await verifyEmailCode(normalizedEmail, trimmedCode);
    if (!verifyResult.ok) {
      return mapVerifyCodeFailure(verifyResult.error);
    }

    const verifiedEmail = verifyResult.user.email.trim().toLowerCase();
    if (verifiedEmail !== normalizedEmail) {
      console.error("verifySignInCode email mismatch for faculty sign-in.");
      return {
        ok: false,
        error: {
          code: "SIGN_IN_FAILED",
          message: SIGN_IN_FAILED_MESSAGE,
        },
      };
    }

    await destroyAdminSession();
    await createFacultySession(faculty.id);

    return { ok: true, data: { role: "faculty" } };
  } catch (error) {
    console.error("verifySignInCode failed:", error);
    return {
      ok: false,
      error: {
        code: "SIGN_IN_FAILED",
        message: SIGN_IN_FAILED_MESSAGE,
      },
    };
  }
}

/**
 * Kept for the demo email only; for any other email returns error code "CODE_REQUIRED".
 */
export async function signIn(email: string): Promise<ActionResult<{ studentId: string }>> {
  const parsed = signInEmailSchema.safeParse(email);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_EMAIL",
        message: parsed.error.issues[0]?.message ?? INVALID_EMAIL_MESSAGE,
      },
    };
  }

  const normalizedEmail = parsed.data;
  const demoEmail = getDemoStudentEmail();

  if (demoEmail === "" || normalizedEmail !== demoEmail) {
    return {
      ok: false,
      error: {
        code: "CODE_REQUIRED",
        message: CODE_REQUIRED_MESSAGE,
      },
    };
  }

  try {
    const student = await getStudentByEmail(normalizedEmail);
    if (!student || student.status !== "active") {
      return {
        ok: false,
        error: {
          code: "NOT_ON_LIST",
          message: NOT_ON_LIST_MESSAGE,
        },
      };
    }

    const userId =
      student.userId ?? (await ensureStudentUser(student.id, student.email, student.fullName));

    await destroyAdminSession();
    await createSession(student.id, userId);

    return { ok: true, data: { studentId: student.id } };
  } catch (error) {
    console.error("signIn failed:", error);
    return {
      ok: false,
      error: {
        code: "SIGN_IN_FAILED",
        message: SIGN_IN_FAILED_MESSAGE,
      },
    };
  }
}

export async function signOut(): Promise<void> {
  await signOutNeonAuth();
  await destroySession();
  redirect("/login");
}

export async function signOutFaculty(): Promise<void> {
  await signOutNeonAuth();
  await destroyFacultySession();
  redirect("/login");
}

export async function signOutAdmin(): Promise<void> {
  await signOutNeonAuth();
  await destroyAdminSession();
  redirect("/login");
}
