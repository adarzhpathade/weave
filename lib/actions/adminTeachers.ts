"use server";

import { randomUUID } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions/types";
import {
  createTeacherSchema,
  updateTeacherSchema,
  type CreateTeacherInput,
  type TeacherClassPair,
  type UpdateTeacherInput,
} from "@/lib/admin/teachersSchema";
import { getSessionAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { divisions, facultyTeaching, programSubjects, students, users } from "@/lib/db/schema";

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

function pairKey(divisionId: string, subjectId: string): string {
  return `${divisionId}::${subjectId}`;
}

function dedupePairs(pairs: readonly TeacherClassPair[]): TeacherClassPair[] {
  const seen = new Set<string>();
  const out: TeacherClassPair[] = [];
  for (const p of pairs) {
    const key = pairKey(p.divisionId, p.subjectId);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

async function getValidCurrentPairsSet(): Promise<Set<string>> {
  const rows = await db
    .select({
      divisionId: divisions.id,
      subjectId: programSubjects.subjectId,
    })
    .from(divisions)
    .innerJoin(
      programSubjects,
      and(
        eq(programSubjects.programId, divisions.programId),
        eq(programSubjects.semester, divisions.currentSemester),
      ),
    );

  return new Set(rows.map((r) => pairKey(r.divisionId, r.subjectId)));
}

function revalidateTeacherViews(): void {
  revalidatePath("/admin", "layout");
  revalidatePath("/faculty", "layout");
}

export async function createTeacher(
  input: CreateTeacherInput,
): Promise<ActionResult<{ id: string }>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = createTeacherSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the teacher details.",
      },
    };
  }

  const { name, email } = parsed.data;
  const classes = dedupePairs(parsed.data.classes);

  try {
    const [existingUserRows, existingStudentRows, validPairs] = await Promise.all([
      db.select({ id: users.id, role: users.role }).from(users).where(eq(users.email, email)).limit(1),
      db.select({ id: students.id }).from(students).where(eq(students.email, email)).limit(1),
      getValidCurrentPairsSet(),
    ]);

    if (existingStudentRows[0]) {
      return {
        ok: false,
        error: {
          code: "ROLE_CONFLICT",
          message: "This email is on the student list.",
        },
      };
    }

    if (existingUserRows[0]) {
      return {
        ok: false,
        error: {
          code: existingUserRows[0].role === "faculty" ? "EMAIL_TAKEN" : "ROLE_CONFLICT",
          message:
            existingUserRows[0].role === "faculty"
              ? "A teacher with this email already exists."
              : `This email already belongs to a ${existingUserRows[0].role} account.`,
        },
      };
    }

    for (const cls of classes) {
      if (!validPairs.has(pairKey(cls.divisionId, cls.subjectId))) {
        return {
          ok: false,
          error: {
            code: "INVALID_CLASS",
            message: "One of the selected classes is not in that division's current semester.",
          },
        };
      }
    }

    const userId = randomUUID();
    const now = new Date();

    const insertUser = db.insert(users).values({
      id: userId,
      name,
      email,
      role: "faculty",
      createdAt: now,
      updatedAt: now,
    });

    if (classes.length > 0) {
      await db.batch([
        insertUser,
        db.insert(facultyTeaching).values(
          classes.map((cls) => ({
            userId,
            divisionId: cls.divisionId,
            subjectId: cls.subjectId,
            createdAt: now,
            updatedAt: now,
          })),
        ),
      ]);
    } else {
      await insertUser;
    }

    revalidateTeacherViews();
    return { ok: true, data: { id: userId } };
  } catch (error) {
    console.error(
      "adminTeachers.createTeacher failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "CREATE_FAILED",
        message: "Couldn't add the teacher right now. Please try again.",
      },
    };
  }
}

