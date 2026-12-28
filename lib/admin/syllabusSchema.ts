import { z } from "zod";

export const SUBJECT_COLOR_TOKENS = [
  "subject-1",
  "subject-2",
  "subject-3",
  "subject-4",
  "subject-5",
  "subject-6",
] as const;

export type SubjectColorToken = (typeof SUBJECT_COLOR_TOKENS)[number];

export const programSubjectKindSchema = z.enum([
  "core",
  "departmental_elective",
  "open_elective",
]);

export type ProgramSubjectKind = z.infer<typeof programSubjectKindSchema>;

export const subjectCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, "Subject code must be at least 2 characters.")
  .max(32, "Subject code must be 32 characters or fewer.");

export const subjectNameSchema = z
  .string()
  .trim()
  .min(2, "Subject name must be at least 2 characters.")
  .max(160, "Subject name must be 160 characters or fewer.");

export const subjectShortNameSchema = z
  .string()
  .trim()
  .min(1, "Short name is required.")
  .max(16, "Short name must be 16 characters or fewer.");

export const colorTokenSchema = z.enum(SUBJECT_COLOR_TOKENS, {
  message: "Choose a subject colour.",
});

export const placementInputSchema = z
  .object({
    programId: z.string().uuid("Invalid program."),
    semester: z.coerce
      .number()
      .int("Semester must be a whole number.")
      .min(3, "Semester must be between 3 and 8.")
      .max(8, "Semester must be between 3 and 8."),
    order: z.coerce
      .number()
      .int("Order must be a whole number.")
      .min(1, "Order must be 1 or greater.")
      .max(50, "Order must be 50 or less."),
    kind: programSubjectKindSchema,
    electiveGroup: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : value.toUpperCase()))
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "core" && data.electiveGroup !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["electiveGroup"],
        message: "Core subjects must not have an elective group.",
      });
    }
    if (data.kind !== "core" && !data.electiveGroup) {
      ctx.addIssue({
        code: "custom",
        path: ["electiveGroup"],
        message: "Elective subjects must have an elective group.",
      });
    }
  });

export const createSubjectSchema = z.object({
  code: subjectCodeSchema,
  name: subjectNameSchema,
  shortName: subjectShortNameSchema,
  colorToken: colorTokenSchema,
  placements: z.array(placementInputSchema).min(1, "Place the subject in at least one program."),
});

export const updateSubjectSchema = createSubjectSchema.extend({
  id: z.string().uuid("Invalid subject."),
});

export const unitTitleSchema = z
  .string()
  .trim()
  .min(2, "Unit title must be at least 2 characters.")
  .max(160, "Unit title must be 160 characters or fewer.");

export const topicTitleSchema = z
  .string()
  .trim()
  .min(2, "Topic title must be at least 2 characters.")
  .max(200, "Topic title must be 200 characters or fewer.");

export const REORDER_TEMP_OFFSET = 1000;

export type ReorderStep = {
  id: string;
  order: number;
};

/**
 * Produces two-phase reorder updates (+1000 first, then final 1..N) so unique
 * `(parent_id, order)` constraints never collide during a batch reorder.
 */
export function planTwoPhaseReorder(orderedIds: readonly string[]): {
  tempSteps: ReorderStep[];
  finalSteps: ReorderStep[];
} {
  const tempSteps = orderedIds.map((id, index) => ({
    id,
    order: REORDER_TEMP_OFFSET + index + 1,
  }));
  const finalSteps = orderedIds.map((id, index) => ({
    id,
    order: index + 1,
  }));
  return { tempSteps, finalSteps };
}

/** Moves `targetId` one slot up or down inside `orderedIds`, returning null if already at boundary or missing. */
export function swapAdjacentId(
  orderedIds: readonly string[],
  targetId: string,
  direction: "up" | "down",
): string[] | null {
  const index = orderedIds.indexOf(targetId);
  if (index < 0) return null;
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= orderedIds.length) return null;
  const next = [...orderedIds];
  const current = next[index]!;
  next[index] = next[swapIndex]!;
  next[swapIndex] = current;
  return next;
}

export function colorIndexFromToken(token: string): number {
  const match = /^subject-(\d+)$/.exec(token.trim());
  const parsed = match ? Number.parseInt(match[1] ?? "1", 10) : 1;
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function formatLinkedDependencies(counts: {
  noteLinks?: number;
  assignments?: number;
  resources?: number;
  quizzes?: number;
  quizAttempts?: number;
}): string | null {
  const parts: string[] = [];
  if (counts.noteLinks && counts.noteLinks > 0) {
    parts.push(`${counts.noteLinks} student ${counts.noteLinks === 1 ? "note" : "notes"}`);
  }
  if (counts.assignments && counts.assignments > 0) {
    parts.push(`${counts.assignments} ${counts.assignments === 1 ? "assignment" : "assignments"}`);
  }
  if (counts.resources && counts.resources > 0) {
    parts.push(`${counts.resources} study ${counts.resources === 1 ? "PDF" : "PDFs"}`);
  }
  if (counts.quizzes && counts.quizzes > 0) {
    parts.push(`${counts.quizzes} ${counts.quizzes === 1 ? "quiz" : "quizzes"}`);
  }
  if (counts.quizAttempts && counts.quizAttempts > 0) {
    parts.push(
      `${counts.quizAttempts} quiz ${counts.quizAttempts === 1 ? "attempt" : "attempts"}`,
    );
  }
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0]!;
  const head = parts.slice(0, -1).join(", ");
  return `${head} and ${parts[parts.length - 1]}`;
}
