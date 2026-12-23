"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, notExists, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { MarkStatus } from "@/components/faculty/types";
import type { ActionResult } from "@/lib/actions/types";
import { canTeach, getSessionFaculty } from "@/lib/auth/faculty";
import { db } from "@/lib/db";
import {
  isValidCalendarDate,
  isValidTime24,
  planMarkChanges,
  taughtPairsCondition,
  validateMaxMarksUpdate,
} from "@/lib/db/queries/faculty/assignments";
import type { ExistingMarkRow } from "@/lib/db/queries/faculty/assignments";
import { dateToIst, istToDate, takesSubject } from "@/lib/db/queries/faculty/shared";
import {
  assignmentDivisions,
  assignmentMarks,
  assignments,
  divisions,
  students,
  units,
} from "@/lib/db/schema";
import { notifyNewAssignment, notifyStatusMarked } from "@/lib/push/reminders";

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

const NOT_YOUR_CLASS_ERROR = {
  code: "NOT_YOUR_CLASS",
  message: "You don't teach this class.",
} as const;

const uuidSchema = z.string().uuid("Invalid identifier.");

const titleSchema = z
  .string()
  .trim()
  .min(3, "Title must be at least 3 characters.")
  .max(120, "Title must be 120 characters or fewer.");

const descriptionSchema = z
  .string()
  .trim()
  .max(2000, "Description must be 2,000 characters or fewer.");

const dueDateSchema = z.string().refine(isValidCalendarDate, "Enter a valid due date.");

const dueTimeSchema = z.string().refine(isValidTime24, "Enter a valid due time.");

const maxMarksSchema = z
  .number()
  .int("Max marks must be a whole number.")
  .min(1, "Max marks must be between 1 and 100.")
  .max(100, "Max marks must be between 1 and 100.")
  .nullable();

const createAssignmentSchema = z.object({
  subjectId: uuidSchema,
  divisionIds: z
    .array(uuidSchema)
    .min(1, "Choose at least one division.")
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate divisions are not allowed."),
  unitId: uuidSchema.nullable(),
  title: titleSchema,
  description: descriptionSchema,
  dueDate: dueDateSchema,
  dueTime: dueTimeSchema,
  maxMarks: maxMarksSchema,
});

const updateAssignmentSchema = z.object({
  id: uuidSchema,
  unitId: uuidSchema.nullable(),
  title: titleSchema,
  description: descriptionSchema,
  dueDate: dueDateSchema,
  dueTime: dueTimeSchema,
  maxMarks: maxMarksSchema,
});

const markStatusSchema = z.enum(["submitted", "late", "not_submitted"]);

const saveMarksSchema = z.object({
  assignmentId: uuidSchema,
  marks: z
    .array(
      z.object({
        studentId: uuidSchema,
        status: markStatusSchema.nullable(),
        marks: z
          .number()
          .int("Marks must be a whole number.")
          .min(0, "Marks can't be negative.")
          .nullable(),
        remark: z.string().trim().max(300, "Remark must be 300 characters or fewer.").nullable(),
      }),
    )
    .min(1, "Provide at least one student to update.")
    .max(200, "You can save at most 200 students at a time.")
    .refine(
      (rows) => new Set(rows.map((r) => r.studentId)).size === rows.length,
      "Duplicate students are not allowed.",
    ),
});

function revalidateAssignmentViews(): void {
  revalidatePath("/assignments");
  revalidatePath("/home");
  revalidatePath("/faculty", "layout");
}

