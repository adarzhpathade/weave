"use server";

import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions/types";
import {
  createSubjectSchema,
  formatLinkedDependencies,
  planTwoPhaseReorder,
  swapAdjacentId,
  topicTitleSchema,
  unitTitleSchema,
  updateSubjectSchema,
} from "@/lib/admin/syllabusSchema";
import { getSessionAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import {
  assignments,
  divisions,
  facultyTeaching,
  noteLinks,
  programs,
  programSubjects,
  quizAttempts,
  quizzes,
  resources,
  studentElectives,
  subjects,
  topics,
  units,
} from "@/lib/db/schema";

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

const uuidSchema = z.string().uuid("Invalid identifier.");

function revalidateSyllabusViews(): void {
  revalidatePath("/admin", "layout");
  revalidatePath("/subjects", "layout");
  revalidatePath("/home");
  revalidatePath("/graph");
  revalidatePath("/faculty", "layout");
}

export async function createSubject(
  input: z.input<typeof createSubjectSchema>,
): Promise<ActionResult<{ id: string }>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = createSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the subject details.",
      },
    };
  }

  const { code, name, shortName, colorToken, placements } = parsed.data;
  const programIds = placements.map((p) => p.programId);
  if (new Set(programIds).size !== programIds.length) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Duplicate programs in semester plan." },
    };
  }

  try {
    const programRows = await db
      .select({ id: programs.id, departmentId: programs.departmentId })
      .from(programs)
      .where(inArray(programs.id, programIds));

    if (programRows.length !== programIds.length) {
      return {
        ok: false,
        error: { code: "INVALID_INPUT", message: "Choose valid programs." },
      };
    }

    const departmentId = programRows[0]!.departmentId;
    const [existingCode] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.departmentId, departmentId), eq(subjects.code, code)))
      .limit(1);

    if (existingCode) {
      return {
        ok: false,
        error: {
          code: "CODE_TAKEN",
          message: `Subject code ${code} already exists.`,
        },
      };
    }

    const subjectId = randomUUID();
    const now = new Date();

    await db.batch([
      db.insert(subjects).values({
        id: subjectId,
        departmentId,
        code,
        name,
        shortName,
        colorToken,
        createdAt: now,
        updatedAt: now,
      }),
      db.insert(programSubjects).values(
        placements.map((p) => ({
          programId: p.programId,
          subjectId,
          semester: p.semester,
          order: p.order,
          kind: p.kind,
          electiveGroup: p.electiveGroup,
          createdAt: now,
          updatedAt: now,
        })),
      ),
    ]);

    revalidateSyllabusViews();
    return { ok: true, data: { id: subjectId } };
  } catch (error) {
    console.error(
      "adminSyllabus.createSubject failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: { code: "CREATE_FAILED", message: "Couldn't add the subject right now." },
    };
  }
}

