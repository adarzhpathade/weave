import "server-only";
import { and, asc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { divisions, programs, students } from "@/lib/db/schema";

export const STUDENTS_PAGE_SIZE = 50;

export type AdminDivisionOption = {
  id: string;
  name: string;
  programCode: string;
  admissionYear: number;
  currentSemester: number;
};

export type AdminStudentRow = {
  id: string;
  fullName: string;
  email: string;
  enrollmentNo: string;
  divisionId: string;
  divisionName: string;
  programCode: string;
  admissionYear: number;
  semester: number;
  phone: string | null;
  status: "active" | "inactive";
  signedIn: boolean;
};

export type AdminStudentsPageData = {
  rows: AdminStudentRow[];
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  divisions: AdminDivisionOption[];
};

const uuidSchema = z.string().uuid();

export async function getAdminStudentsPage(input: {
  q?: string;
  divisionId?: string;
  status?: "all" | "active" | "inactive";
  page?: number;
}): Promise<AdminStudentsPageData> {
  const q = (input.q ?? "").trim();
  const divisionId =
    input.divisionId && uuidSchema.safeParse(input.divisionId).success
      ? input.divisionId
      : null;
  const status =
    input.status === "active" || input.status === "inactive" ? input.status : "all";
  const requestedPage =
    Number.isInteger(input.page) && (input.page ?? 0) >= 1 ? (input.page as number) : 1;

  const conditions: SQL[] = [];
  if (q) {
    const pattern = `%${q}%`;
    const searchCond = or(
      ilike(students.fullName, pattern),
      ilike(students.email, pattern),
      ilike(students.enrollmentNo, pattern),
    );
    if (searchCond) conditions.push(searchCond);
  }
  if (divisionId) {
    conditions.push(eq(students.divisionId, divisionId));
  }
  if (status !== "all") {
    conditions.push(eq(students.status, status));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [divisionRows, countRows] = await Promise.all([
    db
      .select({
        id: divisions.id,
        name: divisions.name,
        programCode: programs.code,
        admissionYear: divisions.admissionYear,
        currentSemester: divisions.currentSemester,
      })
      .from(divisions)
      .innerJoin(programs, eq(divisions.programId, programs.id))
      .orderBy(asc(programs.code), asc(divisions.currentSemester), asc(divisions.name)),
    db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(students)
      .where(whereClause),
  ]);

  const total = Number(countRows[0]?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / STUDENTS_PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * STUDENTS_PAGE_SIZE;

  const studentRows = await db
    .select({
      id: students.id,
      fullName: students.fullName,
      email: students.email,
      enrollmentNo: students.enrollmentNo,
      divisionId: students.divisionId,
      divisionName: divisions.name,
      programCode: programs.code,
      admissionYear: divisions.admissionYear,
      semester: divisions.currentSemester,
      phone: students.phone,
      status: students.status,
      hasUserId: sql<boolean>`${students.userId} is not null`,
    })
    .from(students)
    .innerJoin(divisions, eq(students.divisionId, divisions.id))
    .innerJoin(programs, eq(divisions.programId, programs.id))
    .where(whereClause)
    .orderBy(asc(students.fullName), asc(students.enrollmentNo))
    .limit(STUDENTS_PAGE_SIZE)
    .offset(offset);

  return {
    rows: studentRows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      enrollmentNo: row.enrollmentNo,
      divisionId: row.divisionId,
      divisionName: row.divisionName,
      programCode: row.programCode,
      admissionYear: row.admissionYear,
      semester: row.semester,
      phone: row.phone,
      status: row.status,
      signedIn: Boolean(row.hasUserId),
    })),
    total,
    page,
    totalPages,
    pageSize: STUDENTS_PAGE_SIZE,
    divisions: divisionRows,
  };
}
