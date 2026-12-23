import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  AssignmentsListScreen,
  type AssignmentStateFilter,
} from "@/components/faculty/assignments/AssignmentsListScreen";
import { AssignmentsListSkeleton } from "@/components/faculty/assignments/AssignmentsListSkeleton";
import type { FacultyAssignmentRow, FacultyClassRef } from "@/components/faculty/types";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getFacultyAssignments } from "@/lib/db/queries/faculty/assignments";

export const metadata = { title: "Assignments" };

type AssignmentsSearchParams = Record<string, string | string[] | undefined>;

type FacultyAssignmentsPageProps = {
  searchParams: Promise<AssignmentsSearchParams>;
};

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

function parseStateFilter(raw: string): AssignmentStateFilter {
  if (raw === "to_mark" || raw === "open" || raw === "done") {
    return raw;
  }
  return "all";
}

function resolveSubjectParam(
  raw: string,
  items: readonly FacultyAssignmentRow[],
  teaching: readonly FacultyClassRef[],
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  for (const item of items) {
    if (item.subjectId === trimmed || item.subjectShort.toLowerCase() === lower) {
      return item.subjectId;
    }
  }
  for (const cls of teaching) {
    if (cls.subjectId === trimmed || cls.subjectShort.toLowerCase() === lower) {
      return cls.subjectId;
    }
  }
  return trimmed;
}

async function FacultyAssignmentsContent({ searchParams }: FacultyAssignmentsPageProps) {
  const [faculty, resolvedParams] = await Promise.all([getSessionFaculty(), searchParams]);
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const data = await getFacultyAssignments(faculty);
  const initialState = parseStateFilter(firstParam(resolvedParams.state));
  const initialSubject = resolveSubjectParam(
    firstParam(resolvedParams.subject),
    data.items,
    faculty.teaching,
  );
  const initialQuery = firstParam(resolvedParams.q);
  const semester = faculty.teaching[0]?.semester ?? 5;

  return (
    <AssignmentsListScreen
      now={data.now}
      semester={semester}
      hasClasses={faculty.teaching.length > 0}
      items={data.items}
      initialState={initialState}
      initialSubject={initialSubject}
      initialQuery={initialQuery}
    />
  );
}

export default function FacultyAssignmentsPage({ searchParams }: FacultyAssignmentsPageProps) {
  return (
    <Suspense fallback={<AssignmentsListSkeleton />}>
      <FacultyAssignmentsContent searchParams={searchParams} />
    </Suspense>
  );
}