export async function updateSubjectAndPlans(
  input: z.input<typeof updateSubjectSchema>,
): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = updateSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please check the subject details.",
      },
    };
  }

  const { id, code, name, shortName, colorToken, placements } = parsed.data;
  const programIds = placements.map((p) => p.programId);
  if (new Set(programIds).size !== programIds.length) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Duplicate programs in semester plan." },
    };
  }

  try {
    const [existingRows, existingPlans, electiveRows] = await Promise.all([
      db
        .select({
          id: subjects.id,
          departmentId: subjects.departmentId,
        })
        .from(subjects)
        .where(eq(subjects.id, id))
        .limit(1),
      db
        .select({
          id: programSubjects.id,
          programId: programSubjects.programId,
        })
        .from(programSubjects)
        .where(eq(programSubjects.subjectId, id)),
      db
        .select({
          programId: studentElectives.programId,
          count: sql<number>`count(*)::int`,
        })
        .from(studentElectives)
        .where(eq(studentElectives.subjectId, id))
        .groupBy(studentElectives.programId),
    ]);

    const existing = existingRows[0];
    if (!existing) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Subject not found." } };
    }

    const [codeConflict] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(
        and(
          eq(subjects.departmentId, existing.departmentId),
          eq(subjects.code, code),
          ne(subjects.id, id),
        ),
      )
      .limit(1);

    if (codeConflict) {
      return {
        ok: false,
        error: { code: "CODE_TAKEN", message: `Subject code ${code} already exists.` },
      };
    }

    const desiredByProgram = new Map(placements.map((p) => [p.programId, p]));
    const existingByProgram = new Map(existingPlans.map((p) => [p.programId, p.id]));
    const electivesByProgram = new Map(
      electiveRows.map((e) => [e.programId, Number(e.count) || 0]),
    );

    const toInsert = placements.filter((p) => !existingByProgram.has(p.programId));
    const toUpdate = placements.filter((p) => existingByProgram.has(p.programId));
    const toDeleteIds: string[] = [];

    const removedProgramIds = existingPlans
      .map((plan) => plan.programId)
      .filter((programId) => !desiredByProgram.has(programId));
    if (removedProgramIds.length > 0) {
      const [taught] = await db
        .select({ id: facultyTeaching.id })
        .from(facultyTeaching)
        .innerJoin(divisions, eq(facultyTeaching.divisionId, divisions.id))
        .where(
          and(eq(facultyTeaching.subjectId, id), inArray(divisions.programId, removedProgramIds)),
        )
        .limit(1);
      if (taught) {
        return {
          ok: false,
          error: {
            code: "IN_USE",
            message: "Can't remove this subject from a program while a teacher is assigned to it there.",
          },
        };
      }
    }

    for (const plan of existingPlans) {
      if (!desiredByProgram.has(plan.programId)) {
        if ((electivesByProgram.get(plan.programId) ?? 0) > 0) {
          return {
            ok: false,
            error: {
              code: "IN_USE",
              message: "Can't remove a program placement where students picked this elective.",
            },
          };
        }
        toDeleteIds.push(plan.id);
      }
    }

    const now = new Date();
    const statements = [
      db
        .update(subjects)
        .set({ code, name, shortName, colorToken, updatedAt: now })
        .where(eq(subjects.id, id)),
      ...(toInsert.length > 0
        ? [
            db.insert(programSubjects).values(
              toInsert.map((p) => ({
                programId: p.programId,
                subjectId: id,
                semester: p.semester,
                order: p.order,
                kind: p.kind,
                electiveGroup: p.electiveGroup,
                createdAt: now,
                updatedAt: now,
              })),
            ),
          ]
        : []),
      ...toUpdate.map((p) =>
        db
          .update(programSubjects)
          .set({
            semester: p.semester,
            order: p.order,
            kind: p.kind,
            electiveGroup: p.electiveGroup,
            updatedAt: now,
          })
          .where(eq(programSubjects.id, existingByProgram.get(p.programId)!)),
      ),
      ...toDeleteIds.map((planId) =>
        db.delete(programSubjects).where(eq(programSubjects.id, planId)),
      ),
    ];

    const [first, ...rest] = statements;
    if (first) await db.batch([first, ...rest]);

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.updateSubjectAndPlans failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: { code: "UPDATE_FAILED", message: "Couldn't save the subject right now." },
    };
  }
}

export async function addUnit(input: {
  subjectId: string;
  title: string;
}): Promise<ActionResult<{ id: string }>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = z
    .object({ subjectId: uuidSchema, title: unitTitleSchema })
    .safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Enter a valid unit title.",
      },
    };
  }

  try {
    const [maxRow] = await db
      .select({ maxOrder: sql<number | null>`max(${units.order})::int` })
      .from(units)
      .where(eq(units.subjectId, parsed.data.subjectId));

    const nextOrder = (maxRow?.maxOrder ?? 0) + 1;
    const [created] = await db
      .insert(units)
      .values({
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        order: nextOrder,
      })
      .returning({ id: units.id });

    if (!created) {
      return { ok: false, error: { code: "CREATE_FAILED", message: "Couldn't add unit." } };
    }

    revalidateSyllabusViews();
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error(
      "adminSyllabus.addUnit failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "CREATE_FAILED", message: "Couldn't add unit." } };
  }
}

export async function renameUnit(input: {
  unitId: string;
  title: string;
}): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = z.object({ unitId: uuidSchema, title: unitTitleSchema }).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Enter a valid unit title.",
      },
    };
  }

  try {
    const updated = await db
      .update(units)
      .set({ title: parsed.data.title, updatedAt: new Date() })
      .where(eq(units.id, parsed.data.unitId))
      .returning({ id: units.id });

    if (updated.length === 0) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Unit not found." } };
    }

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.renameUnit failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "UPDATE_FAILED", message: "Couldn't rename unit." } };
  }
}

export async function moveUnit(input: {
  unitId: string;
  direction: "up" | "down";
}): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = z
    .object({ unitId: uuidSchema, direction: z.enum(["up", "down"]) })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Invalid reorder request." } };
  }

  try {
    const [target] = await db
      .select({ id: units.id, subjectId: units.subjectId })
      .from(units)
      .where(eq(units.id, parsed.data.unitId))
      .limit(1);

    if (!target) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Unit not found." } };
    }

    const siblings = await db
      .select({ id: units.id })
      .from(units)
      .where(eq(units.subjectId, target.subjectId))
      .orderBy(asc(units.order));

    const nextIds = swapAdjacentId(
      siblings.map((s) => s.id),
      target.id,
      parsed.data.direction,
    );
    if (!nextIds) {
      return { ok: true, data: null };
    }

    const { tempSteps, finalSteps } = planTwoPhaseReorder(nextIds);
    const now = new Date();
    const statements = [
      ...tempSteps.map((s) => db.update(units).set({ order: s.order }).where(eq(units.id, s.id))),
      ...finalSteps.map((s) =>
        db.update(units).set({ order: s.order, updatedAt: now }).where(eq(units.id, s.id)),
      ),
    ];
    const [first, ...rest] = statements;
    if (first) await db.batch([first, ...rest]);

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.moveUnit failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "REORDER_FAILED", message: "Couldn't reorder unit." } };
  }
}

