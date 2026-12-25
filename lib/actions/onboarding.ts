"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ElectivePickInput } from "@/components/onboarding/types";
import { getSessionStudent } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { getElectiveGroupsForStudent } from "@/lib/db/queries/electives";
import { divisions, studentElectives, students } from "@/lib/db/schema";
import { hitRateLimit } from "@/lib/rateLimit";
import {
  findMissingElectiveGroups,
  validateElectivePicksAgainstGroups,
} from "./onboardingValidation";
import type { ActionResult } from "./types";

const saveElectivesSchema = z.object({
  picks: z
    .array(
      z.object({
        electiveGroup: z.string().trim().min(1, "Elective group is required.").max(64),
        subjectId: z.string().uuid("Invalid subject selection."),
      }),
    )
    .min(1, "Choose at least one elective.")
    .max(30, "Too many elective choices."),
});

function revalidateStudentViews(): void {
  revalidatePath("/onboarding");
  revalidatePath("/home");
  revalidatePath("/subjects");
  revalidatePath("/subjects/[subjectId]", "page");
  revalidatePath("/assignments");
  revalidatePath("/notes");
  revalidatePath("/profile");
  revalidatePath("/graph");
  revalidatePath("/(app)", "layout");
}

/**
 * Validates and saves one or more elective picks for the signed-in student.
 * Checks on the server that every option belongs to the specified elective
 * group, the student's own program, and an open semester (3 .. currentSemester).
 */
export async function saveElectives(input: {
  picks: ElectivePickInput[];
}): Promise<ActionResult<{ savedCount: number }>> {
  const student = await getSessionStudent();
  if (!student) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Please sign in to continue.",
      },
    };
  }

  const rl = await hitRateLimit({
    action: "onboarding.saveElectives",
    subject: student.studentId,
    limit: 30,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: {
        code: "RATE_LIMITED",
        message: `Too many updates. Wait ${rl.retryAfterSeconds}s and try again.`,
      },
    };
  }

  const parsed = saveElectivesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid elective selection.",
      },
    };
  }

  try {
    const [contextRow] = await db
      .select({
        programId: divisions.programId,
        currentSemester: divisions.currentSemester,
      })
      .from(students)
      .innerJoin(divisions, eq(students.divisionId, divisions.id))
      .where(and(eq(students.id, student.studentId), eq(students.status, "active")))
      .limit(1);

    if (!contextRow) {
      return {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Please sign in to continue.",
        },
      };
    }

    const groups = await getElectiveGroupsForStudent(
      student.studentId,
      contextRow.programId,
      contextRow.currentSemester,
    );

    const validation = validateElectivePicksAgainstGroups(parsed.data.picks, groups);
    if (!validation.ok) {
      return {
        ok: false,
        error: {
          code: "INVALID_ELECTIVE",
          message: validation.message,
        },
      };
    }

    const now = new Date();
    await db
      .insert(studentElectives)
      .values(
        parsed.data.picks.map((pick) => ({
          studentId: student.studentId,
          programId: contextRow.programId,
          electiveGroup: pick.electiveGroup,
          subjectId: pick.subjectId,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .onConflictDoUpdate({
        target: [studentElectives.studentId, studentElectives.electiveGroup],
        set: {
          programId: contextRow.programId,
          subjectId: sql`excluded.subject_id`,
          updatedAt: now,
        },
      });

    revalidateStudentViews();
    return { ok: true, data: { savedCount: parsed.data.picks.length } };
  } catch (error) {
    console.error("saveElectives failed:", error);
    return {
      ok: false,
      error: {
        code: "SAVE_FAILED",
        message: "Couldn't save your electives right now. Please try again.",
      },
    };
  }
}

/**
 * Completes first-run onboarding by setting `students.onboarded_at`.
 * Refuses if any required elective group in open semesters is still unpicked.
 */
export async function finishOnboarding(): Promise<ActionResult<{ onboardedAt: string }>> {
  const student = await getSessionStudent();
  if (!student) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Please sign in to continue.",
      },
    };
  }

  try {
    const [contextRow] = await db
      .select({
        programId: divisions.programId,
        currentSemester: divisions.currentSemester,
      })
      .from(students)
      .innerJoin(divisions, eq(students.divisionId, divisions.id))
      .where(and(eq(students.id, student.studentId), eq(students.status, "active")))
      .limit(1);

    if (!contextRow) {
      return {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Please sign in to continue.",
        },
      };
    }

    const groups = await getElectiveGroupsForStudent(
      student.studentId,
      contextRow.programId,
      contextRow.currentSemester,
    );
    const missing = findMissingElectiveGroups(groups);
    if (missing.length > 0) {
      return {
        ok: false,
        error: {
          code: "ELECTIVES_REQUIRED",
          message: "Choose an option for every elective before finishing.",
        },
      };
    }

    const now = new Date();
    const [updated] = await db
      .update(students)
      .set({
        onboardedAt: student.onboardedAt ?? now,
        updatedAt: now,
      })
      .where(eq(students.id, student.studentId))
      .returning({ onboardedAt: students.onboardedAt });

    const finalDate = updated?.onboardedAt ?? now;
    revalidateStudentViews();
    return { ok: true, data: { onboardedAt: finalDate.toISOString() } };
  } catch (error) {
    console.error("finishOnboarding failed:", error);
    return {
      ok: false,
      error: {
        code: "FINISH_FAILED",
        message: "Couldn't finish setup right now. Please try again.",
      },
    };
  }
}
