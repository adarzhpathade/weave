import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { isValidUuid } from "@/components/quizzes/format";
import { QuizPlayScreen } from "@/components/quizzes/QuizPlayScreen";
import { QuizPlaySkeleton } from "@/components/quizzes/QuizPlaySkeleton";
import { getSessionStudent } from "@/lib/auth/session";
import { getQuizPlay } from "@/lib/db/queries/quizzes";

export const metadata = { title: "Quiz" };

type QuizPlayPageProps = {
  params: Promise<{ quizId: string }>;
};

async function QuizPlayContent({ params }: QuizPlayPageProps) {
  const [student, { quizId }] = await Promise.all([getSessionStudent(), params]);
  if (!student) {
    redirect("/login?expired=1");
  }

  if (!isValidUuid(quizId)) {
    notFound();
  }

  const quiz = await getQuizPlay(student, quizId);
  if (!quiz) {
    notFound();
  }

  return <QuizPlayScreen key={quiz.id} quiz={quiz} />;
}

export default function QuizPlayPage({ params }: QuizPlayPageProps) {
  return (
    <Suspense fallback={<QuizPlaySkeleton />}>
      <QuizPlayContent params={params} />
    </Suspense>
  );
}
