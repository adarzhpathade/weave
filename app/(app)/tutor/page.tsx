import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { TutorScreen } from "@/components/tutor/TutorScreen";
import { TutorSkeleton } from "@/components/tutor/TutorSkeleton";
import { getSessionStudent } from "@/lib/auth/session";
import { getTutorPage } from "@/lib/db/queries/tutor";

export const metadata = { title: "Tutor" };

type TutorSearchParams = Record<string, string | string[] | undefined>;

type TutorPageProps = {
  searchParams: Promise<TutorSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

async function TutorContent({ searchParams }: TutorPageProps) {
  const [student, resolvedParams] = await Promise.all([getSessionStudent(), searchParams]);
  if (!student) {
    redirect("/login?expired=1");
  }

  const conversationId = firstParam(resolvedParams.c);
  const subjectParam = firstParam(resolvedParams.subject);

  const data = await getTutorPage(student, { conversationId });
  if (!data) {
    notFound();
  }

  const validSubject =
    subjectParam && data.subjects.some((s) => s.id === subjectParam) ? subjectParam : null;

  return <TutorScreen data={data} initialSubjectId={data.active ? data.active.subjectId : validSubject} />;
}

export default function TutorPage({ searchParams }: TutorPageProps) {
  return (
    <Suspense fallback={<TutorSkeleton />}>
      <TutorContent searchParams={searchParams} />
    </Suspense>
  );
}
