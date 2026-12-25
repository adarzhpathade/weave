import "server-only";
import { cache } from "react";
import { and, asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { FacultyClassRef } from "@/components/faculty/types";
import { db } from "@/lib/db";
import {
  divisions,
  facultyTeaching,
  programs,
  programSubjects,
  subjects,
  users,
} from "@/lib/db/schema";
import { ADMIN_COOKIE_NAME } from "./adminCookie";
import { SESSION_COOKIE_NAME } from "./cookie";
import {
  FACULTY_COOKIE_NAME,
  FACULTY_SESSION_MAX_AGE_SECONDS,
  signFacultyToken,
  verifyFacultyToken,
  type FacultySessionPayload,
} from "./facultyCookie";

export type { FacultySessionPayload };

export type SessionFaculty = {
  userId: string;
  name: string;
  email: string;
  teaching: FacultyClassRef[];
};

export type FacultyUserByEmail = {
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
 * Sets the signed httpOnly `weave_faculty` cookie for 30 days and clears any
 * student or admin session cookies so only one role cookie is active at a time.
 */
export async function createFacultySession(userId: string): Promise<void> {
  const token = signFacultyToken(userId, getSessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(
    FACULTY_COOKIE_NAME,
    token,
    sessionCookieOptions(FACULTY_SESSION_MAX_AGE_SECONDS),
  );
  cookieStore.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
  cookieStore.set(ADMIN_COOKIE_NAME, "", sessionCookieOptions(0));
}

/**
 * Reads and verifies the `weave_faculty` cookie. Returns null if missing,
 * expired, malformed, or tampered with.
 */
export async function readFacultySession(): Promise<FacultySessionPayload | null> {
  await connection();
  const cookieStore = await cookies();
  const raw = cookieStore.get(FACULTY_COOKIE_NAME)?.value;
  if (!raw) {
    return null;
  }

  return verifyFacultyToken(raw, getSessionSecret());
}

/**
 * Clears the `weave_faculty` cookie.
 */
export async function destroyFacultySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(FACULTY_COOKIE_NAME, "", sessionCookieOptions(0));
}

/**
 * Looks up a faculty user by email (normalized lowercase).
 */
export async function getFacultyUserByEmail(email: string): Promise<FacultyUserByEmail | null> {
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
    .where(and(eq(users.email, normalized), eq(users.role, "faculty")))
    .limit(1);

  return row ?? null;
}

/**
 * Resolves the signed-in faculty user and their current-semester classes in a
 * single query. Memoized per request with React `cache()`.
 */
export const getSessionFaculty = cache(async (): Promise<SessionFaculty | null> => {
  const session = await readFacultySession();
  if (!session) {
    return null;
  }

  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      subjectShort: subjects.shortName,
      colorIndex: programSubjects.order,
      divisionId: divisions.id,
      divisionName: divisions.name,
      programCode: programs.code,
      semester: divisions.currentSemester,
    })
    .from(users)
    .leftJoin(facultyTeaching, eq(facultyTeaching.userId, users.id))
    .leftJoin(divisions, eq(facultyTeaching.divisionId, divisions.id))
    .leftJoin(programs, eq(divisions.programId, programs.id))
    .leftJoin(subjects, eq(facultyTeaching.subjectId, subjects.id))
    .leftJoin(
      programSubjects,
      and(
        eq(programSubjects.programId, divisions.programId),
        eq(programSubjects.subjectId, facultyTeaching.subjectId),
        eq(programSubjects.semester, divisions.currentSemester),
      ),
    )
    .where(and(eq(users.id, session.userId), eq(users.role, "faculty")))
    .orderBy(asc(programSubjects.order), asc(divisions.name));

  const first = rows[0];
  if (!first) {
    return null;
  }

  const teaching: FacultyClassRef[] = [];
  for (const row of rows) {
    if (
      row.subjectId !== null &&
      row.subjectCode !== null &&
      row.subjectName !== null &&
      row.subjectShort !== null &&
      row.colorIndex !== null &&
      row.divisionId !== null &&
      row.divisionName !== null &&
      row.programCode !== null &&
      row.semester !== null
    ) {
      teaching.push({
        subjectId: row.subjectId,
        subjectCode: row.subjectCode,
        subjectName: row.subjectName,
        subjectShort: row.subjectShort,
        colorIndex: row.colorIndex,
        divisionId: row.divisionId,
        divisionName: row.divisionName,
        programCode: row.programCode,
        semester: row.semester,
      });
    }
  }

  return {
    userId: first.userId,
    name: first.name,
    email: first.email,
    teaching,
  };
});

/**
 * Checks whether the faculty session includes the given subject+division class.
 */
export function canTeach(
  f: Pick<SessionFaculty, "teaching">,
  subjectId: string,
  divisionId: string,
): boolean {
  return f.teaching.some(
    (entry) => entry.subjectId === subjectId && entry.divisionId === divisionId,
  );
}
