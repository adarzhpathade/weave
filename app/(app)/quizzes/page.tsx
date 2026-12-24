import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { resolveInitialSubjectId } from "@/components/quizzes/format";
import { QuizzesScreen } from "@/components/quizzes/QuizzesScreen";
import { QuizzesSkeleton } from "@/components/quizzes/QuizzesSkeleton";
import { getSessionStudent } from "@/lib/auth/session";
import { getQuizzesPage } from "@/lib/db/queries/quizzes";

export const metadata = { title: "Quizzes" };

type QuizzesSearchParams = Record<string, string | string[] | undefined>;

type QuizzesPageProps = {
  searchParams: Promise<QuizzesSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

async function QuizzesContent({ searchParams }: QuizzesPageProps) {
  const [student, resolvedParams] = await Promise.all([getSessionStudent(), searchParams]);
  if (!student) {
    redirect("/login?expired=1");
  }

  const data = await getQuizzesPage(student);
  if (!data) {
    notFound();
  }

  const initialSubjectId = resolveInitialSubjectId(
    data.subjects,
    firstParam(resolvedParams.subject),
  );

  return <QuizzesScreen data={data} initialSubjectId={initialSubjectId} />;
}

export default function QuizzesPage({ searchParams }: QuizzesPageProps) {
  return (
    <Suspense fallback={<QuizzesSkeleton />}>
      <QuizzesContent searchParams={searchParams} />
    </Suspense>
  );
}
