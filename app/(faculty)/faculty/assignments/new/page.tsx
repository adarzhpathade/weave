import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AssignmentFormScreen } from "@/components/faculty/assignments/AssignmentFormScreen";
import { AssignmentFormSkeleton } from "@/components/faculty/assignments/AssignmentFormSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getAssignmentFormOptions } from "@/lib/db/queries/faculty/assignments";

export const metadata = { title: "New assignment" };

type NewAssignmentSearchParams = Record<string, string | string[] | undefined>;

type NewFacultyAssignmentPageProps = {
  searchParams: Promise<NewAssignmentSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  const raw = typeof value === "string" ? value : Array.isArray(value) ? value[0] : undefined;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

async function NewFacultyAssignmentContent({ searchParams }: NewFacultyAssignmentPageProps) {
  const [faculty, resolvedParams] = await Promise.all([getSessionFaculty(), searchParams]);
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const options = await getAssignmentFormOptions(faculty);
  const subjectId = firstParam(resolvedParams.subject);
  const divisionId = firstParam(resolvedParams.division);

  return (
    <FreshOnReturn>
      <AssignmentFormScreen
        mode="new"
        facultyName={faculty.name}
        options={options}
        prefill={{ subjectId, divisionId }}
      />
    </FreshOnReturn>
  );
}

export default function NewFacultyAssignmentPage({ searchParams }: NewFacultyAssignmentPageProps) {
  return (
    <Suspense fallback={<AssignmentFormSkeleton mode="new" />}>
      <NewFacultyAssignmentContent searchParams={searchParams} />
    </Suspense>
  );
}
