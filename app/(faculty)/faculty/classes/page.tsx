import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ClassesScreen } from "@/components/faculty/classes/ClassesScreen";
import { ClassesSkeleton } from "@/components/faculty/classes/ClassesSkeleton";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getFacultyClasses } from "@/lib/db/queries/faculty/classes";

export const metadata = { title: "Classes" };

async function ClassesContent() {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const classes = await getFacultyClasses(faculty);
  return <ClassesScreen classes={classes} />;
}

export default function FacultyClassesPage() {
  return (
    <Suspense fallback={<ClassesSkeleton />}>
      <ClassesContent />
    </Suspense>
  );
}
