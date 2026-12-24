"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { cx } from "@/components/assignments/classes";
import { CloseIcon } from "@/components/assignments/icons";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import type { QuizPlayData, QuizResult } from "@/components/quizzes/types";
import { step } from "@/components/subjects/format";
import { CheckIcon } from "@/components/subjects/icons";
import { Button } from "@/components/ui/button";
import { ArrowIcon, SpinnerIcon } from "@/components/ui/icons";
import { QUIZ_PASS_SCORE } from "@/lib/progress";
import { optionLetter } from "./format";

export type QuizResultViewProps = {
  quiz: QuizPlayData;
  result: QuizResult;
  anotherBusy: boolean;
  anotherError: string | null;
  onAnotherQuiz: () => void;
};

function progressMeaning(quiz: QuizPlayData, result: QuizResult): string {
  const best = Math.round(result.bestScore);
  if (quiz.topicTitle) {
    if (result.passed) {
      return `This topic counts as covered once you also have a note linked to it, and your ${best}% best score lifts this unit's progress.`;
    }
    return `This topic won't count as covered until you score at least ${QUIZ_PASS_SCORE}% on its quiz, even if you have a note linked.`;
  }
  if (result.passed) {
    return `Your ${best}% best score on this unit counts toward 30% of the unit's progress.`;
  }
  return `Your ${best}% best score counts toward 30% of the unit's progress — take another quiz anytime to raise it.`;
}

/** Result summary + full question-by-question review rendered after submitting a quiz. */
export function QuizResultView({
  quiz,
  result,
  anotherBusy,
  anotherError,
  onAnotherQuiz,
}: QuizResultViewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const scorePct = Math.round(result.score);
  const scopeLabel = quiz.topicTitle ? `${quiz.unitTitle} · ${quiz.topicTitle}` : quiz.unitTitle;

  return (
    <main className="@container mx-auto flex w-full max-w-column flex-1 flex-col gap-6 px-4.5 pt-screen pb-screen">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {anotherBusy ? "Making another quiz. This can take a few seconds." : ""}
      </div>

      <header style={step(0)} className="stagger grid animate-fade-up gap-4 border-b border-line pb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <ClassTag colorIndex={quiz.colorIndex} short={quiz.subjectShortName} />
          <span className="font-mono text-mono text-muted">{scopeLabel}</span>
        </div>

        <div className="grid gap-2">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="flex flex-wrap items-baseline gap-x-4 gap-y-1 outline-none"
          >
            <span className="font-display text-greet font-black tracking-display text-ink tabular-nums">
              {`${scorePct}%`}
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-label font-bold tracking-label text-ink uppercase">
              <span
                aria-hidden="true"
                className={cx(
                  "grid size-5 place-items-center rounded-full",
                  result.passed ? "bg-lime text-on-lime" : "bg-missing text-on-status",
                )}
              >
                {result.passed ? (
                  <CheckIcon className="size-3" />
                ) : (
                  <CloseIcon className="size-3" />
                )}
              </span>
              <span>{result.passed ? "Passed" : "Not passed"}</span>
            </span>
          </h1>

          <p className="text-lead font-extrabold tracking-row text-ink tabular-nums">
            {`${result.correctCount} of ${result.totalCount} right`}
          </p>

          <p className="max-w-prose text-small text-muted">{progressMeaning(quiz, result)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Button variant="ink" disabled={anotherBusy} aria-busy={anotherBusy} onClick={onAnotherQuiz}>
            {anotherBusy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
            <span>{anotherBusy ? "Making your quiz…" : "Another quiz"}</span>
          </Button>

          <Link
            href={`/tutor?subject=${encodeURIComponent(quiz.subjectId)}`}
            className="inline-flex h-button items-center justify-center gap-2 rounded-pill border border-line bg-surface px-5 text-button font-bold text-ink transition-colors duration-fast hover:border-ink"
          >
            <span>Ask the tutor</span>
            <ArrowIcon className="size-4" />
          </Link>

          <Link
            href="/quizzes"
            className="inline-flex h-button items-center justify-center rounded-pill px-4 text-button font-bold text-muted transition-colors duration-fast hover:text-ink"
          >
            Back to quizzes
          </Link>
        </div>

        {anotherError ? (
          <p
            role="alert"
            className="flex items-center gap-2 text-fine font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
          >
            {anotherError}
          </p>
        ) : null}
      </header>

      <section style={step(1)} aria-label="Question review" className="stagger grid animate-fade-up gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-mono text-label tracking-label text-muted uppercase">
            Review answers
          </h2>
          <span className="font-mono text-mono text-muted tabular-nums">
            {`${result.items.length} ${result.items.length === 1 ? "question" : "questions"}`}
          </span>
        </div>

        <ol className="grid divide-y divide-line border-t border-line">
          {result.items.map((item, idx) => {
            const isRight = item.chosenIndex === item.correctIndex;
            const chosenText = item.options[item.chosenIndex] ?? "No answer";
            const rightText = item.options[item.correctIndex] ?? "";

            return (
              <li key={idx} className="grid gap-3 py-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-mono text-muted tabular-nums">
                    {`Question ${idx + 1}`}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-mono font-bold tracking-status text-ink uppercase">
                    <span
                      aria-hidden="true"
                      className={cx(
                        "grid size-5 place-items-center rounded-full",
                        isRight ? "bg-lime text-on-lime" : "bg-missing text-on-status",
                      )}
                    >
                      {isRight ? (
                        <CheckIcon className="size-3" />
                      ) : (
                        <CloseIcon className="size-3" />
                      )}
                    </span>
                    <span>{isRight ? "Correct" : "Incorrect"}</span>
                  </span>
                </div>

                <p className="text-lead leading-snug font-extrabold tracking-row text-ink">
                  {item.question}
                </p>

                <dl className="grid gap-2 text-small">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <dt className="font-mono text-mono text-muted uppercase">Your answer:</dt>
                    <dd className="font-bold text-ink">
                      {`${optionLetter(item.chosenIndex)} · ${chosenText}`}
                    </dd>
                  </div>

                  {!isRight ? (
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <dt className="font-mono text-mono text-muted uppercase">Right answer:</dt>
                      <dd className="font-bold text-ink">
                        {`${optionLetter(item.correctIndex)} · ${rightText}`}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {item.explanation ? (
                  <p className="max-w-prose text-small leading-relaxed text-muted">
                    {item.explanation}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
