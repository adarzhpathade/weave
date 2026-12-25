"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/actions/types";
import {
  advanceSemesterSchema,
  createDivisionSchema,
  updateDivisionNameSchema,
  type AdvanceSemesterInput,
  type CreateDivisionInput,
  type UpdateDivisionNameInput,
} from "@/lib/admin/classesSchema";
import { getSessionAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { divisions, programs } from "@/lib/db/schema";

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

function revalidateClassViews(): void {
  revalidatePath("/admin", "layout");
  revalidatePath("/home");
  revalidatePath("/subjects", "layout");
  revalidatePath("/graph");
  revalidatePath("/faculty", "layout");
}

export async function createDivision(
  input: CreateDivisionInput,
): Promise<ActionResult<{ id: string }>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = createDivisionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the class details.",
      },
    };
  }

  const { programId, name, admissionYear, currentSemester } = parsed.data;

  try {
    const [programRow, duplicateRow] = await Promise.all([
      db.select({ id: programs.id }).from(programs).where(eq(programs.id, programId)).limit(1),
      db
        .select({ id: divisions.id })
        .from(divisions)
        .where(
          and(
            eq(divisions.programId, programId),
            sql`lower(${divisions.name}) = ${name.toLowerCase()}`,
            eq(divisions.admissionYear, admissionYear),
          ),
        )
        .limit(1),
    ]);

    if (!programRow[0]) {
      return {
        ok: false,
        error: { code: "INVALID_PROGRAM", message: "Choose a valid program." },
      };
    }

    if (duplicateRow[0]) {
      return {
        ok: false,
        error: {
          code: "DUPLICATE_CLASS",
          message: `${name} (${admissionYear}) already exists for this program.`,
        },
      };
    }

    const [created] = await db
      .insert(divisions)
      .values({
        programId,
        name,
        admissionYear,
        currentSemester,
      })
      .returning({ id: divisions.id });

    if (!created) {
      return {
        ok: false,
        error: { code: "CREATE_FAILED", message: "Couldn't add the class right now." },
      };
    }

    revalidateClassViews();
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error(
      "adminClasses.createDivision failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: { code: "CREATE_FAILED", message: "Couldn't add the class right now." },
    };
  }
}

export async function updateDivisionName(
  input: UpdateDivisionNameInput,
): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = updateDivisionNameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Enter a valid class name.",
      },
    };
  }

  const { id, name } = parsed.data;

  try {
    const [existing] = await db
      .select({
        id: divisions.id,
        programId: divisions.programId,
        admissionYear: divisions.admissionYear,
      })
      .from(divisions)
      .where(eq(divisions.id, id))
      .limit(1);

    if (!existing) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Class not found." } };
    }

    const [duplicate] = await db
      .select({ id: divisions.id })
      .from(divisions)
      .where(
        and(
          eq(divisions.programId, existing.programId),
          sql`lower(${divisions.name}) = ${name.toLowerCase()}`,
          eq(divisions.admissionYear, existing.admissionYear),
          ne(divisions.id, id),
        ),
      )
      .limit(1);

    if (duplicate) {
      return {
        ok: false,
        error: {
          code: "DUPLICATE_CLASS",
          message: `${name} (${existing.admissionYear}) already exists for this program.`,
        },
      };
    }

    await db
      .update(divisions)
      .set({ name, updatedAt: new Date() })
      .where(eq(divisions.id, id));

    revalidateClassViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminClasses.updateDivisionName failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: { code: "UPDATE_FAILED", message: "Couldn't rename the class right now." },
    };
  }
}

export async function advanceDivisionSemester(
  input: AdvanceSemesterInput,
): Promise<ActionResult<{ newSemester: number }>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = advanceSemesterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Semester 8 can't move further.",
      },
    };
  }

  const { id, expectedSemester } = parsed.data;
  const nextSemester = expectedSemester + 1;

  try {
    const [existing] = await db
      .select({ id: divisions.id, currentSemester: divisions.currentSemester })
      .from(divisions)
      .where(eq(divisions.id, id))
      .limit(1);

    if (!existing) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Class not found." } };
    }

    if (existing.currentSemester >= 8) {
      return {
        ok: false,
        error: { code: "MAX_SEMESTER", message: "Semester 8 can't move to another semester." },
      };
    }

    const updated = await db
      .update(divisions)
      .set({
        currentSemester: nextSemester,
        updatedAt: new Date(),
      })
      .where(and(eq(divisions.id, id), eq(divisions.currentSemester, expectedSemester)))
      .returning({ id: divisions.id, currentSemester: divisions.currentSemester });

    if (updated.length === 0) {
      return {
        ok: false,
        error: {
          code: "SEMESTER_CONFLICT",
          message: "This class was already moved. Refresh and check its current semester.",
        },
      };
    }

    revalidateClassViews();
    return { ok: true, data: { newSemester: updated[0]!.currentSemester } };
  } catch (error) {
    console.error(
      "adminClasses.advanceDivisionSemester failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: { code: "UPDATE_FAILED", message: "Couldn't move this class right now." },
    };
  }
}
