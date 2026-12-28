import { z } from "zod";
import { studentEmailSchema } from "./studentsSchema";

export const teacherClassPairSchema = z.object({
  divisionId: z.string().uuid("Invalid class."),
  subjectId: z.string().uuid("Invalid subject."),
});

export const teacherNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(120, "Name must be 120 characters or fewer.");

export const createTeacherSchema = z.object({
  name: teacherNameSchema,
  email: studentEmailSchema,
  classes: z.array(teacherClassPairSchema).default([]),
});

export const updateTeacherSchema = createTeacherSchema.extend({
  id: z.string().uuid("Invalid teacher."),
});

export type TeacherClassPair = z.infer<typeof teacherClassPairSchema>;
export type CreateTeacherInput = z.input<typeof createTeacherSchema>;
export type UpdateTeacherInput = z.input<typeof updateTeacherSchema>;
