import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { AssignmentFormScreen } from "@/components/faculty/assignments/AssignmentFormScreen";
import { AssignmentFormSkeleton } from "@/components/faculty/assignments/AssignmentFormSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionFaculty } from "@/lib/auth/faculty";
import {
  getAssignmentForEdit,
  getAssignmentFormOptions,
} from "@/lib/db/queries/faculty/assignments";

export const metadata = { title: "Edit assignment" };

type EditFacultyAssignmentPageProps = {
  params: Promise<{ assignmentId: string }>;
};

async function EditFacultyAssignmentContent({ params }: EditFacultyAssignmentPageProps) {
  const [faculty, { assignmentId }] = await Promise.all([getSessionFaculty(), params]);
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const [options, existing] = await Promise.all([
    getAssignmentFormOptions(faculty),
    getAssignmentForEdit(faculty, assignmentId),
  ]);

  if (!existing) {
    notFound();
  }

  return (
    <FreshOnReturn data={existing}>
      <AssignmentFormScreen
        mode="edit"
        facultyName={faculty.name}
        options={options}
        initial={existing}
      />
    </FreshOnReturn>
  );
}

export default function EditFacultyAssignmentPage({ params }: EditFacultyAssignmentPageProps) {
  return (
    <Suspense fallback={<AssignmentFormSkeleton mode="edit" />}>
      <EditFacultyAssignmentContent params={params} />
    </Suspense>
  );
}
