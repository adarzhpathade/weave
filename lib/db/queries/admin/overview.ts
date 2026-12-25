import "server-only";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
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

export type AttentionKind =
  | "missing_teacher"
  | "incomplete_syllabus"
  | "teacher_no_class"
  | "empty_class";

export type AdminAttentionItem = {
  id: string;
  kind: AttentionKind;
  badge: string;
  title: string;
  detail: string;
  href: string;
};

export type AdminOverviewData = {
  activeStudents: number;
  signedInStudents: number;
  teacherCount: number;
  classCount: number;
  subjectCount: number;
  attention: AdminAttentionItem[];
};

export async function getAdminOverview(): Promise<AdminOverviewData> {
  const [
    studentStatsRows,
    teacherRows,
    divisionRows,
    subjectRows,
    currentPlanRows,
    teachingRows,
    unitTopicRows,
    activeStudentCounts,
  ] = await Promise.all([
    db
      .select({
        activeCount: sql<number>`count(*) filter (where ${students.status} = 'active')::int`,
        signedInCount: sql<number>`count(*) filter (where ${students.status} = 'active' and ${students.userId} is not null)::int`,
      })
      .from(students),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(users)
      .where(eq(users.role, "faculty"))
      .orderBy(asc(users.name)),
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
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
        shortName: subjects.shortName,
      })
      .from(subjects)
      .orderBy(asc(subjects.code)),
    db
      .select({
        divisionId: divisions.id,
        divisionName: divisions.name,
        currentSemester: divisions.currentSemester,
        programCode: programs.code,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        subjectShort: subjects.shortName,
      })
      .from(divisions)
      .innerJoin(programs, eq(divisions.programId, programs.id))
      .innerJoin(
        programSubjects,
        and(
          eq(programSubjects.programId, divisions.programId),
          eq(programSubjects.semester, divisions.currentSemester),
        ),
      )
      .innerJoin(subjects, eq(programSubjects.subjectId, subjects.id))
      .orderBy(
        asc(programs.code),
        asc(divisions.currentSemester),
        asc(divisions.name),
        asc(programSubjects.order),
      ),
    db
      .select({
        userId: facultyTeaching.userId,
        subjectId: facultyTeaching.subjectId,
        divisionId: facultyTeaching.divisionId,
        isCurrent: sql<boolean>`exists(
          select 1 from ${divisions} d
          inner join ${programSubjects} ps
            on ps.program_id = d.program_id
           and ps.subject_id = ${facultyTeaching.subjectId}
           and ps.semester = d.current_semester
          where d.id = ${facultyTeaching.divisionId}
        )`,
      })
      .from(facultyTeaching),
    db
      .select({
        subjectId: subjects.id,
        unitCount: sql<number>`count(distinct ${units.id})::int`,
        topicCount: sql<number>`count(distinct ${topics.id})::int`,
      })
      .from(subjects)
      .leftJoin(units, eq(units.subjectId, subjects.id))
      .leftJoin(topics, eq(topics.unitId, units.id))
      .groupBy(subjects.id),
    db
      .select({
        divisionId: students.divisionId,
        activeCount: sql<number>`count(*)::int`,
      })
      .from(students)
      .where(and(eq(students.status, "active"), isNotNull(students.divisionId)))
      .groupBy(students.divisionId),
  ]);

  const studentStats = studentStatsRows[0] ?? { activeCount: 0, signedInCount: 0 };

  const taughtCurrentPairs = new Set<string>();
  const teachersWithCurrentClass = new Set<string>();
  const teachersWithAnyClass = new Set<string>();
  for (const row of teachingRows) {
    teachersWithAnyClass.add(row.userId);
    if (row.isCurrent) {
      taughtCurrentPairs.add(`${row.divisionId}:${row.subjectId}`);
      teachersWithCurrentClass.add(row.userId);
    }
  }

  const syllabusCountsBySubject = new Map<string, { unitCount: number; topicCount: number }>();
  for (const row of unitTopicRows) {
    syllabusCountsBySubject.set(row.subjectId, {
      unitCount: Number(row.unitCount) || 0,
      topicCount: Number(row.topicCount) || 0,
    });
  }

  const activeByDivision = new Map<string, number>();
  for (const row of activeStudentCounts) {
    activeByDivision.set(row.divisionId, Number(row.activeCount) || 0);
  }

  const attention: AdminAttentionItem[] = [];

  for (const plan of currentPlanRows) {
    if (!taughtCurrentPairs.has(`${plan.divisionId}:${plan.subjectId}`)) {
      attention.push({
        id: `missing-teacher:${plan.divisionId}:${plan.subjectId}`,
        kind: "missing_teacher",
        badge: "No teacher",
        title: `${plan.subjectShort} · ${plan.divisionName}`,
        detail: `${plan.subjectName} · ${plan.subjectCode} · Sem ${plan.currentSemester}`,
        href: "/admin/teachers",
      });
    }
  }

  for (const subject of subjectRows) {
    const counts = syllabusCountsBySubject.get(subject.id) ?? { unitCount: 0, topicCount: 0 };
    if (counts.unitCount === 0 || counts.topicCount === 0) {
      attention.push({
        id: `incomplete-syllabus:${subject.id}`,
        kind: "incomplete_syllabus",
        badge: counts.unitCount === 0 ? "No units" : "No topics",
        title: `${subject.shortName} · ${subject.name}`,
        detail: `${subject.code} · ${counts.unitCount} units · ${counts.topicCount} topics`,
        href: `/admin/syllabus?open=${encodeURIComponent(subject.id)}`,
      });
    }
  }

  for (const teacher of teacherRows) {
    if (!teachersWithCurrentClass.has(teacher.id)) {
      const hasEarlierOnly = teachersWithAnyClass.has(teacher.id);
      attention.push({
        id: `teacher-no-class:${teacher.id}`,
        kind: "teacher_no_class",
        badge: "No class",
        title: teacher.name,
        detail: hasEarlierOnly
          ? `${teacher.email} · Earlier semesters only`
          : `${teacher.email} · Not assigned`,
        href: `/admin/teachers?open=${encodeURIComponent(teacher.id)}`,
      });
    }
  }

  for (const division of divisionRows) {
    if ((activeByDivision.get(division.id) ?? 0) === 0) {
      attention.push({
        id: `empty-class:${division.id}`,
        kind: "empty_class",
        badge: "No students",
        title: `${division.name} (${division.admissionYear})`,
        detail: `${division.programCode} · Semester ${division.currentSemester}`,
        href: `/admin/students?new=1&division=${encodeURIComponent(division.id)}`,
      });
    }
  }

  return {
    activeStudents: Number(studentStats.activeCount) || 0,
    signedInStudents: Number(studentStats.signedInCount) || 0,
    teacherCount: teacherRows.length,
    classCount: divisionRows.length,
    subjectCount: subjectRows.length,
    attention,
  };
}
