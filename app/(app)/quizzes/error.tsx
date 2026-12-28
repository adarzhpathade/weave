"use client";

import { useEffect } from "react";
import { QuizError } from "@/components/quizzes/QuizError";

type QuizzesErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function QuizzesError({ error, reset, unstable_retry }: QuizzesErrorProps) {
  useEffect(() => {
    console.error("Quizzes route error:", error);
  }, [error]);

  return (
    <QuizError
      title="Couldn't load quizzes"
      retry={() => (unstable_retry ? unstable_retry() : reset())}
    />
  );
}
