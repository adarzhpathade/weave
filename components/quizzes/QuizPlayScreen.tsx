"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { cx } from "@/components/assignments/classes";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { useLeaveGuard } from "@/components/faculty/ui/useLeaveGuard";
import type { QuizPlayData, QuizResult } from "@/components/quizzes/types";
import { BackIcon } from "@/components/subjects/icons";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { startQuiz, submitQuiz } from "@/lib/actions/quizzes";
import { optionLetter } from "./format";
import { QuizResultView } from "./QuizResultView";

export type QuizPlayScreenProps = {
  quiz: QuizPlayData;
};

/**
 * Interactive single-question quiz runner (`/quizzes/[quizId]`) with full keyboard support
 * (1–4, A–D, Arrow keys in radiogroup, Enter to advance), leave confirmation once answers
 * are given, and in-place score + answer review after submission.
 */
export function QuizPlayScreen({ quiz }: QuizPlayScreenProps) {
  const router = useRouter();
  const questionId = useId();
  const total = quiz.questions.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Array<number | null>>(() => Array(total).fill(null));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);

  const [anotherBusy, setAnotherBusy] = useState(false);
  const [anotherError, setAnotherError] = useState<string | null>(null);

  const [pendingLeaveHref, setPendingLeaveHref] = useState<string | null>(null);
  const [confirmedLeave, setConfirmedLeave] = useState(false);

  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mountedRef = useRef(true);
  const questionRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const hasAnswers = answers.some((choice) => choice !== null);
  const guardActive = hasAnswers && result === null && !confirmedLeave;

  useLeaveGuard(guardActive, (href) => {
    setPendingLeaveHref(href);
  });

  useEffect(() => {
    if (!guardActive) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [guardActive]);

  const currentQuestion = quiz.questions[currentIndex] ?? null;
  const selectedAnswer = answers[currentIndex] ?? null;
  const isLast = currentIndex === total - 1;

  // Next/Back replaces the options, so move focus to the new question instead of losing it.
  function goToQuestion(index: number) {
    setCurrentIndex(index);
    requestAnimationFrame(() => questionRef.current?.focus({ preventScroll: true }));
  }

  const selectOption = useCallback(
    (optionIndex: number, moveFocus = false) => {
      if (submitting || result !== null || !currentQuestion) return;
      if (optionIndex < 0 || optionIndex >= currentQuestion.options.length) return;
      setSubmitError(null);
      setAnswers((prev) => prev.map((val, idx) => (idx === currentIndex ? optionIndex : val)));
      if (moveFocus) {
        optionRefs.current[optionIndex]?.focus({ preventScroll: true });
      }
    },
    [currentIndex, currentQuestion, result, submitting],
  );

  const handleSubmit = useCallback(async () => {
    if (submitting || result !== null) return;
    if (answers.some((choice) => choice === null)) return;

    const finalized = answers.map((choice) => choice ?? 0);
    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await submitQuiz({ quizId: quiz.id, answers: finalized });
      if (!mountedRef.current) return;

      if (!response.ok) {
        setSubmitError(response.error.message);
        setSubmitting(false);
        return;
      }

      setResult(response.data);
      setSubmitting(false);
    } catch {
      if (!mountedRef.current) return;
      setSubmitError("Couldn't submit your quiz right now. Your answers are still here — try again.");
      setSubmitting(false);
    }
  }, [answers, quiz.id, result, submitting]);

  const handleNextOrFinish = useCallback(() => {
    if (selectedAnswer === null || submitting || result !== null) return;
    if (isLast) {
      void handleSubmit();
      return;
    }
    goToQuestion(Math.min(total - 1, currentIndex + 1));
  }, [currentIndex, handleSubmit, isLast, result, selectedAnswer, submitting, total]);

  const handleAnotherQuiz = useCallback(async () => {
    if (anotherBusy) return;
    setAnotherBusy(true);
    setAnotherError(null);

    try {
      const response = await startQuiz({
        subjectId: quiz.subjectId,
        unitId: quiz.unitId,
        topicId: quiz.topicId,
        another: true,
      });
      if (!mountedRef.current) return;

      if (!response.ok) {
        setAnotherError(response.error.message);
        setAnotherBusy(false);
        return;
      }

      // All variants were taken already: the same quiz comes back, so start it over in place.
      if (response.data.quizId === quiz.id) {
        setAnswers(Array(total).fill(null));
        setCurrentIndex(0);
        setResult(null);
        setAnotherBusy(false);
        window.scrollTo({ top: 0 });
        return;
      }

      router.push(`/quizzes/${response.data.quizId}`);
    } catch {
      if (!mountedRef.current) return;
      setAnotherError("Couldn't make another quiz right now. Check your connection and try again.");
      setAnotherBusy(false);
    }
  }, [anotherBusy, quiz, router, total]);

  useEffect(() => {
    if (result !== null || !currentQuestion || pendingLeaveHref !== null) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]:not([inert])')) return;

      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.closest("[inert]")) return;
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
          return;
        }
      }

      const key = event.key;
      const optionCount = currentQuestion?.options.length ?? 0;

      if (key >= "1" && key <= "4") {
        const index = Number(key) - 1;
        if (index < optionCount) {
          event.preventDefault();
          const insideGroup =
            target instanceof HTMLElement && target.getAttribute("role") === "radio";
          selectOption(index, insideGroup);
        }
        return;
      }

      const lower = key.toLowerCase();
      if (lower >= "a" && lower <= "d") {
        const index = lower.charCodeAt(0) - 97;
        if (index < optionCount) {
          event.preventDefault();
          const insideGroup =
            target instanceof HTMLElement && target.getAttribute("role") === "radio";
          selectOption(index, insideGroup);
        }
        return;
      }

      if (key === "Enter" && selectedAnswer !== null && !submitting) {
        const isInteractiveOther =
          target instanceof HTMLElement &&
          (target.tagName === "A" ||
            (target.tagName === "BUTTON" && target.getAttribute("role") !== "radio"));
        if (!isInteractiveOther) {
          event.preventDefault();
          handleNextOrFinish();
        }
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [currentQuestion, handleNextOrFinish, pendingLeaveHref, result, selectOption, selectedAnswer, submitting]);

  if (result !== null) {
    return (
      <QuizResultView
        quiz={quiz}
        result={result}
        anotherBusy={anotherBusy}
        anotherError={anotherError}
        onAnotherQuiz={() => {
          void handleAnotherQuiz();
        }}
      />
    );
  }

  if (total === 0 || !currentQuestion) {
    return (
      <main className="mx-auto flex w-full max-w-column flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen">
        <EmptyState
          title="This quiz has no questions"
          body="Head back to Quizzes to start a fresh one."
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

  const scopeLabel = quiz.topicTitle ? `${quiz.unitTitle} · ${quiz.topicTitle}` : quiz.unitTitle;
  const progressPercent = Math.round(((currentIndex + 1) / total) * 100);
  const focusableIndex = selectedAnswer !== null ? selectedAnswer : 0;

  function handleOptionKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, optionIdx: number) {
    const count = currentQuestion?.options.length ?? 0;
    if (count === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      selectOption((optionIdx + 1) % count, true);
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      selectOption((optionIdx - 1 + count) % count, true);
    }
  }

  return (
    <>
      <main className="mx-auto flex w-full max-w-column flex-1 flex-col gap-6 px-4.5 pt-screen pb-screen">
        <header className="grid grid-cols-1 gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/quizzes"
                aria-label="Back to quizzes"
                className="grid size-10 flex-none place-items-center rounded-full border border-line bg-surface text-ink transition-transform duration-fast ease-out hover:border-ink active:scale-90"
              >
                <BackIcon className="size-5" />
              </Link>
              <ClassTag colorIndex={quiz.colorIndex} short={quiz.subjectShortName} />
              <span className="truncate font-mono text-mono text-muted">{scopeLabel}</span>
            </div>

            <span className="flex-none font-mono text-mono font-bold text-ink tabular-nums whitespace-nowrap">
              {`${currentIndex + 1} of ${total}`}
            </span>
          </div>

          <div aria-hidden="true" className="h-1 w-full overflow-hidden rounded-pill bg-line">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full rounded-pill bg-ink transition-[width] duration-base ease-out"
            />
          </div>
        </header>

        <section aria-labelledby={questionId} className="grid gap-5">
          <h1
            id={questionId}
            ref={questionRef}
            tabIndex={-1}
            className="outline-none font-display text-title leading-snug font-extrabold tracking-title text-ink sm:text-h2"
          >
            {currentQuestion.question}
          </h1>

          <div role="radiogroup" aria-labelledby={questionId} className="grid gap-2.5">
            {currentQuestion.options.map((optionText, optIdx) => {
              const selected = selectedAnswer === optIdx;
              const letter = optionLetter(optIdx);

              return (
                <button
                  key={`${currentIndex}-${optIdx}`}
                  ref={(node) => {
                    optionRefs.current[optIdx] = node;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={optIdx === focusableIndex ? 0 : -1}
                  disabled={submitting}
                  onClick={() => selectOption(optIdx)}
                  onKeyDown={(event) => handleOptionKeyDown(event, optIdx)}
                  className={cx(
                    "flex min-h-12 w-full items-center gap-3.5 rounded-md border px-4 py-3 text-left transition-colors duration-fast active:scale-99 disabled:pointer-events-none disabled:opacity-60",
                    selected
                      ? "stroke-field border-ink bg-surface text-ink"
                      : "border-line bg-surface text-ink hover:border-muted",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cx(
                      "grid size-7.5 flex-none place-items-center rounded-full border font-mono text-mono font-bold transition-colors duration-fast",
                      selected ? "border-ink bg-ink text-app" : "border-line bg-app text-muted",
                    )}
                  >
                    {letter}
                  </span>
                  <span className="min-w-0 flex-1 text-small leading-snug font-semibold break-words text-ink">
                    {optionText}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {submitError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"
          >
            <p className="flex items-center gap-2 text-fine font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing">
              {submitError}
            </p>
            <Button
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                void handleSubmit();
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        <footer className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <Button
            variant="ghost"
            disabled={currentIndex === 0 || submitting}
            onClick={() => goToQuestion(Math.max(0, currentIndex - 1))}
          >
            Back
          </Button>

          <Button
            variant="ink"
            disabled={selectedAnswer === null || submitting}
            aria-busy={submitting}
            onClick={handleNextOrFinish}
          >
            {submitting ? <SpinnerIcon className="size-4 animate-spin" /> : null}
            <span>{submitting ? "Checking…" : isLast ? "Finish" : "Next"}</span>
          </Button>
        </footer>
      </main>

      <ConfirmDialog
        open={pendingLeaveHref !== null}
        title="Leave this quiz?"
        body="Your answers haven't been submitted yet and won't be saved."
        confirmLabel="Leave quiz"
        cancelLabel="Keep going"
        tone="danger"
        onCancel={() => setPendingLeaveHref(null)}
        onConfirm={() => {
          const href = pendingLeaveHref;
          setPendingLeaveHref(null);
          if (href) {
            setConfirmedLeave(true);
            router.push(href);
          }
        }}
      />
    </>
  );
}
