"use server";

import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions/types";
import { CSV_TEMPLATES, parseCsv, type CsvImportKind, type ParsedCsvRow } from "@/lib/admin/csv";
import {
  csvStudentRowSchema,
  csvSyllabusRowSchema,
  csvTeacherRowSchema,
  type CsvImportPreview,
  type CsvImportResult,
  type CsvProblem,
  type ValidatedCsvStudentRow,
  type ValidatedCsvSyllabusRow,
  type ValidatedCsvTeacherRow,
} from "@/lib/admin/csvImportValidation";
import { getSessionAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import {
  divisions,
  facultyTeaching,
  programs,
  programSubjects,
  students,
  subjects,
  topics,
  units,
  users,
} from "@/lib/db/schema";

const SUBJECT_COLOR_TOKENS = [
  "subject-1",
  "subject-2",
  "subject-3",
  "subject-4",
  "subject-5",
  "subject-6",
] as const;

const UNAUTHORIZED_ERROR = {
  code: "UNAUTHORIZED",
  message: "Please sign in again.",
} as const;

const kindSchema = z.enum(["students", "teachers", "syllabus"]);

const previewSchema = z.object({
  kind: kindSchema,
  csvText: z.string(),
});

const commitSchema = z.object({
  kind: kindSchema,
  csvText: z.string(),
  skipProblems: z.boolean().default(false),
});

function divisionLookupKey(programCode: string, divisionName: string, admissionYear: number): string {
  return `${programCode.toUpperCase()}::${divisionName.trim().toLowerCase()}::${admissionYear}`;
}

type EvaluatedStudentRow = {
  rowNumber: number;
  outcome: "new" | "changed" | "same";
  data: ValidatedCsvStudentRow;
  divisionId: string;
  existingId: string | null;
};

async function evaluateStudentsCsv(rows: ParsedCsvRow[]): Promise<{
  preview: CsvImportPreview;
  applicable: EvaluatedStudentRow[];
}> {
  const [divisionRows, existingStudentRows, existingUserRows] = await Promise.all([
    db
      .select({
        id: divisions.id,
        name: divisions.name,
        admissionYear: divisions.admissionYear,
        programCode: programs.code,
      })
      .from(divisions)
      .innerJoin(programs, eq(divisions.programId, programs.id)),
    db
      .select({
        id: students.id,
        userId: students.userId,
        enrollmentNo: students.enrollmentNo,
        email: students.email,
        fullName: students.fullName,
        divisionId: students.divisionId,
        phone: students.phone,
      })
      .from(students),
    db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
      })
      .from(users),
  ]);

  const divisionByKey = new Map<string, string>();
  for (const d of divisionRows) {
    divisionByKey.set(divisionLookupKey(d.programCode, d.name, d.admissionYear), d.id);
  }

  const studentByEnrollment = new Map<string, (typeof existingStudentRows)[number]>();
  const studentByEmail = new Map<string, (typeof existingStudentRows)[number]>();
  for (const s of existingStudentRows) {
    studentByEnrollment.set(s.enrollmentNo.toUpperCase(), s);
    studentByEmail.set(s.email.toLowerCase(), s);
  }

  const userByEmail = new Map<string, (typeof existingUserRows)[number]>();
  for (const u of existingUserRows) {
    userByEmail.set(u.email.toLowerCase(), u);
  }

  const seenEnrollments = new Set<string>();
  const seenEmails = new Set<string>();
  const problems: CsvProblem[] = [];
  const applicable: EvaluatedStudentRow[] = [];
  let newCount = 0;
  let changedCount = 0;
  let sameCount = 0;

  for (const row of rows) {
    const parsed = csvStudentRowSchema.safeParse({
      enrollmentNo: row.values.enrollment_no ?? "",
      fullName: row.values.full_name ?? "",
      email: row.values.email ?? "",
      programCode: row.values.program ?? "",
      divisionName: row.values.division ?? "",
      admissionYear: row.values.admission_year ?? "",
      phone: row.values.phone ?? "",
    });

    if (!parsed.success) {
      problems.push({
        rowNumber: row.rowNumber,
        message: parsed.error.issues[0]?.message ?? "Invalid row.",
      });
      continue;
    }

    const data = parsed.data;
    if (seenEnrollments.has(data.enrollmentNo)) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Duplicate enrolment no. in this CSV file.",
      });
      continue;
    }
    if (seenEmails.has(data.email)) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Duplicate email in this CSV file.",
      });
      continue;
    }

    const divisionId = divisionByKey.get(
      divisionLookupKey(data.programCode, data.divisionName, data.admissionYear),
    );
    if (!divisionId) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Class ${data.divisionName} (${data.admissionYear}) in ${data.programCode} was not found.`,
      });
      continue;
    }

    const existingUser = userByEmail.get(data.email);
    if (existingUser && existingUser.role !== "student") {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Email belongs to a ${existingUser.role} account.`,
      });
      continue;
    }

    const existingByEnrollment = studentByEnrollment.get(data.enrollmentNo);
    const existingByEmail = studentByEmail.get(data.email);

    if (
      existingByEmail &&
      (!existingByEnrollment || existingByEmail.id !== existingByEnrollment.id)
    ) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Email already belongs to another student.",
      });
      continue;
    }

    if (
      existingByEnrollment &&
      existingByEnrollment.userId !== null &&
      data.email !== existingByEnrollment.email
    ) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Email can't be changed after the student has signed in.",
      });
      continue;
    }

    seenEnrollments.add(data.enrollmentNo);
    seenEmails.add(data.email);

    if (!existingByEnrollment) {
      newCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "new",
        data,
        divisionId,
        existingId: null,
      });
      continue;
    }

    const isSame =
      existingByEnrollment.fullName === data.fullName &&
      existingByEnrollment.email === data.email &&
      existingByEnrollment.divisionId === divisionId &&
      (existingByEnrollment.phone ?? null) === data.phone;

    if (isSame) {
      sameCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "same",
        data,
        divisionId,
        existingId: existingByEnrollment.id,
      });
    } else {
      changedCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "changed",
        data,
        divisionId,
        existingId: existingByEnrollment.id,
      });
    }
  }

  return {
    preview: {
      totalRows: rows.length,
      counts: {
        new: newCount,
        changed: changedCount,
        same: sameCount,
        problem: problems.length,
      },
      problems,
    },
    applicable,
  };
}

