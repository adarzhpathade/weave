import { z } from "zod";

export const divisionNameSchema = z
  .string()
  .trim()
  .min(1, "Class name is required.")
  .max(32, "Class name must be 32 characters or fewer.");

export const admissionYearSchema = z.coerce
  .number()
  .int("Admission year must be a whole number.")
  .min(2000, "Admission year must be 2000 or later.")
  .max(2100, "Admission year looks invalid.");

export const semesterSchema = z.coerce
  .number()
  .int("Semester must be a whole number.")
  .min(3, "Semester must be between 3 and 8.")
  .max(8, "Semester must be between 3 and 8.");

export const createDivisionSchema = z.object({
  programId: z.string().uuid("Choose a program."),
  name: divisionNameSchema,
  admissionYear: admissionYearSchema,
  currentSemester: semesterSchema,
});

export const updateDivisionNameSchema = z.object({
  id: z.string().uuid("Invalid class."),
  name: divisionNameSchema,
});

export const advanceSemesterSchema = z.object({
  id: z.string().uuid("Invalid class."),
  expectedSemester: z.number().int().min(3).max(7, "Semester 8 can't move further."),
});

export type CreateDivisionInput = z.input<typeof createDivisionSchema>;
export type UpdateDivisionNameInput = z.input<typeof updateDivisionNameSchema>;
export type AdvanceSemesterInput = z.input<typeof advanceSemesterSchema>;
