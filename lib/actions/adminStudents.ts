"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  createStudentSchema,
  setStudentStatusSchema,
  updateStudentSchema,
  type CreateStudentInput,
  type StudentStatus,
  type UpdateStudentInput,
} from "@/lib/admin/studentsSchema";
import type { ActionResult } from "@/lib/actions/types";
import { getSessionAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { divisions, students, users } from "@/lib/db/schema";

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

function revalidateAdminStudents(): void {
  revalidatePath("/admin", "layout");
}

export async function createStudent(
  input: CreateStudentInput,
): Promise<ActionResult<{ id: string }>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = createStudentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the student details.",
      },
    };
  }

  const { fullName, email, enrollmentNo, divisionId, phone, status } = parsed.data;

  try {
    const [divisionRow, emailStudent, enrollmentStudent, existingUser] = await Promise.all([
      db.select({ id: divisions.id }).from(divisions).where(eq(divisions.id, divisionId)).limit(1),
      db.select({ id: students.id }).from(students).where(eq(students.email, email)).limit(1),
      db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.enrollmentNo, enrollmentNo))
        .limit(1),
      db
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.email, email))
        .limit(1),
    ]);

    if (!divisionRow[0]) {
      return {
        ok: false,
        error: { code: "INVALID_DIVISION", message: "Choose a valid class." },
      };
    }

    if (emailStudent[0]) {
      return {
        ok: false,
        error: {
          code: "EMAIL_TAKEN",
          message: "Another student already uses this email.",
        },
      };
    }

    if (existingUser[0] && existingUser[0].role !== "student") {
      return {
        ok: false,
        error: {
          code: "ROLE_CONFLICT",
          message: `This email already belongs to a ${existingUser[0].role} account.`,
        },
      };
    }

    if (enrollmentStudent[0]) {
      return {
        ok: false,
        error: {
          code: "ENROLLMENT_TAKEN",
          message: "Another student already uses this enrolment no.",
        },
      };
    }

    const [created] = await db
      .insert(students)
      .values({
        fullName,
        email,
        enrollmentNo,
        divisionId,
        phone,
        status,
      })
      .returning({ id: students.id });

    if (!created) {
      return {
        ok: false,
        error: { code: "CREATE_FAILED", message: "Couldn't add the student right now." },
      };
    }

    revalidateAdminStudents();
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error(
      "adminStudents.createStudent failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "CREATE_FAILED",
        message: "Couldn't add the student right now. Please try again.",
      },
    };
  }
}

export async function updateStudent(input: UpdateStudentInput): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the student details.",
      },
    };
  }

  const { id, fullName, email, enrollmentNo, divisionId, phone, status } = parsed.data;

  try {
    const [existingRows, divisionRows, emailStudentRows, enrollmentRows, existingUserRows] =
      await Promise.all([
        db
          .select({
            id: students.id,
            userId: students.userId,
            email: students.email,
          })
          .from(students)
          .where(eq(students.id, id))
          .limit(1),
        db.select({ id: divisions.id }).from(divisions).where(eq(divisions.id, divisionId)).limit(1),
        db
          .select({ id: students.id })
          .from(students)
          .where(and(eq(students.email, email), ne(students.id, id)))
          .limit(1),
        db
          .select({ id: students.id })
          .from(students)
          .where(and(eq(students.enrollmentNo, enrollmentNo), ne(students.id, id)))
          .limit(1),
        db
          .select({ id: users.id, role: users.role })
          .from(users)
          .where(eq(users.email, email))
          .limit(1),
      ]);

    const existing = existingRows[0];
    if (!existing) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Student not found." },
      };
    }

    if (!divisionRows[0]) {
      return {
        ok: false,
        error: { code: "INVALID_DIVISION", message: "Choose a valid class." },
      };
    }

    if (existing.userId !== null && email !== existing.email) {
      return {
        ok: false,
        error: {
          code: "EMAIL_LOCKED",
          message:
            "Email can't be changed after the student has signed in because their account and notes are linked to it.",
        },
      };
    }

    if (emailStudentRows[0]) {
      return {
        ok: false,
        error: {
          code: "EMAIL_TAKEN",
          message: "Another student already uses this email.",
        },
      };
    }

    if (
      existingUserRows[0] &&
      (existingUserRows[0].role !== "student" || existingUserRows[0].id !== existing.userId)
    ) {
      return {
        ok: false,
        error: {
          code: "ROLE_CONFLICT",
          message: `This email already belongs to a ${existingUserRows[0].role} account.`,
        },
      };
    }

    if (enrollmentRows[0]) {
      return {
        ok: false,
        error: {
          code: "ENROLLMENT_TAKEN",
          message: "Another student already uses this enrolment no.",
        },
      };
    }

    await db
      .update(students)
      .set({
        fullName,
        email: existing.userId !== null ? existing.email : email,
        enrollmentNo,
        divisionId,
        phone,
        status,
        updatedAt: new Date(),
      })
      .where(eq(students.id, id));

    revalidateAdminStudents();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminStudents.updateStudent failed:",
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

export async function setStudentStatus(input: {
  id: string;
  status: StudentStatus;
}): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = setStudentStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid student status.",
      },
    };
  }

  try {
    const updated = await db
      .update(students)
      .set({
        status: parsed.data.status,
        updatedAt: new Date(),
      })
      .where(eq(students.id, parsed.data.id))
      .returning({ id: students.id });

    if (updated.length === 0) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Student not found." },
      };
    }

    revalidateAdminStudents();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminStudents.setStudentStatus failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "UPDATE_FAILED",
        message: "Couldn't update status right now. Please try again.",
      },
    };
  }
}