type EvaluatedTeacherRow = {
  rowNumber: number;
  outcome: "new" | "changed" | "same";
  data: ValidatedCsvTeacherRow;
  subjectId: string;
  divisionId: string;
  existingUserId: string | null;
  hasTeachingRow: boolean;
  nameChanged: boolean;
};

async function evaluateTeachersCsv(rows: ParsedCsvRow[]): Promise<{
  preview: CsvImportPreview;
  applicable: EvaluatedTeacherRow[];
}> {
  const [divisionRows, subjectRows, planRows, userRows, studentRows, teachingRows] =
    await Promise.all([
      db
        .select({
          id: divisions.id,
          name: divisions.name,
          admissionYear: divisions.admissionYear,
          currentSemester: divisions.currentSemester,
          programId: programs.id,
          programCode: programs.code,
        })
        .from(divisions)
        .innerJoin(programs, eq(divisions.programId, programs.id)),
      db.select({ id: subjects.id, code: subjects.code }).from(subjects),
      db
        .select({
          programId: programSubjects.programId,
          subjectId: programSubjects.subjectId,
          semester: programSubjects.semester,
        })
        .from(programSubjects),
      db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
        })
        .from(users),
      db.select({ email: students.email }).from(students),
      db
        .select({
          userId: facultyTeaching.userId,
          subjectId: facultyTeaching.subjectId,
          divisionId: facultyTeaching.divisionId,
        })
        .from(facultyTeaching),
    ]);

  const divisionByKey = new Map<string, (typeof divisionRows)[number]>();
  for (const d of divisionRows) {
    divisionByKey.set(divisionLookupKey(d.programCode, d.name, d.admissionYear), d);
  }

  const subjectByCode = new Map<string, string>();
  for (const s of subjectRows) {
    subjectByCode.set(s.code.toUpperCase(), s.id);
  }

  const planKeys = new Set<string>();
  for (const p of planRows) {
    planKeys.add(`${p.programId}::${p.subjectId}::${p.semester}`);
  }

  const userByEmail = new Map<string, (typeof userRows)[number]>();
  for (const u of userRows) {
    userByEmail.set(u.email.toLowerCase(), u);
  }

  const studentEmailSet = new Set(studentRows.map((s) => s.email.toLowerCase()));
  const teachingSet = new Set(
    teachingRows.map((t) => `${t.userId}::${t.subjectId}::${t.divisionId}`),
  );

  const seenAssignmentKeys = new Set<string>();
  const csvNameByEmail = new Map<string, string>();
  const problems: CsvProblem[] = [];
  const applicable: EvaluatedTeacherRow[] = [];
  let newCount = 0;
  let changedCount = 0;
  let sameCount = 0;

  for (const row of rows) {
    const parsed = csvTeacherRowSchema.safeParse({
      name: row.values.name ?? "",
      email: row.values.email ?? "",
      subjectCode: row.values.subject_code ?? "",
      programCode: row.values.program ?? "",
      divisionName: row.values.division ?? "",
      admissionYear: row.values.admission_year ?? "",
    });

    if (!parsed.success) {
      problems.push({
        rowNumber: row.rowNumber,
        message: parsed.error.issues[0]?.message ?? "Invalid row.",
      });
      continue;
    }

    const data = parsed.data;
    const prevCsvName = csvNameByEmail.get(data.email);
    if (prevCsvName !== undefined && prevCsvName !== data.name) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Conflicting teacher name for this email in the CSV file.",
      });
      continue;
    }

    if (studentEmailSet.has(data.email)) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Email belongs to a student on the student list.",
      });
      continue;
    }

    const existingUser = userByEmail.get(data.email);
    if (existingUser && existingUser.role !== "faculty") {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Email belongs to a ${existingUser.role} account.`,
      });
      continue;
    }

    const division = divisionByKey.get(
      divisionLookupKey(data.programCode, data.divisionName, data.admissionYear),
    );
    if (!division) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Class ${data.divisionName} (${data.admissionYear}) in ${data.programCode} was not found.`,
      });
      continue;
    }

    const subjectId = subjectByCode.get(data.subjectCode);
    if (!subjectId) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Subject code ${data.subjectCode} was not found.`,
      });
      continue;
    }

    if (!planKeys.has(`${division.programId}::${subjectId}::${division.currentSemester}`)) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `${data.subjectCode} is not in ${division.name}'s current semester (Sem ${division.currentSemester}).`,
      });
      continue;
    }

    const rowKey = `${data.email}::${subjectId}::${division.id}`;
    if (seenAssignmentKeys.has(rowKey)) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Duplicate teacher and class row in this CSV file.",
      });
      continue;
    }

    csvNameByEmail.set(data.email, data.name);
    seenAssignmentKeys.add(rowKey);

    if (!existingUser) {
      newCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "new",
        data,
        subjectId,
        divisionId: division.id,
        existingUserId: null,
        hasTeachingRow: false,
        nameChanged: false,
      });
      continue;
    }

    const hasTeachingRow = teachingSet.has(`${existingUser.id}::${subjectId}::${division.id}`);
    const nameChanged = existingUser.name !== data.name;

    if (!hasTeachingRow) {
      newCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "new",
        data,
        subjectId,
        divisionId: division.id,
        existingUserId: existingUser.id,
        hasTeachingRow: false,
        nameChanged,
      });
    } else if (nameChanged) {
      changedCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "changed",
        data,
        subjectId,
        divisionId: division.id,
        existingUserId: existingUser.id,
        hasTeachingRow: true,
        nameChanged: true,
      });
    } else {
      sameCount += 1;
      applicable.push({
        rowNumber: row.rowNumber,
        outcome: "same",
        data,
        subjectId,
        divisionId: division.id,
        existingUserId: existingUser.id,
        hasTeachingRow: true,
        nameChanged: false,
      });
    }
  }

  return {
    preview: {
      totalRows: rows.length,
      counts: {
        new: newCount,
        changed: changedCount,
        same: sameCount,
        problem: problems.length,
      },
      problems,
    },
    applicable,
  };
}