export async function createAssignment(input: {
  subjectId: string;
  divisionIds: string[];
  unitId: string | null;
  title: string;
  description: string;
  dueDate: string;
  dueTime: string;
  maxMarks: number | null;
}): Promise<ActionResult<{ id: string }>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = createAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the assignment details.",
      },
    };
  }

  const { subjectId, divisionIds, unitId, title, description, dueDate, dueTime, maxMarks } =
    parsed.data;

  const teachesAll = divisionIds.every((divisionId) => canTeach(faculty, subjectId, divisionId));
  if (!teachesAll) {
    return { ok: false, error: NOT_YOUR_CLASS_ERROR };
  }

  const dueAt = istToDate(dueDate, dueTime);
  const now = new Date();
  if (Number.isNaN(dueAt.getTime()) || dueAt.getTime() <= now.getTime()) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Due date and time must be in the future.",
      },
    };
  }

  try {
    if (unitId !== null) {
      const [unitRow] = await db
        .select({ id: units.id })
        .from(units)
        .where(and(eq(units.id, unitId), eq(units.subjectId, subjectId)))
        .limit(1);

      if (!unitRow) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Selected unit does not belong to this subject.",
          },
        };
      }
    }

    const id = randomUUID();

    await db.batch([
      db.insert(assignments).values({
        id,
        subjectId,
        unitId,
        title,
        description,
        dueAt,
        maxMarks,
        createdBy: faculty.userId,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(assignmentDivisions).values(
        divisionIds.map((divisionId) => ({
          assignmentId: id,
          divisionId,
          createdAt: now,
          updatedAt: now,
        })),
      ),
    ]);

    revalidateAssignmentViews();

    after(async () => {
      try {
        await notifyNewAssignment(id);
      } catch (error) {
        console.error("facultyAssignments.createAssignment notifyNewAssignment failed:", error);
      }
    });

    return { ok: true, data: { id } };
  } catch (error) {
    console.error("facultyAssignments.createAssignment failed:", error);
    return {
      ok: false,
      error: {
        code: "CREATE_FAILED",
        message: "Couldn't create the assignment right now. Please try again.",
      },
    };
  }
}

export async function updateAssignment(input: {
  id: string;
  unitId: string | null;
  title: string;
  description: string;
  dueDate: string;
  dueTime: string;
  maxMarks: number | null;
}): Promise<ActionResult<null>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = updateAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the assignment details.",
      },
    };
  }

  const { id, unitId, title, description, dueDate, dueTime, maxMarks } = parsed.data;
  const newDueAt = istToDate(dueDate, dueTime);
  if (Number.isNaN(newDueAt.getTime())) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Enter a valid due date and time.",
      },
    };
  }

  try {
    const [existingRows, maxMarkRows] = await Promise.all([
      db
        .select({
          id: assignments.id,
          subjectId: assignments.subjectId,
          dueAt: assignments.dueAt,
          divisionId: assignmentDivisions.divisionId,
        })
        .from(assignments)
        .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
        .where(eq(assignments.id, id)),
      db
        .select({
          maxGiven: sql<number | null>`max(${assignmentMarks.marks})::int`,
        })
        .from(assignmentMarks)
        .where(eq(assignmentMarks.assignmentId, id)),
    ]);

    const first = existingRows[0];
    if (!first) {
      return {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: "Assignment not found.",
        },
      };
    }

    const canEdit = existingRows.every((row) =>
      canTeach(faculty, first.subjectId, row.divisionId),
    );
    if (!canEdit) {
      return { ok: false, error: NOT_YOUR_CLASS_ERROR };
    }

    const now = new Date();
    const existingIst = dateToIst(first.dueAt);
    const dueChanged = existingIst.date !== dueDate || existingIst.time !== dueTime;
    if (dueChanged && newDueAt.getTime() <= now.getTime()) {
      return {
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Due date and time must be in the future.",
        },
      };
    }

    const rawMaxGiven = maxMarkRows[0]?.maxGiven;
    const highestGivenMark =
      rawMaxGiven === null || rawMaxGiven === undefined ? null : Number(rawMaxGiven);
    const maxMarksCheck = validateMaxMarksUpdate(maxMarks, highestGivenMark);
    if (!maxMarksCheck.ok) {
      return {
        ok: false,
        error: {
          code: maxMarksCheck.code,
          message: maxMarksCheck.message,
        },
      };
    }

    if (unitId !== null) {
      const [unitRow] = await db
        .select({ id: units.id })
        .from(units)
        .where(and(eq(units.id, unitId), eq(units.subjectId, first.subjectId)))
        .limit(1);

      if (!unitRow) {
        return {
          ok: false,
          error: {
            code: "INVALID_INPUT",
            message: "Selected unit does not belong to this subject.",
          },
        };
      }
    }

    await db
      .update(assignments)
      .set({
        unitId,
        title,
        description,
        dueAt: dueChanged ? newDueAt : first.dueAt,
        maxMarks,
        updatedAt: now,
      })
      .where(eq(assignments.id, id));

    revalidateAssignmentViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error("facultyAssignments.updateAssignment failed:", error);
    return {
      ok: false,
      error: {
        code: "UPDATE_FAILED",
        message: "Couldn't update the assignment right now. Please try again.",
      },
    };
  }
}

