import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  divisions,
  facultyTeaching,
  programs,
  programSubjects,
  subjects,
  users,
} from "@/lib/db/schema";

export type AdminTeacherSubjectOption = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  colorIndex: number;
  /** All faculty teaching this (divisionId, subjectId) pair. */
  teachers: { id: string; name: string }[];
};

export type AdminTeacherDivisionGroup = {
  divisionId: string;
  divisionName: string;
  programCode: string;
  admissionYear: number;
  semester: number;
  subjects: AdminTeacherSubjectOption[];
};

export type AdminTeacherClassItem = {
  divisionId: string;
  divisionName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  colorIndex: number;
  semester: number;
};

export type AdminTeacherEarlierClass = {
  divisionId: string;
  divisionName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  semester: number | null;
};

export type AdminTeacherRow = {
  id: string;
  name: string;
  email: string;
  currentClasses: AdminTeacherClassItem[];
  earlierClasses: AdminTeacherEarlierClass[];
};

export type AdminTeachersPageData = {
  teachers: AdminTeacherRow[];
  divisions: AdminTeacherDivisionGroup[];
};

export async function getAdminTeachersData(): Promise<AdminTeachersPageData> {
  const [teacherUsers, divisionRows, planRows, teachingRows] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(users)
      .where(eq(users.role, "faculty"))
      .orderBy(asc(users.name), asc(users.email)),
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
      .innerJoin(programs, eq(divisions.programId, programs.id))
      .orderBy(asc(programs.code), asc(divisions.currentSemester), asc(divisions.name)),
    db
      .select({
        programId: programSubjects.programId,
        semester: programSubjects.semester,
        order: programSubjects.order,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        subjectShort: subjects.shortName,
      })
      .from(programSubjects)
      .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
      .orderBy(asc(programSubjects.semester), asc(programSubjects.order), asc(subjects.code)),
    db
      .select({
        userId: facultyTeaching.userId,
        userName: users.name,
        divisionId: facultyTeaching.divisionId,
        divisionName: divisions.name,
        divisionProgramId: divisions.programId,
        divisionSemester: divisions.currentSemester,
        subjectId: facultyTeaching.subjectId,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        subjectShort: subjects.shortName,
      })
      .from(facultyTeaching)
      .innerJoin(users, eq(facultyTeaching.userId, users.id))
      .innerJoin(divisions, eq(facultyTeaching.divisionId, divisions.id))
      .innerJoin(subjects, eq(facultyTeaching.subjectId, subjects.id))
      .orderBy(asc(divisions.name), asc(subjects.code)),
  ]);

  const planByProgSub = new Map<string, { semester: number; order: number }>();
  const currentSubjectsByProgSem = new Map<
    string,
    {
      subjectId: string;
      subjectCode: string;
      subjectName: string;
      subjectShort: string;
      colorIndex: number;
    }[]
  >();

  for (const plan of planRows) {
    planByProgSub.set(`${plan.programId}::${plan.subjectId}`, {
      semester: plan.semester,
      order: plan.order,
    });
    const key = `${plan.programId}::${plan.semester}`;
    const list = currentSubjectsByProgSem.get(key) ?? [];
    list.push({
      subjectId: plan.subjectId,
      subjectCode: plan.subjectCode,
      subjectName: plan.subjectName,
      subjectShort: plan.subjectShort,
      colorIndex: plan.order,
    });
    currentSubjectsByProgSem.set(key, list);
  }

  const teachersByPair = new Map<string, { id: string; name: string }[]>();
  const teachingByUser = new Map<string, typeof teachingRows>();

  for (const row of teachingRows) {
    const pairKey = `${row.divisionId}::${row.subjectId}`;
    const pairList = teachersByPair.get(pairKey) ?? [];
    pairList.push({ id: row.userId, name: row.userName });
    teachersByPair.set(pairKey, pairList);

    const userList = teachingByUser.get(row.userId) ?? [];
    userList.push(row);
    teachingByUser.set(row.userId, userList);
  }

  const divisionGroups: AdminTeacherDivisionGroup[] = divisionRows.map((div) => {
    const subjList = currentSubjectsByProgSem.get(`${div.programId}::${div.currentSemester}`) ?? [];
    return {
      divisionId: div.id,
      divisionName: div.name,
      programCode: div.programCode,
      admissionYear: div.admissionYear,
      semester: div.currentSemester,
      subjects: subjList.map((subj) => ({
        ...subj,
        teachers: teachersByPair.get(`${div.id}::${subj.subjectId}`) ?? [],
      })),
    };
  });

  const teachers: AdminTeacherRow[] = teacherUsers.map((teacher) => {
    const rows = teachingByUser.get(teacher.id) ?? [];
    const currentClasses: AdminTeacherClassItem[] = [];
    const earlierClasses: AdminTeacherEarlierClass[] = [];

    for (const row of rows) {
      const plan = planByProgSub.get(`${row.divisionProgramId}::${row.subjectId}`);
      if (plan && plan.semester === row.divisionSemester) {
        currentClasses.push({
          divisionId: row.divisionId,
          divisionName: row.divisionName,
          subjectId: row.subjectId,
          subjectCode: row.subjectCode,
          subjectName: row.subjectName,
          subjectShort: row.subjectShort,
          colorIndex: plan.order,
          semester: plan.semester,
        });
      } else {
        earlierClasses.push({
          divisionId: row.divisionId,
          divisionName: row.divisionName,
          subjectId: row.subjectId,
          subjectCode: row.subjectCode,
          subjectName: row.subjectName,
          subjectShort: row.subjectShort,
          semester: plan?.semester ?? null,
        });
      }
    }

    currentClasses.sort(
      (a, b) => a.colorIndex - b.colorIndex || a.divisionName.localeCompare(b.divisionName),
    );

    return {
      id: teacher.id,
      name: teacher.name,
      email: teacher.email,
      currentClasses,
      earlierClasses,
    };
  });

  return { teachers, divisions: divisionGroups };
}
