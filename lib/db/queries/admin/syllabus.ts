import "server-only";
import { asc } from "drizzle-orm";
import type { ProgramSubjectKind, SubjectColorToken } from "@/lib/admin/syllabusSchema";
import { db } from "@/lib/db";
import { programs, programSubjects, subjects, topics, units } from "@/lib/db/schema";

export type AdminProgramInfo = {
  id: string;
  code: string;
  name: string;
  departmentId: string;
};

export type AdminSubjectPlacement = {
  id: string;
  programId: string;
  programCode: string;
  semester: number;
  order: number;
  kind: ProgramSubjectKind;
  electiveGroup: string | null;
};

export type AdminSyllabusTopic = {
  id: string;
  unitId: string;
  order: number;
  title: string;
};

export type AdminSyllabusUnit = {
  id: string;
  subjectId: string;
  order: number;
  title: string;
  topics: AdminSyllabusTopic[];
};

export type AdminSyllabusSubject = {
  id: string;
  code: string;
  name: string;
  shortName: string;
  colorToken: SubjectColorToken;
  placements: AdminSubjectPlacement[];
  units: AdminSyllabusUnit[];
};

export type AdminSyllabusData = {
  programs: AdminProgramInfo[];
  subjects: AdminSyllabusSubject[];
};

function normalizeColorToken(raw: string): SubjectColorToken {
  if (
    raw === "subject-1" ||
    raw === "subject-2" ||
    raw === "subject-3" ||
    raw === "subject-4" ||
    raw === "subject-5" ||
    raw === "subject-6"
  ) {
    return raw;
  }
  return "subject-1";
}

export async function getAdminSyllabusData(): Promise<AdminSyllabusData> {
  const [programRows, subjectRows, planRows, unitRows, topicRows] = await Promise.all([
    db
      .select({
        id: programs.id,
        code: programs.code,
        name: programs.name,
        departmentId: programs.departmentId,
      })
      .from(programs)
      .orderBy(asc(programs.code)),
    db
      .select({
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
        shortName: subjects.shortName,
        colorToken: subjects.colorToken,
      })
      .from(subjects)
      .orderBy(asc(subjects.code)),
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
      .from(programSubjects)
      .orderBy(asc(programSubjects.semester), asc(programSubjects.order)),
    db
      .select({
        id: units.id,
        subjectId: units.subjectId,
        order: units.order,
        title: units.title,
      })
      .from(units)
      .orderBy(asc(units.order)),
    db
      .select({
        id: topics.id,
        unitId: topics.unitId,
        order: topics.order,
        title: topics.title,
      })
      .from(topics)
      .orderBy(asc(topics.order)),
  ]);

  const programById = new Map(programRows.map((p) => [p.id, p]));

  const topicsByUnit = new Map<string, AdminSyllabusTopic[]>();
  for (const t of topicRows) {
    const list = topicsByUnit.get(t.unitId) ?? [];
    list.push(t);
    topicsByUnit.set(t.unitId, list);
  }

  const unitsBySubject = new Map<string, AdminSyllabusUnit[]>();
  for (const u of unitRows) {
    const list = unitsBySubject.get(u.subjectId) ?? [];
    list.push({
      id: u.id,
      subjectId: u.subjectId,
      order: u.order,
      title: u.title,
      topics: topicsByUnit.get(u.id) ?? [],
    });
    unitsBySubject.set(u.subjectId, list);
  }

  const placementsBySubject = new Map<string, AdminSubjectPlacement[]>();
  for (const ps of planRows) {
    const prog = programById.get(ps.programId);
    if (!prog) continue;
    const list = placementsBySubject.get(ps.subjectId) ?? [];
    list.push({
      id: ps.id,
      programId: ps.programId,
      programCode: prog.code,
      semester: ps.semester,
      order: ps.order,
      kind: ps.kind,
      electiveGroup: ps.electiveGroup,
    });
    placementsBySubject.set(ps.subjectId, list);
  }

  return {
    programs: programRows,
    subjects: subjectRows.map((subj) => ({
      id: subj.id,
      code: subj.code,
      name: subj.name,
      shortName: subj.shortName,
      colorToken: normalizeColorToken(subj.colorToken),
      placements: placementsBySubject.get(subj.id) ?? [],
      units: unitsBySubject.get(subj.id) ?? [],
    })),
  };
}