type EvaluatedSyllabusRow = {
  rowNumber: number;
  outcome: "new" | "changed" | "same";
  data: ValidatedCsvSyllabusRow;
  programId: string;
  departmentId: string;
};

/** Limits unit and topic reads to the subjects named in the file. */
function subjectsInFile(rows: ParsedCsvRow[]) {
  const codes = [...new Set(rows.map((row) => (row.values.subject_code ?? "").trim().toUpperCase()))];
  return inArray(sql`upper(${subjects.code})`, codes);
}

async function evaluateSyllabusCsv(rows: ParsedCsvRow[]): Promise<{
  preview: CsvImportPreview;
  applicable: EvaluatedSyllabusRow[];
}> {
  const [programRows, subjectRows, planRows, unitRows, topicRows] = await Promise.all([
    db
      .select({
        id: programs.id,
        code: programs.code,
        departmentId: programs.departmentId,
      })
      .from(programs),
    db
      .select({
        id: subjects.id,
        departmentId: subjects.departmentId,
        code: subjects.code,
        name: subjects.name,
        shortName: subjects.shortName,
      })
      .from(subjects),
    db
      .select({
        id: programSubjects.id,
        programId: programSubjects.programId,
        subjectId: programSubjects.subjectId,
        semester: programSubjects.semester,
        order: programSubjects.order,
        kind: programSubjects.kind,
        electiveGroup: programSubjects.electiveGroup,
      })
      .from(programSubjects),
    db
      .select({
        id: units.id,
        subjectId: units.subjectId,
        order: units.order,
        title: units.title,
      })
      .from(units)
      .innerJoin(subjects, eq(units.subjectId, subjects.id))
      .where(subjectsInFile(rows)),
    db
      .select({
        id: topics.id,
        unitId: topics.unitId,
        order: topics.order,
        title: topics.title,
      })
      .from(topics)
      .innerJoin(units, eq(topics.unitId, units.id))
      .innerJoin(subjects, eq(units.subjectId, subjects.id))
      .where(subjectsInFile(rows)),
  ]);

  const programByCode = new Map<string, (typeof programRows)[number]>();
  for (const p of programRows) {
    programByCode.set(p.code.toUpperCase(), p);
  }

  const subjectByKey = new Map<string, (typeof subjectRows)[number]>();
  for (const s of subjectRows) {
    subjectByKey.set(`${s.departmentId}::${s.code.toUpperCase()}`, s);
  }

  const planByKey = new Map<string, (typeof planRows)[number]>();
  for (const ps of planRows) {
    planByKey.set(`${ps.programId}::${ps.subjectId}`, ps);
  }

  const unitByKey = new Map<string, (typeof unitRows)[number]>();
  for (const u of unitRows) {
    unitByKey.set(`${u.subjectId}::${u.order}`, u);
  }

  const topicsByUnit = new Map<string, (typeof topicRows)[number][]>();
  for (const t of topicRows) {
    const list = topicsByUnit.get(t.unitId);
    if (list) list.push(t);
    else topicsByUnit.set(t.unitId, [t]);
  }

  const csvSubjectMeta = new Map<string, { name: string; shortName: string }>();
  const csvPlanMeta = new Map<
    string,
    { semester: number; kind: string; electiveGroup: string | null }
  >();
  const csvUnitTitle = new Map<string, string>();
  const seenTopics = new Set<string>();

  const problems: CsvProblem[] = [];
  const applicable: EvaluatedSyllabusRow[] = [];
  let newCount = 0;
  let changedCount = 0;
  let sameCount = 0;

  for (const row of rows) {
    const parsed = csvSyllabusRowSchema.safeParse({
      programCode: row.values.program ?? "",
      semester: row.values.semester ?? "",
      kind: row.values.kind ?? "",
      electiveGroup: row.values.elective_group ?? "",
      subjectCode: row.values.subject_code ?? "",
      subjectName: row.values.subject_name ?? "",
      shortName: row.values.short_name ?? "",
      unitNo: row.values.unit_no ?? "",
      unitTitle: row.values.unit_title ?? "",
      topic: row.values.topic ?? "",
    });

    if (!parsed.success) {
      problems.push({
        rowNumber: row.rowNumber,
        message: parsed.error.issues[0]?.message ?? "Invalid row.",
      });
      continue;
    }

    const data = parsed.data;
    const program = programByCode.get(data.programCode);
    if (!program) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Program ${data.programCode} was not found.`,
      });
      continue;
    }

    const subjectKey = `${program.departmentId}::${data.subjectCode}`;
    const prevSubjectMeta = csvSubjectMeta.get(subjectKey);
    if (
      prevSubjectMeta &&
      (prevSubjectMeta.name !== data.subjectName || prevSubjectMeta.shortName !== data.shortName)
    ) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Conflicting subject_name or short_name for ${data.subjectCode} in file.`,
      });
      continue;
    }

    const planKey = `${program.id}::${data.subjectCode}`;
    const prevPlanMeta = csvPlanMeta.get(planKey);
    if (
      prevPlanMeta &&
      (prevPlanMeta.semester !== data.semester ||
        prevPlanMeta.kind !== data.kind ||
        prevPlanMeta.electiveGroup !== data.electiveGroup)
    ) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Conflicting semester or kind for ${data.programCode} ${data.subjectCode} in file.`,
      });
      continue;
    }

    const unitMetaKey = `${subjectKey}::${data.unitNo}`;
    const prevUnitTitle = csvUnitTitle.get(unitMetaKey);
    if (prevUnitTitle !== undefined && prevUnitTitle !== data.unitTitle) {
      problems.push({
        rowNumber: row.rowNumber,
        message: `Conflicting unit_title for ${data.subjectCode} unit ${data.unitNo} in file.`,
      });
      continue;
    }

    const topicKey = `${program.id}::${data.subjectCode}::${data.unitNo}::${data.topic.toLowerCase()}`;
    if (seenTopics.has(topicKey)) {
      problems.push({
        rowNumber: row.rowNumber,
        message: "Duplicate topic row in this CSV file.",
      });
      continue;
    }

    csvSubjectMeta.set(subjectKey, { name: data.subjectName, shortName: data.shortName });
    csvPlanMeta.set(planKey, {
      semester: data.semester,
      kind: data.kind,
      electiveGroup: data.electiveGroup,
    });
    csvUnitTitle.set(unitMetaKey, data.unitTitle);
    seenTopics.add(topicKey);

    const existingSubject = subjectByKey.get(subjectKey);
    const existingPlan = existingSubject ? planByKey.get(`${program.id}::${existingSubject.id}`) : undefined;
    const existingUnit = existingSubject ? unitByKey.get(`${existingSubject.id}::${data.unitNo}`) : undefined;
    const existingTopic = existingUnit
      ? (topicsByUnit.get(existingUnit.id) ?? []).find(
          (t) => t.title.trim().toLowerCase() === data.topic.toLowerCase(),
        )
      : undefined;

    const hasNew = !existingSubject || !existingPlan || !existingUnit || !existingTopic;
    const hasChanged =
      (existingSubject &&
        (existingSubject.name !== data.subjectName ||
          existingSubject.shortName !== data.shortName)) ||
      (existingPlan &&
        (existingPlan.semester !== data.semester ||
          existingPlan.kind !== data.kind ||
          (existingPlan.electiveGroup ?? null) !== data.electiveGroup)) ||
      (existingUnit && existingUnit.title !== data.unitTitle) ||
      (existingTopic && existingTopic.title !== data.topic);

    const outcome: "new" | "changed" | "same" = hasNew
      ? "new"
      : hasChanged
        ? "changed"
        : "same";

    if (outcome === "new") newCount += 1;
    else if (outcome === "changed") changedCount += 1;
    else sameCount += 1;

    applicable.push({
      rowNumber: row.rowNumber,
      outcome,
      data,
      programId: program.id,
      departmentId: program.departmentId,
    });
  }

  return {
    preview: {
      totalRows: rows.length,
      counts: {
        new: newCount,
        changed: changedCount,
        same: sameCount,
        problem: problems.length,
      },
      problems,
    },
    applicable,
  };
}

export async function previewCsvImport(input: {
  kind: CsvImportKind;
  csvText: string;
}): Promise<ActionResult<CsvImportPreview>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsedInput = previewSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Choose a valid CSV file." },
    };
  }

  const { kind, csvText } = parsedInput.data;
  const parsedCsv = parseCsv(csvText, CSV_TEMPLATES[kind], CSV_TEMPLATES[kind]);
  if (!parsedCsv.ok) {
    return {
      ok: false,
      error: { code: "INVALID_CSV", message: parsedCsv.message },
    };
  }

  try {
    if (kind === "students") {
      const { preview } = await evaluateStudentsCsv(parsedCsv.rows);
      return { ok: true, data: preview };
    }
    if (kind === "teachers") {
      const { preview } = await evaluateTeachersCsv(parsedCsv.rows);
      return { ok: true, data: preview };
    }
    const { preview } = await evaluateSyllabusCsv(parsedCsv.rows);
    return { ok: true, data: preview };
  } catch (error) {
    console.error(
      "adminCsvImport.preview failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "PREVIEW_FAILED",
        message: "Couldn't check this CSV right now. Please try again.",
      },
    };
  }
}

export async function commitCsvImport(input: {
  kind: CsvImportKind;
  csvText: string;
  skipProblems?: boolean;
}): Promise<ActionResult<CsvImportResult>> {
  const admin = await getSessionAdmin();
  if (!admin) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  const parsedInput = commitSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Choose a valid CSV file." },
    };
  }

  const { kind, csvText, skipProblems } = parsedInput.data;
  const parsedCsv = parseCsv(csvText, CSV_TEMPLATES[kind], CSV_TEMPLATES[kind]);
  if (!parsedCsv.ok) {
    return {
      ok: false,
      error: { code: "INVALID_CSV", message: parsedCsv.message },
    };
  }

  const now = new Date();

  try {
    if (kind === "students") {
      const { preview, applicable } = await evaluateStudentsCsv(parsedCsv.rows);
      if (preview.counts.problem > 0 && !skipProblems) {
        return {
          ok: false,
          error: {
            code: "HAS_PROBLEMS",
            message: "Fix the problem rows or tick skip before importing.",
          },
        };
      }

      const toInsert = applicable.filter((r) => r.outcome === "new");
      const toUpdate = applicable.filter((r) => r.outcome === "changed" && r.existingId);
      const statements = [
        ...(toInsert.length > 0
          ? [
              db.insert(students).values(
                toInsert.map((r) => ({
                  fullName: r.data.fullName,
                  email: r.data.email,
                  enrollmentNo: r.data.enrollmentNo,
                  divisionId: r.divisionId,
                  phone: r.data.phone,
                  status: "active" as const,
                  createdAt: now,
                  updatedAt: now,
                })),
              ),
            ]
          : []),
        ...toUpdate.map((r) =>
          db
            .update(students)
            .set({
              fullName: r.data.fullName,
              email: r.data.email,
              divisionId: r.divisionId,
              phone: r.data.phone,
              updatedAt: now,
            })
            .where(eq(students.id, r.existingId!)),
        ),
      ];

      if (statements.length > 0) {
        const [first, ...rest] = statements;
        if (first) await db.batch([first, ...rest]);
        revalidatePath("/admin", "layout");
      }

      return {
        ok: true,
        data: {
          imported: toInsert.length + toUpdate.length,
          created: toInsert.length,
          updated: toUpdate.length,
          unchanged: preview.counts.same,
          skippedProblems: preview.counts.problem,
        },
      };
    }

    if (kind === "teachers") {
      const { preview, applicable } = await evaluateTeachersCsv(parsedCsv.rows);
      if (preview.counts.problem > 0 && !skipProblems) {
        return {
          ok: false,
          error: {
            code: "HAS_PROBLEMS",
            message: "Fix the problem rows or tick skip before importing.",
          },
        };
      }

      const newUserIdByEmail = new Map<string, string>();
      const newUsers: { id: string; email: string; name: string; role: "faculty" }[] = [];
      const userNameUpdates = new Map<string, string>();
      const newTeachings: { userId: string; subjectId: string; divisionId: string }[] = [];

      for (const row of applicable) {
        if (row.outcome === "same") continue;

        let userId = row.existingUserId;
        if (!userId) {
          userId = newUserIdByEmail.get(row.data.email) ?? null;
          if (!userId) {
            userId = randomUUID();
            newUserIdByEmail.set(row.data.email, userId);
            newUsers.push({
              id: userId,
              email: row.data.email,
              name: row.data.name,
              role: "faculty",
            });
          }
        } else if (row.nameChanged) {
          userNameUpdates.set(userId, row.data.name);
        }

        if (!row.hasTeachingRow) {
          newTeachings.push({
            userId,
            subjectId: row.subjectId,
            divisionId: row.divisionId,
          });
        }
      }

      const statements = [
        ...(newUsers.length > 0
          ? [
              db.insert(users).values(
                newUsers.map((u) => ({
                  ...u,
                  createdAt: now,
                  updatedAt: now,
                })),
              ),
            ]
          : []),
        ...Array.from(userNameUpdates.entries()).map(([userId, name]) =>
          db.update(users).set({ name, updatedAt: now }).where(eq(users.id, userId)),
        ),
        ...(newTeachings.length > 0
          ? [
              db
                .insert(facultyTeaching)
                .values(
                  newTeachings.map((t) => ({
                    ...t,
                    createdAt: now,
                    updatedAt: now,
                  })),
                )
                .onConflictDoNothing(),
            ]
          : []),
      ];

      if (statements.length > 0) {
        const [first, ...rest] = statements;
        if (first) await db.batch([first, ...rest]);
        revalidatePath("/admin", "layout");
        revalidatePath("/faculty", "layout");
      }

      const createdCount = applicable.filter((r) => r.outcome === "new").length;
      const updatedCount = applicable.filter((r) => r.outcome === "changed").length;

      return {
        ok: true,
        data: {
          imported: createdCount + updatedCount,
          created: createdCount,
          updated: updatedCount,
          unchanged: preview.counts.same,
          skippedProblems: preview.counts.problem,
        },
      };
    }

    // Syllabus CSV commit
    const { preview, applicable } = await evaluateSyllabusCsv(parsedCsv.rows);
    if (preview.counts.problem > 0 && !skipProblems) {
      return {
        ok: false,
        error: {
          code: "HAS_PROBLEMS",
          message: "Fix the problem rows or tick skip before importing.",
        },
      };
    }

    const [existingSubjects, existingPlans, existingUnits, existingTopics] = await Promise.all([
      db
        .select({
          id: subjects.id,
          departmentId: subjects.departmentId,
          code: subjects.code,
          name: subjects.name,
          shortName: subjects.shortName,
        })
        .from(subjects),
      db
        .select({
          id: programSubjects.id,
          programId: programSubjects.programId,
          subjectId: programSubjects.subjectId,
          semester: programSubjects.semester,
          order: programSubjects.order,
          kind: programSubjects.kind,
          electiveGroup: programSubjects.electiveGroup,
        })
        .from(programSubjects),
      db
        .select({
          id: units.id,
          subjectId: units.subjectId,
          order: units.order,
          title: units.title,
        })
        .from(units)
        .innerJoin(subjects, eq(units.subjectId, subjects.id))
        .where(subjectsInFile(parsedCsv.rows)),
      db
        .select({
          id: topics.id,
          unitId: topics.unitId,
          order: topics.order,
          title: topics.title,
        })
        .from(topics)
        .innerJoin(units, eq(topics.unitId, units.id))
        .innerJoin(subjects, eq(units.subjectId, subjects.id))
        .where(subjectsInFile(parsedCsv.rows)),
    ]);

    const subjectMap = new Map<
      string,
      { id: string; name: string; shortName: string }
    >();
    for (const s of existingSubjects) {
      subjectMap.set(`${s.departmentId}::${s.code.toUpperCase()}`, {
        id: s.id,
        name: s.name,
        shortName: s.shortName,
      });
    }

    const planMap = new Map<
      string,
      { id: string; semester: number; order: number; kind: string; electiveGroup: string | null }
    >();
    const maxOrderBySem = new Map<string, number>();
    for (const p of existingPlans) {
      planMap.set(`${p.programId}::${p.subjectId}`, p);
      const semKey = `${p.programId}::${p.semester}`;
      maxOrderBySem.set(semKey, Math.max(maxOrderBySem.get(semKey) ?? 0, p.order));
    }

    const unitMap = new Map<string, { id: string; title: string }>();
    for (const u of existingUnits) {
      unitMap.set(`${u.subjectId}::${u.order}`, { id: u.id, title: u.title });
    }

    const topicMapByUnit = new Map<
      string,
      { maxOrder: number; items: Map<string, { id: string; title: string }> }
    >();
    for (const t of existingTopics) {
      let bucket = topicMapByUnit.get(t.unitId);
      if (!bucket) {
        bucket = { maxOrder: 0, items: new Map() };
        topicMapByUnit.set(t.unitId, bucket);
      }
      bucket.maxOrder = Math.max(bucket.maxOrder, t.order);
      bucket.items.set(t.title.trim().toLowerCase(), { id: t.id, title: t.title });
    }

    const newSubjects: {
      id: string;
      departmentId: string;
      code: string;
      name: string;
      shortName: string;
      colorToken: string;
    }[] = [];
    const subjectUpdates = new Map<string, { name: string; shortName: string }>();

    const newPlans: {
      id: string;
      programId: string;
      subjectId: string;
      semester: number;
      order: number;
      kind: "core" | "departmental_elective" | "open_elective";
      electiveGroup: string | null;
    }[] = [];
    const planUpdates = new Map<
      string,
      {
        semester: number;
        order: number;
        kind: "core" | "departmental_elective" | "open_elective";
        electiveGroup: string | null;
      }
    >();

    const newUnits: { id: string; subjectId: string; order: number; title: string }[] = [];
    const unitUpdates = new Map<string, string>();

    const newTopics: { id: string; unitId: string; order: number; title: string }[] = [];
    const topicUpdates = new Map<string, string>();

    for (const row of applicable) {
      if (row.outcome === "same") continue;

      const subjKey = `${row.departmentId}::${row.data.subjectCode}`;
      let subj = subjectMap.get(subjKey);
      if (!subj) {
        const subjectId = randomUUID();
        const colorToken =
          SUBJECT_COLOR_TOKENS[(existingSubjects.length + newSubjects.length) % SUBJECT_COLOR_TOKENS.length]!;
        newSubjects.push({
          id: subjectId,
          departmentId: row.departmentId,
          code: row.data.subjectCode,
          name: row.data.subjectName,
          shortName: row.data.shortName,
          colorToken,
        });
        subj = {
          id: subjectId,
          name: row.data.subjectName,
          shortName: row.data.shortName,
        };
        subjectMap.set(subjKey, subj);
      } else if (subj.name !== row.data.subjectName || subj.shortName !== row.data.shortName) {
        subj.name = row.data.subjectName;
        subj.shortName = row.data.shortName;
        subjectUpdates.set(subj.id, {
          name: row.data.subjectName,
          shortName: row.data.shortName,
        });
      }

      const planKey = `${row.programId}::${subj.id}`;
      const existingPlan = planMap.get(planKey);
      if (!existingPlan) {
        const semKey = `${row.programId}::${row.data.semester}`;
        const nextOrder = (maxOrderBySem.get(semKey) ?? 0) + 1;
        maxOrderBySem.set(semKey, nextOrder);
        const planId = randomUUID();
        newPlans.push({
          id: planId,
          programId: row.programId,
          subjectId: subj.id,
          semester: row.data.semester,
          order: nextOrder,
          kind: row.data.kind,
          electiveGroup: row.data.electiveGroup,
        });
        planMap.set(planKey, {
          id: planId,
          semester: row.data.semester,
          order: nextOrder,
          kind: row.data.kind,
          electiveGroup: row.data.electiveGroup,
        });
      } else if (
        existingPlan.semester !== row.data.semester ||
        existingPlan.kind !== row.data.kind ||
        (existingPlan.electiveGroup ?? null) !== row.data.electiveGroup
      ) {
        let nextOrder = existingPlan.order;
        if (existingPlan.semester !== row.data.semester) {
          const semKey = `${row.programId}::${row.data.semester}`;
          nextOrder = (maxOrderBySem.get(semKey) ?? 0) + 1;
          maxOrderBySem.set(semKey, nextOrder);
        }
        existingPlan.semester = row.data.semester;
        existingPlan.order = nextOrder;
        existingPlan.kind = row.data.kind;
        existingPlan.electiveGroup = row.data.electiveGroup;
        planUpdates.set(existingPlan.id, {
          semester: row.data.semester,
          order: nextOrder,
          kind: row.data.kind,
          electiveGroup: row.data.electiveGroup,
        });
      }

      const unitKey = `${subj.id}::${row.data.unitNo}`;
      let unit = unitMap.get(unitKey);
      if (!unit) {
        const unitId = randomUUID();
        newUnits.push({
          id: unitId,
          subjectId: subj.id,
          order: row.data.unitNo,
          title: row.data.unitTitle,
        });
        unit = { id: unitId, title: row.data.unitTitle };
        unitMap.set(unitKey, unit);
      } else if (unit.title !== row.data.unitTitle) {
        unit.title = row.data.unitTitle;
        unitUpdates.set(unit.id, row.data.unitTitle);
      }

      let topicBucket = topicMapByUnit.get(unit.id);
      if (!topicBucket) {
        topicBucket = { maxOrder: 0, items: new Map() };
        topicMapByUnit.set(unit.id, topicBucket);
      }
      const topicNorm = row.data.topic.toLowerCase();
      const existingTopic = topicBucket.items.get(topicNorm);
      if (!existingTopic) {
        const topicId = randomUUID();
        topicBucket.maxOrder += 1;
        newTopics.push({
          id: topicId,
          unitId: unit.id,
          order: topicBucket.maxOrder,
          title: row.data.topic,
        });
        topicBucket.items.set(topicNorm, { id: topicId, title: row.data.topic });
      } else if (existingTopic.title !== row.data.topic) {
        existingTopic.title = row.data.topic;
        topicUpdates.set(existingTopic.id, row.data.topic);
      }
    }

    const statements = [
      ...(newSubjects.length > 0
        ? [
            db.insert(subjects).values(
              newSubjects.map((s) => ({ ...s, createdAt: now, updatedAt: now })),
            ),
          ]
        : []),
      ...Array.from(subjectUpdates.entries()).map(([id, data]) =>
        db
          .update(subjects)
          .set({ name: data.name, shortName: data.shortName, updatedAt: now })
          .where(eq(subjects.id, id)),
      ),
      ...(newPlans.length > 0
        ? [
            db.insert(programSubjects).values(
              newPlans.map((p) => ({ ...p, createdAt: now, updatedAt: now })),
            ),
          ]
        : []),
      ...Array.from(planUpdates.entries()).map(([id, data]) =>
        db
          .update(programSubjects)
          .set({ ...data, updatedAt: now })
          .where(eq(programSubjects.id, id)),
      ),
      ...(newUnits.length > 0
        ? [
            db.insert(units).values(
              newUnits.map((u) => ({ ...u, createdAt: now, updatedAt: now })),
            ),
          ]
        : []),
      ...Array.from(unitUpdates.entries()).map(([id, title]) =>
        db.update(units).set({ title, updatedAt: now }).where(eq(units.id, id)),
      ),
      ...(newTopics.length > 0
        ? [
            db.insert(topics).values(
              newTopics.map((t) => ({ ...t, createdAt: now, updatedAt: now })),
            ),
          ]
        : []),
      ...Array.from(topicUpdates.entries()).map(([id, title]) =>
        db.update(topics).set({ title, updatedAt: now }).where(eq(topics.id, id)),
      ),
    ];

    if (statements.length > 0) {
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      revalidatePath("/admin", "layout");
      revalidatePath("/subjects", "layout");
      revalidatePath("/faculty", "layout");
    }

    const createdCount = applicable.filter((r) => r.outcome === "new").length;
    const updatedCount = applicable.filter((r) => r.outcome === "changed").length;

    return {
      ok: true,
      data: {
        imported: createdCount + updatedCount,
        created: createdCount,
        updated: updatedCount,
        unchanged: preview.counts.same,
        skippedProblems: preview.counts.problem,
      },
    };
  } catch (error) {
    console.error(
      "adminCsvImport.commit failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: {
        code: "IMPORT_FAILED",
        message: "Couldn't complete the CSV import right now. Please try again.",
      },
    };
  }
}
