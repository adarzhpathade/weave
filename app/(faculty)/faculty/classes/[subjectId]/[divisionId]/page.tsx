import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ClassDetailScreen } from "@/components/faculty/classes/ClassDetailScreen";
import { ClassDetailSkeleton } from "@/components/faculty/classes/ClassDetailSkeleton";
import { parseClassTab } from "@/components/faculty/classes/helpers";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getFacultyClassDetail } from "@/lib/db/queries/faculty/classes";

export const metadata = { title: "Class" };

type FacultyClassDetailPageProps = {
  params: Promise<{ subjectId: string; divisionId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

async function ClassDetailContent({ params, searchParams }: FacultyClassDetailPageProps) {
  const [{ subjectId, divisionId }, resolvedSearch, faculty] = await Promise.all([
    params,
    searchParams,
    getSessionFaculty(),
  ]);

  if (!faculty) {
    redirect("/login?expired=1");
  }

  const detail = await getFacultyClassDetail(faculty, subjectId, divisionId);
  if (!detail) {
    notFound();
  }

  const rawTab = typeof resolvedSearch.tab === "string" ? resolvedSearch.tab : undefined;
  const initialTab = parseClassTab(rawTab);

  return <ClassDetailScreen detail={detail} initialTab={initialTab} />;
}

export default function FacultyClassDetailPage({
  params,
  searchParams,
}: FacultyClassDetailPageProps) {
  return (
    <Suspense fallback={<ClassDetailSkeleton />}>
      <ClassDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