export async function deleteUnit(unitId: string): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsedId = uuidSchema.safeParse(unitId);
  if (!parsedId.success) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Invalid unit." } };
  }

  try {
    const [unitRow] = await db
      .select({ id: units.id, subjectId: units.subjectId })
      .from(units)
      .where(eq(units.id, parsedId.data))
      .limit(1);

    if (!unitRow) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Unit not found." } };
    }

    const unitTopics = await db
      .select({ id: topics.id })
      .from(topics)
      .where(eq(topics.unitId, unitRow.id));
    const topicIds = unitTopics.map((t) => t.id);

    const [noteLinkCountRow, assignmentCountRow, resourceCountRow, quizCountRow, attemptCountRow] =
      await Promise.all([
        topicIds.length > 0
          ? db
              .select({ count: sql<number>`count(*)::int` })
              .from(noteLinks)
              .where(inArray(noteLinks.topicId, topicIds))
          : Promise.resolve([{ count: 0 }]),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(assignments)
          .where(eq(assignments.unitId, unitRow.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(resources)
          .where(eq(resources.unitId, unitRow.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(quizzes)
          .where(
            topicIds.length > 0
              ? or(eq(quizzes.unitId, unitRow.id), inArray(quizzes.topicId, topicIds))
              : eq(quizzes.unitId, unitRow.id),
          ),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(quizAttempts)
          .where(
            topicIds.length > 0
              ? or(eq(quizAttempts.unitId, unitRow.id), inArray(quizAttempts.topicId, topicIds))
              : eq(quizAttempts.unitId, unitRow.id),
          ),
      ]);

    const linkedText = formatLinkedDependencies({
      noteLinks: Number(noteLinkCountRow[0]?.count ?? 0),
      assignments: Number(assignmentCountRow[0]?.count ?? 0),
      resources: Number(resourceCountRow[0]?.count ?? 0),
      quizzes: Number(quizCountRow[0]?.count ?? 0),
      quizAttempts: Number(attemptCountRow[0]?.count ?? 0),
    });

    if (linkedText) {
      return {
        ok: false,
        error: {
          code: "IN_USE",
          message: `Can't delete this unit because ${linkedText} point at it. Rename it instead.`,
        },
      };
    }

    const remainingUnits = await db
      .select({ id: units.id })
      .from(units)
      .where(and(eq(units.subjectId, unitRow.subjectId), ne(units.id, unitRow.id)))
      .orderBy(asc(units.order));

    const { tempSteps, finalSteps } = planTwoPhaseReorder(remainingUnits.map((u) => u.id));
    const now = new Date();
    const statements = [
      db.delete(units).where(eq(units.id, unitRow.id)),
      ...tempSteps.map((s) => db.update(units).set({ order: s.order }).where(eq(units.id, s.id))),
      ...finalSteps.map((s) =>
        db.update(units).set({ order: s.order, updatedAt: now }).where(eq(units.id, s.id)),
      ),
    ];
    const [first, ...rest] = statements;
    if (first) await db.batch([first, ...rest]);

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.deleteUnit failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "DELETE_FAILED", message: "Couldn't delete unit." } };
  }
}

export async function addTopic(input: {
  unitId: string;
  title: string;
}): Promise<ActionResult<{ id: string }>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = z.object({ unitId: uuidSchema, title: topicTitleSchema }).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Enter a valid topic title.",
      },
    };
  }

  try {
    const [maxRow] = await db
      .select({ maxOrder: sql<number | null>`max(${topics.order})::int` })
      .from(topics)
      .where(eq(topics.unitId, parsed.data.unitId));

    const nextOrder = (maxRow?.maxOrder ?? 0) + 1;
    const [created] = await db
      .insert(topics)
      .values({
        unitId: parsed.data.unitId,
        title: parsed.data.title,
        order: nextOrder,
      })
      .returning({ id: topics.id });

    if (!created) {
      return { ok: false, error: { code: "CREATE_FAILED", message: "Couldn't add topic." } };
    }

    revalidateSyllabusViews();
    return { ok: true, data: { id: created.id } };
  } catch (error) {
    console.error(
      "adminSyllabus.addTopic failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "CREATE_FAILED", message: "Couldn't add topic." } };
  }
}

