import "server-only";
import { and, eq } from "drizzle-orm";
import type { ProfileData } from "@/components/profile/types";
import { db } from "@/lib/db";
import { divisions, programs, students } from "@/lib/db/schema";
import { getElectiveGroupsForStudent } from "./electives";

/**
 * Loads the signed-in student's profile details, open-semester electives, and
 * notification preferences.
 */
export async function getProfile(studentId: string): Promise<ProfileData | null> {
  const [row] = await db
    .select({
      studentId: students.id,
      fullName: students.fullName,
      email: students.email,
      enrollmentNo: students.enrollmentNo,
      programId: programs.id,
      programCode: programs.code,
      divisionCode: divisions.name,
      semester: divisions.currentSemester,
      phone: students.phone,
      notifyDeadline: students.notifyDeadline,
      notifyNewAssignment: students.notifyNewAssignment,
      notifyStatus: students.notifyStatus,
      notifyAnnouncement: students.notifyAnnouncement,
    })
    .from(students)
    .innerJoin(divisions, eq(students.divisionId, divisions.id))
    .innerJoin(programs, eq(divisions.programId, programs.id))
    .where(and(eq(students.id, studentId), eq(students.status, "active")))
    .limit(1);

  if (!row) {
    return null;
  }

  const electives = await getElectiveGroupsForStudent(
    row.studentId,
    row.programId,
    row.semester,
  );

  return {
    studentId: row.studentId,
    fullName: row.fullName,
    email: row.email,
    enrollmentNo: row.enrollmentNo,
    programCode: row.programCode,
    divisionCode: row.divisionCode,
    semester: row.semester,
    phone: row.phone,
    notify: {
      deadline: row.notifyDeadline,
      newAssignment: row.notifyNewAssignment,
      status: row.notifyStatus,
      announcement: row.notifyAnnouncement,
    },
    electives,
  };
}
