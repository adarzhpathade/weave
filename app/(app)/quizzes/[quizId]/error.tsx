"use client";

import { useEffect } from "react";
import { QuizError } from "@/components/quizzes/QuizError";

type QuizPlayErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function QuizPlayError({ error, reset, unstable_retry }: QuizPlayErrorProps) {
  useEffect(() => {
    console.error("Quiz play route error:", error);
  }, [error]);

  return (
    <QuizError
      narrow
      title="Couldn't load this quiz"
      retry={() => (unstable_retry ? unstable_retry() : reset())}
      backHref="/quizzes"
    />
  );
}
