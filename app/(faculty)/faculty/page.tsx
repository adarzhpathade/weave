import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FacultyTodayScreen } from "@/components/faculty/today/FacultyTodayScreen";
import { FacultyTodaySkeleton } from "@/components/faculty/today/FacultyTodaySkeleton";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getFacultyToday } from "@/lib/db/queries/faculty/today";

export const metadata: Metadata = { title: "Today" };

async function FacultyTodayContent() {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const data = await getFacultyToday(faculty);
  if (!data) {
    notFound();
  }

  return <FacultyTodayScreen facultyName={faculty.name} data={data} />;
}

export default function FacultyTodayPage() {
  return (
    <Suspense fallback={<FacultyTodaySkeleton />}>
      <FacultyTodayContent />
    </Suspense>
  );
}
