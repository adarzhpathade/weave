import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  divisions,
  facultyTeaching,
  programs,
  programSubjects,
  students,
} from "@/lib/db/schema";

export type AdminClassProgramOption = {
  id: string;
  code: string;
  name: string;
};

export type AdminClassRow = {
  id: string;
  programId: string;
  programCode: string;
  programName: string;
  name: string;
  admissionYear: number;
  currentSemester: number;
  studentCount: number;
  teacherCount: number;
};

export type AdminClassesPageData = {
  programs: AdminClassProgramOption[];
  classes: AdminClassRow[];
};

export async function getAdminClassesData(): Promise<AdminClassesPageData> {
  const [programRows, divisionRows, studentCountRows, teacherCountRows] = await Promise.all([
    db
      .select({
        id: programs.id,
        code: programs.code,
        name: programs.name,
      })
      .from(programs)
      .orderBy(asc(programs.code)),
    db
      .select({
        id: divisions.id,
        programId: divisions.programId,
        programCode: programs.code,
        programName: programs.name,
        name: divisions.name,
        admissionYear: divisions.admissionYear,
        currentSemester: divisions.currentSemester,
      })
      .from(divisions)
      .innerJoin(programs, eq(divisions.programId, programs.id))
      .orderBy(asc(programs.code), asc(divisions.currentSemester), asc(divisions.name)),
    db
      .select({
        divisionId: students.divisionId,
        count: sql<number>`count(*)::int`,
      })
      .from(students)
      .where(eq(students.status, "active"))
      .groupBy(students.divisionId),
    db
      .select({
        divisionId: divisions.id,
        count: sql<number>`count(distinct ${facultyTeaching.userId})::int`,
      })
      .from(divisions)
      .innerJoin(
        programSubjects,
        and(
          eq(programSubjects.programId, divisions.programId),
          eq(programSubjects.semester, divisions.currentSemester),
        ),
      )
      .innerJoin(
        facultyTeaching,
        and(
          eq(facultyTeaching.divisionId, divisions.id),
          eq(facultyTeaching.subjectId, programSubjects.subjectId),
        ),
      )
      .groupBy(divisions.id),
  ]);

  const studentsByDiv = new Map(
    studentCountRows.map((r) => [r.divisionId, Number(r.count) || 0]),
  );
  const teachersByDiv = new Map(
    teacherCountRows.map((r) => [r.divisionId, Number(r.count) || 0]),
  );

  return {
    programs: programRows,
    classes: divisionRows.map((div) => ({
      ...div,
      studentCount: studentsByDiv.get(div.id) ?? 0,
      teacherCount: teachersByDiv.get(div.id) ?? 0,
    })),
  };
}
