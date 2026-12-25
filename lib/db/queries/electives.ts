import "server-only";
import { and, asc, eq, gte, isNotNull, lte, ne } from "drizzle-orm";
import type { ElectiveGroup, ElectiveKind, OnboardingData } from "@/components/onboarding/types";
import { db } from "@/lib/db";
import { divisions, programSubjects, programs, studentElectives, students, subjects } from "@/lib/db/schema";

function mapElectiveKind(kind: "departmental_elective" | "open_elective"): ElectiveKind {
  return kind === "departmental_elective" ? "dept_elective" : "open_elective";
}

/**
 * Loads all elective groups for the student's program across open semesters
 * (3 .. currentSemester), with options ordered by syllabus order and any
 * existing pick in `student_electives` pre-selected.
 */
export async function getElectiveGroupsForStudent(
  studentId: string,
  programId: string,
  currentSemester: number,
): Promise<ElectiveGroup[]> {
  const [optionRows, pickRows] = await Promise.all([
    db
      .select({
        electiveGroup: programSubjects.electiveGroup,
        semester: programSubjects.semester,
        kind: programSubjects.kind,
        subjectId: subjects.id,
        code: subjects.code,
        name: subjects.name,
        shortName: subjects.shortName,
      })
      .from(programSubjects)
      .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
      .where(
        and(
          eq(programSubjects.programId, programId),
          gte(programSubjects.semester, 3),
          lte(programSubjects.semester, currentSemester),
          ne(programSubjects.kind, "core"),
          isNotNull(programSubjects.electiveGroup),
        ),
      )
      .orderBy(asc(programSubjects.semester), asc(programSubjects.order), asc(subjects.code)),
    db
      .select({
        electiveGroup: studentElectives.electiveGroup,
        subjectId: studentElectives.subjectId,
      })
      .from(studentElectives)
      .where(and(eq(studentElectives.studentId, studentId), eq(studentElectives.programId, programId))),
  ]);

  const pickByGroup = new Map<string, string>();
  for (const pick of pickRows) {
    pickByGroup.set(pick.electiveGroup, pick.subjectId);
  }

  const groupsByCode = new Map<string, ElectiveGroup>();

  for (const row of optionRows) {
    if (!row.electiveGroup || row.kind === "core") {
      continue;
    }

    let group = groupsByCode.get(row.electiveGroup);
    if (!group) {
      group = {
        electiveGroup: row.electiveGroup,
        semester: row.semester,
        kind: mapElectiveKind(row.kind),
        selectedSubjectId: null,
        options: [],
      };
      groupsByCode.set(row.electiveGroup, group);
    }

    group.options.push({
      subjectId: row.subjectId,
      code: row.code,
      name: row.name,
      shortName: row.shortName,
    });
  }

  for (const group of groupsByCode.values()) {
    const picked = pickByGroup.get(group.electiveGroup);
    if (picked && group.options.some((opt) => opt.subjectId === picked)) {
      group.selectedSubjectId = picked;
    }
  }

  return Array.from(groupsByCode.values());
}

/**
 * Loads the student's read-only identity details and open-semester elective
 * groups for the `/onboarding` flow.
 */
export async function getOnboardingData(studentId: string): Promise<OnboardingData | null> {
  const [row] = await db
    .select({
      studentId: students.id,
      fullName: students.fullName,
      enrollmentNo: students.enrollmentNo,
      programId: programs.id,
      programCode: programs.code,
      divisionCode: divisions.name,
      semester: divisions.currentSemester,
    })
    .from(students)
    .innerJoin(divisions, eq(students.divisionId, divisions.id))
    .innerJoin(programs, eq(divisions.programId, programs.id))
    .where(and(eq(students.id, studentId), eq(students.status, "active")))
    .limit(1);

  if (!row) {
    return null;
  }

  const electiveGroups = await getElectiveGroupsForStudent(
    row.studentId,
    row.programId,
    row.semester,
  );

  return {
    student: {
      studentId: row.studentId,
      fullName: row.fullName,
      enrollmentNo: row.enrollmentNo,
      programCode: row.programCode,
      divisionCode: row.divisionCode,
      semester: row.semester,
    },
    electiveGroups,
  };
}