export async function updateTeacher(input: UpdateTeacherInput): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = updateTeacherSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the teacher details.",
      },
    };
  }

  const { id, name, email } = parsed.data;
  const desiredClasses = dedupePairs(parsed.data.classes);

  try {
    const [teacherRows, conflictUserRows, conflictStudentRows, validPairs, existingTeachingRows] =
      await Promise.all([
        db
          .select({ id: users.id, name: users.name, email: users.email, role: users.role })
          .from(users)
          .where(and(eq(users.id, id), eq(users.role, "faculty")))
          .limit(1),
        db
          .select({ id: users.id, role: users.role })
          .from(users)
          .where(and(eq(users.email, email), ne(users.id, id)))
          .limit(1),
        db.select({ id: students.id }).from(students).where(eq(students.email, email)).limit(1),
        getValidCurrentPairsSet(),
        db
          .select({
            id: facultyTeaching.id,
            divisionId: facultyTeaching.divisionId,
            subjectId: facultyTeaching.subjectId,
          })
          .from(facultyTeaching)
          .where(eq(facultyTeaching.userId, id)),
      ]);

    const teacher = teacherRows[0];
    if (!teacher) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Teacher not found." },
      };
    }

    if (conflictStudentRows[0]) {
      return {
        ok: false,
        error: {
          code: "ROLE_CONFLICT",
          message: "This email is on the student list.",
        },
      };
    }

    if (conflictUserRows[0]) {
      return {
        ok: false,
        error: {
          code: conflictUserRows[0].role === "faculty" ? "EMAIL_TAKEN" : "ROLE_CONFLICT",
          message:
            conflictUserRows[0].role === "faculty"
              ? "Another teacher already uses this email."
              : `This email already belongs to a ${conflictUserRows[0].role} account.`,
        },
      };
    }

    for (const cls of desiredClasses) {
      if (!validPairs.has(pairKey(cls.divisionId, cls.subjectId))) {
        return {
          ok: false,
          error: {
            code: "INVALID_CLASS",
            message: "One of the selected classes is not in that division's current semester.",
          },
        };
      }
    }

    // Only manage current-semester pairs; leave earlier-semester history rows untouched.
    const existingCurrentByKey = new Map<string, string>();
    for (const row of existingTeachingRows) {
      const key = pairKey(row.divisionId, row.subjectId);
      if (validPairs.has(key)) {
        existingCurrentByKey.set(key, row.id);
      }
    }

    const desiredByKey = new Map<string, TeacherClassPair>();
    for (const cls of desiredClasses) {
      desiredByKey.set(pairKey(cls.divisionId, cls.subjectId), cls);
    }

    const toAdd: TeacherClassPair[] = [];
    for (const [key, cls] of desiredByKey) {
      if (!existingCurrentByKey.has(key)) {
        toAdd.push(cls);
      }
    }

    const toRemoveIds: string[] = [];
    for (const [key, rowId] of existingCurrentByKey) {
      if (!desiredByKey.has(key)) {
        toRemoveIds.push(rowId);
      }
    }

    const now = new Date();
    const profileChanged = teacher.name !== name || teacher.email !== email;

    const statements = [
      ...(profileChanged
        ? [
            db
              .update(users)
              .set({ name, email, updatedAt: now })
              .where(eq(users.id, id)),
          ]
        : []),
      ...(toAdd.length > 0
        ? [
            db
              .insert(facultyTeaching)
              .values(
                toAdd.map((cls) => ({
                  userId: id,
                  divisionId: cls.divisionId,
                  subjectId: cls.subjectId,
                  createdAt: now,
                  updatedAt: now,
                })),
              )
              .onConflictDoNothing(),
          ]
        : []),
      ...toRemoveIds.map((rowId) =>
        db.delete(facultyTeaching).where(eq(facultyTeaching.id, rowId)),
      ),
    ];

    if (statements.length > 0) {
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      revalidateTeacherViews();
    }

    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminTeachers.updateTeacher failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "UPDATE_FAILED",
        message: "Couldn't save changes right now. Please try again.",
      },
    };
  }
}

const uuidSchema = z.string().uuid("Invalid teacher.");

export async function removeAllTeacherClasses(teacherId: string): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsedId = uuidSchema.safeParse(teacherId);
  if (!parsedId.success) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Invalid teacher." },
    };
  }

  try {
    const [teacherRows, validPairs, existingRows] = await Promise.all([
      db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, parsedId.data), eq(users.role, "faculty")))
        .limit(1),
      getValidCurrentPairsSet(),
      db
        .select({
          id: facultyTeaching.id,
          divisionId: facultyTeaching.divisionId,
          subjectId: facultyTeaching.subjectId,
        })
        .from(facultyTeaching)
        .where(eq(facultyTeaching.userId, parsedId.data)),
    ]);

    if (!teacherRows[0]) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Teacher not found." },
      };
    }

    const currentRowIds = existingRows
      .filter((row) => validPairs.has(pairKey(row.divisionId, row.subjectId)))
      .map((row) => row.id);

    if (currentRowIds.length > 0) {
      const statements = currentRowIds.map((rowId) =>
        db.delete(facultyTeaching).where(eq(facultyTeaching.id, rowId)),
      );
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      revalidateTeacherViews();
    }

    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminTeachers.removeAllTeacherClasses failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "UPDATE_FAILED",
        message: "Couldn't remove classes right now. Please try again.",
      },
    };
  }
}