export async function deleteAssignment(id: string): Promise<ActionResult<null>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsedId.error.issues[0]?.message ?? "Invalid assignment.",
      },
    };
  }

  const assignmentId = parsedId.data;

  try {
    const existingRows = await db
      .select({
        id: assignments.id,
        subjectId: assignments.subjectId,
        divisionId: assignmentDivisions.divisionId,
      })
      .from(assignments)
      .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
      .where(eq(assignments.id, assignmentId));

    const first = existingRows[0];
    if (!first) {
      return {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: "Assignment not found.",
        },
      };
    }

    const canEdit = existingRows.every((row) =>
      canTeach(faculty, first.subjectId, row.divisionId),
    );
    if (!canEdit) {
      return { ok: false, error: NOT_YOUR_CLASS_ERROR };
    }

    const deleted = await db
      .delete(assignments)
      .where(
        and(
          eq(assignments.id, assignmentId),
          notExists(
            db
              .select({ one: sql`1` })
              .from(assignmentMarks)
              .where(eq(assignmentMarks.assignmentId, assignments.id)),
          ),
        ),
      )
      .returning({ id: assignments.id });

    if (deleted.length === 0) {
      return {
        ok: false,
        error: {
          code: "HAS_MARKS",
          message: "Some students are already marked. Clear their marks first.",
        },
      };
    }

    revalidateAssignmentViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error("facultyAssignments.deleteAssignment failed:", error);
    return {
      ok: false,
      error: {
        code: "DELETE_FAILED",
        message: "Couldn't delete the assignment right now. Please try again.",
      },
    };
  }
}

