import { z } from "zod";

export const studentStatusSchema = z.enum(["active", "inactive"]);
export type StudentStatus = z.infer<typeof studentStatusSchema>;

export const studentEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.");

export const studentNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(120, "Name must be 120 characters or fewer.");

export const studentEnrollmentSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, "Enrolment no. must be at least 3 characters.")
  .max(32, "Enrolment no. must be 32 characters or fewer.")
  .regex(
    /^[A-Z0-9_-]+$/,
    "Enrolment no. may only contain letters, numbers, hyphens, and underscores.",
  );

export const studentPhoneSchema = z
  .string()
  .trim()
  .max(20, "Phone must be 20 characters or fewer.")
  .transform((value) => (value === "" ? null : value))
  .nullable();

export const createStudentSchema = z.object({
  fullName: studentNameSchema,
  email: studentEmailSchema,
  enrollmentNo: studentEnrollmentSchema,
  divisionId: z.string().uuid("Choose a class."),
  phone: studentPhoneSchema.optional().default(null),
  status: studentStatusSchema.default("active"),
});

export const updateStudentSchema = createStudentSchema.extend({
  id: z.string().uuid("Invalid student."),
});

export const setStudentStatusSchema = z.object({
  id: z.string().uuid("Invalid student."),
  status: studentStatusSchema,
});

export type CreateStudentInput = z.input<typeof createStudentSchema>;
export type UpdateStudentInput = z.input<typeof updateStudentSchema>;