export async function renameTopic(input: {
  topicId: string;
  title: string;
}): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = z.object({ topicId: uuidSchema, title: topicTitleSchema }).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Enter a valid topic title.",
      },
    };
  }

  try {
    const updated = await db
      .update(topics)
      .set({ title: parsed.data.title, updatedAt: new Date() })
      .where(eq(topics.id, parsed.data.topicId))
      .returning({ id: topics.id });

    if (updated.length === 0) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Topic not found." } };
    }

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.renameTopic failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "UPDATE_FAILED", message: "Couldn't rename topic." } };
  }
}

export async function moveTopic(input: {
  topicId: string;
  direction: "up" | "down";
}): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsed = z
    .object({ topicId: uuidSchema, direction: z.enum(["up", "down"]) })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Invalid reorder request." } };
  }

  try {
    const [target] = await db
      .select({ id: topics.id, unitId: topics.unitId })
      .from(topics)
      .where(eq(topics.id, parsed.data.topicId))
      .limit(1);

    if (!target) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Topic not found." } };
    }

    const siblings = await db
      .select({ id: topics.id })
      .from(topics)
      .where(eq(topics.unitId, target.unitId))
      .orderBy(asc(topics.order));

    const nextIds = swapAdjacentId(
      siblings.map((s) => s.id),
      target.id,
      parsed.data.direction,
    );
    if (!nextIds) {
      return { ok: true, data: null };
    }

    const { tempSteps, finalSteps } = planTwoPhaseReorder(nextIds);
    const now = new Date();
    const statements = [
      ...tempSteps.map((s) => db.update(topics).set({ order: s.order }).where(eq(topics.id, s.id))),
      ...finalSteps.map((s) =>
        db.update(topics).set({ order: s.order, updatedAt: now }).where(eq(topics.id, s.id)),
      ),
    ];
    const [first, ...rest] = statements;
    if (first) await db.batch([first, ...rest]);

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.moveTopic failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "REORDER_FAILED", message: "Couldn't reorder topic." } };
  }
}

export async function deleteTopic(topicId: string): Promise<ActionResult<null>> {
  const admin = await getSessionAdmin();
  if (!admin) return { ok: false, error: UNAUTHORIZED_ERROR };

  const parsedId = uuidSchema.safeParse(topicId);
  if (!parsedId.success) {
    return { ok: false, error: { code: "INVALID_INPUT", message: "Invalid topic." } };
  }

  try {
    const [topicRow] = await db
      .select({ id: topics.id, unitId: topics.unitId })
      .from(topics)
      .where(eq(topics.id, parsedId.data))
      .limit(1);

    if (!topicRow) {
      return { ok: false, error: { code: "NOT_FOUND", message: "Topic not found." } };
    }

    const [noteLinkCountRow, quizCountRow, attemptCountRow] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(noteLinks)
        .where(eq(noteLinks.topicId, topicRow.id)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(quizzes)
        .where(eq(quizzes.topicId, topicRow.id)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(quizAttempts)
        .where(eq(quizAttempts.topicId, topicRow.id)),
    ]);

    const linkedText = formatLinkedDependencies({
      noteLinks: Number(noteLinkCountRow[0]?.count ?? 0),
      quizzes: Number(quizCountRow[0]?.count ?? 0),
      quizAttempts: Number(attemptCountRow[0]?.count ?? 0),
    });

    if (linkedText) {
      return {
        ok: false,
        error: {
          code: "IN_USE",
          message: `Can't delete this topic because ${linkedText} point at it. Rename it instead.`,
        },
      };
    }

    const remainingTopics = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.unitId, topicRow.unitId), ne(topics.id, topicRow.id)))
      .orderBy(asc(topics.order));

    const { tempSteps, finalSteps } = planTwoPhaseReorder(remainingTopics.map((t) => t.id));
    const now = new Date();
    const statements = [
      db.delete(topics).where(eq(topics.id, topicRow.id)),
      ...tempSteps.map((s) => db.update(topics).set({ order: s.order }).where(eq(topics.id, s.id))),
      ...finalSteps.map((s) =>
        db.update(topics).set({ order: s.order, updatedAt: now }).where(eq(topics.id, s.id)),
      ),
    ];
    const [first, ...rest] = statements;
    if (first) await db.batch([first, ...rest]);

    revalidateSyllabusViews();
    return { ok: true, data: null };
  } catch (error) {
    console.error(
      "adminSyllabus.deleteTopic failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return { ok: false, error: { code: "DELETE_FAILED", message: "Couldn't delete topic." } };
  }
}
