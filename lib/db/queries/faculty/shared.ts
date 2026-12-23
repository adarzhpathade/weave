import { sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { AssignmentState } from "@/components/faculty/types";
import { divisions, programSubjects, studentElectives, students } from "@/lib/db/schema";

const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function pad4(value: number): string {
  return String(value).padStart(4, "0");
}

/**
 * SQL condition: the student in this query is active and takes this subject
 * (core for their program, or their picked elective).
 * The query must already join `students` and `divisions`.
 */
export function takesSubject(subjectId: AnyColumn | string): SQL {
  return sql`(${students.status} = 'active' AND (
    EXISTS (
      SELECT 1
      FROM ${programSubjects} AS ps
      WHERE ps.program_id = ${divisions.programId}
        AND ps.subject_id = ${subjectId}
        AND ps.kind = 'core'
        AND ps.semester <= ${divisions.currentSemester}
    )
    OR EXISTS (
      SELECT 1
      FROM ${studentElectives} AS se
      WHERE se.student_id = ${students.id}
        AND se.program_id = ${divisions.programId}
        AND se.subject_id = ${subjectId}
    )
  ))`;
}

/**
 * Converts a calendar date ("YYYY-MM-DD") and 24-hour time ("HH:mm") in IST
 * (Asia/Kolkata, UTC+05:30) into a UTC Date instance.
 */
export function istToDate(date: string, time: string): Date {
  const dateMatch = DATE_PATTERN.exec(date.trim());
  if (!dateMatch) {
    throw new RangeError(`Invalid IST date "${date}". Expected YYYY-MM-DD.`);
  }

  const timeMatch = TIME_PATTERN.exec(time.trim());
  if (!timeMatch) {
    throw new RangeError(`Invalid IST time "${time}". Expected HH:mm.`);
  }

  const year = Number.parseInt(dateMatch[1]!, 10);
  const month = Number.parseInt(dateMatch[2]!, 10);
  const day = Number.parseInt(dateMatch[3]!, 10);
  const hour = Number.parseInt(timeMatch[1]!, 10);
  const minute = Number.parseInt(timeMatch[2]!, 10);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    throw new RangeError(`Out-of-range IST date/time "${date} ${time}".`);
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new RangeError(`Non-existent IST calendar date "${date}".`);
  }

  return new Date(utcMs - IST_OFFSET_MS);
}

/**
 * Converts a Date instant into its IST (Asia/Kolkata, UTC+05:30) date
 * ("YYYY-MM-DD") and 24-hour time ("HH:mm").
 */
export function dateToIst(date: Date): { date: string; time: string } {
  const ms = date.getTime();
  if (Number.isNaN(ms)) {
    throw new RangeError("Invalid Date passed to dateToIst.");
  }

  const shifted = new Date(ms + IST_OFFSET_MS);
  return {
    date: `${pad4(shifted.getUTCFullYear())}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`,
    time: `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`,
  };
}

/**
 * Derives an assignment's marking workflow state:
 * - "done": all students marked (and studentCount > 0)
 * - "open": due in the future
 * - "to_mark": past due with unmarked students remaining
 */
export function assignmentState(input: {
  dueAt: Date;
  now: Date;
  marked: number;
  studentCount: number;
}): AssignmentState {
  if (input.studentCount > 0 && input.marked >= input.studentCount) {
    return "done";
  }
  if (input.dueAt.getTime() > input.now.getTime()) {
    return "open";
  }
  return "to_mark";
}
