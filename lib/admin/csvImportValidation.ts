import { z } from "zod";
import {
  studentEmailSchema,
  studentEnrollmentSchema,
  studentNameSchema,
  studentPhoneSchema,
} from "./studentsSchema";

export type CsvRowOutcome = "new" | "changed" | "same" | "problem";

export type CsvProblem = {
  rowNumber: number;
  message: string;
};

export type CsvImportPreview = {
  totalRows: number;
  counts: {
    new: number;
    changed: number;
    same: number;
    problem: number;
  };
  problems: CsvProblem[];
};

export type CsvImportResult = {
  imported: number;
  created: number;
  updated: number;
  unchanged: number;
  skippedProblems: number;
};

const yearSchema = z.coerce
  .number()
  .int("Admission year must be a whole number.")
  .min(2000, "Admission year must be 2000 or later.")
  .max(2100, "Admission year looks invalid.");

const semesterSchema = z.coerce
  .number()
  .int("Semester must be a whole number.")
  .min(3, "Semester must be between 3 and 8.")
  .max(8, "Semester must be between 3 and 8.");

const unitNoSchema = z.coerce
  .number()
  .int("Unit number must be a whole number.")
  .min(1, "Unit number must be 1 or greater.")
  .max(50, "Unit number must be 50 or less.");

const syllabusKindSchema = z.enum(["core", "departmental_elective", "open_elective"], {
  message: "Kind must be core, departmental_elective, or open_elective.",
});

export const csvStudentRowSchema = z.object({
  enrollmentNo: studentEnrollmentSchema,
  fullName: studentNameSchema,
  email: studentEmailSchema,
  programCode: z.string().trim().toUpperCase().min(1, "Program is required."),
  divisionName: z.string().trim().min(1, "Division is required."),
  admissionYear: yearSchema,
  phone: studentPhoneSchema,
});

export const csvTeacherRowSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(120, "Name must be 120 characters or fewer."),
  email: studentEmailSchema,
  subjectCode: z.string().trim().toUpperCase().min(1, "Subject code is required."),
  programCode: z.string().trim().toUpperCase().min(1, "Program is required."),
  divisionName: z.string().trim().min(1, "Division is required."),
  admissionYear: yearSchema,
});

export const csvSyllabusRowSchema = z
  .object({
    programCode: z.string().trim().toUpperCase().min(1, "Program is required."),
    semester: semesterSchema,
    kind: syllabusKindSchema,
    electiveGroup: z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : value.toUpperCase())),
    subjectCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, "Subject code must be at least 2 characters.")
      .max(32, "Subject code must be 32 characters or fewer."),
    subjectName: z
      .string()
      .trim()
      .min(2, "Subject name must be at least 2 characters.")
      .max(160, "Subject name must be 160 characters or fewer."),
    shortName: z
      .string()
      .trim()
      .min(1, "Short name is required.")
      .max(16, "Short name must be 16 characters or fewer."),
    unitNo: unitNoSchema,
    unitTitle: z
      .string()
      .trim()
      .min(2, "Unit title must be at least 2 characters.")
      .max(160, "Unit title must be 160 characters or fewer."),
    topic: z
      .string()
      .trim()
      .min(2, "Topic must be at least 2 characters.")
      .max(200, "Topic must be 200 characters or fewer."),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "core" && data.electiveGroup !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["electiveGroup"],
        message: "Core subjects must not have an elective_group.",
      });
    }
    if (data.kind !== "core" && data.electiveGroup === null) {
      ctx.addIssue({
        code: "custom",
        path: ["electiveGroup"],
        message: "Elective subjects must include an elective_group.",
      });
    }
  });

export type ValidatedCsvStudentRow = z.infer<typeof csvStudentRowSchema>;
export type ValidatedCsvTeacherRow = z.infer<typeof csvTeacherRowSchema>;
export type ValidatedCsvSyllabusRow = z.infer<typeof csvSyllabusRowSchema>;
