"use client";

import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { Button } from "@/components/ui/button";

export type QuizErrorProps = {
  title?: string;
  body?: string;
  retry: () => void;
  backHref?: string;
  backLabel?: string;
  narrow?: boolean;
};

/** Recoverable error state for `/quizzes` and `/quizzes/[quizId]` route boundaries. */
export function QuizError({
  title = "Couldn't load quizzes",
  body = "Check your connection and try again.",
  retry,
  backHref,
  backLabel = "Back to quizzes",
  narrow = false,
}: QuizErrorProps) {
  return (
    <main
      className={cx(
        "flex w-full flex-1 flex-col gap-5 pt-screen pb-screen",
        narrow ? "mx-auto max-w-column px-4.5" : "px-4.5 md:px-8 xl:px-12",
      )}
    >
      <div role="alert" className="grid justify-items-start gap-3 border-t border-line py-8">
        <span className="flex items-center gap-2 font-mono text-label tracking-label text-muted uppercase before:size-2 before:flex-none before:rounded-full before:bg-missing">
          Error
        </span>
        <h1 className="font-display text-h2 font-black tracking-display text-ink">{title}</h1>
        <p className="max-w-lg text-small text-muted">{body}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2.5">
          <Button variant="ink" onClick={retry}>
            Try again
          </Button>
          {backHref ? (
            <Link
              href={backHref}
              className="inline-flex h-button items-center justify-center rounded-pill border border-line bg-transparent px-5 text-button font-bold text-ink transition-colors duration-fast hover:border-ink"
            >
              {backLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  );
}
