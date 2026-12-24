import Link from "next/link";
import { EmptyState } from "@/components/faculty/ui/EmptyState";

export default function QuizNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-column flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen">
      <EmptyState
        title="Quiz not found"
        body="This quiz doesn't exist or isn't available to you."
        action={
          <Link
            href="/quizzes"
            className="inline-flex h-button items-center justify-center rounded-pill bg-ink px-5.5 text-button font-bold text-app"
          >
            Back to quizzes
          </Link>
        }
      />
    </main>
  );
}