export async function saveMarks(input: {
  assignmentId: string;
  marks: {
    studentId: string;
    status: MarkStatus | null;
    marks: number | null;
    remark: string | null;
  }[];
}): Promise<ActionResult<{ saved: number }>> {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsed = saveMarksSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the marks and try again.",
      },
    };
  }

  if (faculty.teaching.length === 0) {
    return { ok: false, error: NOT_YOUR_CLASS_ERROR };
  }

  const { assignmentId, marks: markRows } = parsed.data;
  const studentIds = markRows.map((row) => row.studentId);

  try {
    const [assignmentRows, rosterRows] = await Promise.all([
      db
        .select({
          id: assignments.id,
          subjectId: assignments.subjectId,
          maxMarks: assignments.maxMarks,
          divisionId: assignmentDivisions.divisionId,
        })
        .from(assignments)
        .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
        .where(eq(assignments.id, assignmentId)),
      db
        .select({
          studentId: students.id,
          status: assignmentMarks.status,
          marks: assignmentMarks.marks,
          remark: assignmentMarks.remark,
        })
        .from(assignments)
        .innerJoin(assignmentDivisions, eq(assignmentDivisions.assignmentId, assignments.id))
        .innerJoin(divisions, eq(divisions.id, assignmentDivisions.divisionId))
        .innerJoin(students, eq(students.divisionId, divisions.id))
        .leftJoin(
          assignmentMarks,
          and(
            eq(assignmentMarks.assignmentId, assignments.id),
            eq(assignmentMarks.studentId, students.id),
          ),
        )
        .where(
          and(
            eq(assignments.id, assignmentId),
            inArray(students.id, studentIds),
            taughtPairsCondition(assignments.subjectId, divisions.id, faculty.teaching),
            takesSubject(assignments.subjectId),
          ),
        ),
    ]);

    const first = assignmentRows[0];
    if (!first) {
      return {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: "Assignment not found.",
        },
      };
    }

    const teachesAny = assignmentRows.some((row) =>
      canTeach(faculty, first.subjectId, row.divisionId),
    );
    if (!teachesAny) {
      return { ok: false, error: NOT_YOUR_CLASS_ERROR };
    }

    const existingByStudent = new Map<string, ExistingMarkRow | null>();
    for (const row of rosterRows) {
      existingByStudent.set(
        row.studentId,
        row.status
          ? {
              status: row.status,
              marks: row.marks ?? null,
              remark: row.remark ?? null,
            }
          : null,
      );
    }

    const plan = planMarkChanges(markRows, existingByStudent, first.maxMarks);
    if (!plan.ok) {
      return {
        ok: false,
        error: {
          code: plan.code,
          message: plan.message,
        },
      };
    }

    if (plan.saved === 0) {
      return { ok: true, data: { saved: 0 } };
    }

    const now = new Date();
    const upsertQuery =
      plan.toUpsert.length > 0
        ? db
            .insert(assignmentMarks)
            .values(
              plan.toUpsert.map((row) => ({
                assignmentId,
                studentId: row.studentId,
                status: row.status,
                marks: row.marks,
                remark: row.remark,
                markedBy: faculty.userId,
                markedAt: now,
                createdAt: now,
                updatedAt: now,
              })),
            )
            .onConflictDoUpdate({
              target: [assignmentMarks.assignmentId, assignmentMarks.studentId],
              set: {
                status: sql<MarkStatus>`excluded.status`,
                marks: sql<number | null>`excluded.marks`,
                remark: sql<string | null>`excluded.remark`,
                markedBy: faculty.userId,
                markedAt: now,
                updatedAt: now,
              },
            })
        : null;

    const deleteQuery =
      plan.toDelete.length > 0
        ? db
            .delete(assignmentMarks)
            .where(
              and(
                eq(assignmentMarks.assignmentId, assignmentId),
                inArray(assignmentMarks.studentId, plan.toDelete),
              ),
            )
        : null;

    if (upsertQuery && deleteQuery) {
      await db.batch([upsertQuery, deleteQuery]);
    } else if (upsertQuery) {
      await db.batch([upsertQuery]);
    } else if (deleteQuery) {
      await db.batch([deleteQuery]);
    }

    revalidateAssignmentViews();

    if (plan.toNotify.length > 0) {
      const notifyStudentIds = plan.toNotify;
      after(async () => {
        try {
          const batchSize = 5;
          for (let i = 0; i < notifyStudentIds.length; i += batchSize) {
            const group = notifyStudentIds.slice(i, i + batchSize);
            const results = await Promise.allSettled(
              group.map(async (studentId) => notifyStatusMarked(assignmentId, studentId)),
            );
            for (let j = 0; j < results.length; j += 1) {
              const result = results[j];
              if (result && result.status === "rejected") {
                console.error(
                  `facultyAssignments.saveMarks notifyStatusMarked failed for student ${group[j]}:`,
                  result.reason,
                );
              }
            }
          }
        } catch (error) {
          console.error("facultyAssignments.saveMarks notification dispatch failed:", error);
        }
      });
    }

    return { ok: true, data: { saved: plan.saved } };
  } catch (error) {
    console.error("facultyAssignments.saveMarks failed:", error);
    return {
      ok: false,
      error: {
        code: "SAVE_MARKS_FAILED",
        message: "Couldn't save marks right now. Please try again.",
      },
    };
  }
}
