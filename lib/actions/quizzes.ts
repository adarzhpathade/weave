"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { QuizResult, QuizScope } from "@/components/quizzes/types";
import { startPracticeQuiz, submitPracticeQuiz } from "@/lib/ai/quiz/service";
import { getSessionStudent } from "@/lib/auth/session";
import type { ActionResult } from "./types";

const uuidSchema = z.string().uuid("Invalid identifier.");

const startQuizSchema = z.object({
  subjectId: uuidSchema,
  unitId: uuidSchema,
  topicId: uuidSchema.nullable(),
  another: z.boolean().optional(),
});

const submitQuizSchema = z.object({
  quizId: uuidSchema,
  answers: z.array(z.number().int().min(0).max(3)),
});

export async function startQuiz(
  input: QuizScope & { another?: boolean },
): Promise<ActionResult<{ quizId: string }>> {
  const student = await getSessionStudent();
  if (!student) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Please sign in to start a practice quiz.",
      },
    };
  }

  const parsed = startQuizSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid quiz selection.",
      },
    };
  }

  return startPracticeQuiz(student, parsed.data);
}

export async function submitQuiz(input: {
  quizId: string;
  answers: number[];
}): Promise<ActionResult<QuizResult>> {
  const student = await getSessionStudent();
  if (!student) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Please sign in to submit your quiz.",
      },
    };
  }

  const parsed = submitQuizSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Invalid quiz answers.",
      },
    };
  }

  const result = await submitPracticeQuiz(student, parsed.data);
  if (result.ok) {
    revalidatePath("/quizzes");
    revalidatePath("/home");
    revalidatePath("/subjects");
    revalidatePath("/subjects/[subjectId]", "page");
    revalidatePath("/graph");
  }

  return result;
}
