"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { SubjectDot } from "@/components/faculty/ui/ClassTag";
import type {
  QuizScope,
  QuizSubjectBlock,
  QuizUnitRow,
  QuizzesPageData,
} from "@/components/quizzes/types";
import { step, subjectBg } from "@/components/subjects/format";
import { SpinnerIcon } from "@/components/ui/icons";
import { startQuiz } from "@/lib/actions/quizzes";
import { formatAttempts, formatScoreStatus, quizScopeKey, unitButtonId } from "./format";
import { QuizUnitPanel, ScoreStatusLabel, type RowQuizError } from "./QuizUnitPanel";

const UNIT_PANEL_ID = "quiz-unit-panel";

type LiveMessage = {
  seq: number;
  text: string;
};

export type QuizzesScreenProps = {
  data: QuizzesPageData;
  initialSubjectId: string | null;
};

/**
 * Student Quizzes screen (`/quizzes`): full-width typographic layout with subject chips,
 * hairline unit rows showing best score + attempts, inline quiz generation state, and a
 * right `SidePanel` for topic-level quizzes.
 */
export function QuizzesScreen({ data, initialSubjectId }: QuizzesScreenProps) {
  const router = useRouter();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(initialSubjectId);
  const [openSelection, setOpenSelection] = useState<{ subjectId: string; unitId: string } | null>(
    null,
  );
  const [startingKey, setStartingKey] = useState<string | null>(null);
  const [rowError, setRowError] = useState<RowQuizError | null>(null);
  const [liveMessage, setLiveMessage] = useState<LiveMessage | null>(null);

  const mountedRef = useRef(true);
  const liveSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  function announce(text: string) {
    liveSeqRef.current += 1;
    setLiveMessage({ seq: liveSeqRef.current, text });
  }

  const remaining = Math.max(0, data.usage.limit - data.usage.used);

  const visibleSubjects = useMemo(
    () =>
      selectedSubjectId
        ? data.subjects.filter((subject) => subject.id === selectedSubjectId)
        : data.subjects,
    [data.subjects, selectedSubjectId],
  );

  const activeSelection = useMemo(() => {
    if (!openSelection) return null;
    const subject = data.subjects.find((s) => s.id === openSelection.subjectId) ?? null;
    const unit = subject?.units.find((u) => u.id === openSelection.unitId) ?? null;
    if (!subject || !unit) return null;
    return { subject, unit };
  }, [data.subjects, openSelection]);

  const [shownSelection, setShownSelection] = useState<{
    subject: QuizSubjectBlock;
    unit: QuizUnitRow;
  } | null>(activeSelection);

  if (activeSelection !== null && activeSelection !== shownSelection) {
    setShownSelection(activeSelection);
  }

  function handleSelectSubject(nextId: string | null) {
    setSelectedSubjectId(nextId);
    const url = new URL(window.location.href);
    if (nextId) {
      url.searchParams.set("subject", nextId);
    } else {
      url.searchParams.delete("subject");
    }
    window.history.replaceState(null, "", url);
  }

  const handleClosePanel = useCallback(() => {
    setOpenSelection(null);
  }, []);

  const handleStartQuiz = useCallback(
    async (scope: QuizScope, label: string) => {
      if (startingKey !== null) return;
      const scopeKey = quizScopeKey(scope);
      setRowError(null);
      setStartingKey(scopeKey);
      announce(`Making your quiz for ${label}. This can take a few seconds.`);

      try {
        const result = await startQuiz(scope);
        if (!mountedRef.current) return;

        if (!result.ok) {
          setRowError({ scopeKey, unitId: scope.unitId, message: result.error.message });
          announce(result.error.message);
          setStartingKey(null);
          return;
        }

        announce("Quiz ready. Opening quiz.");
        router.push(`/quizzes/${result.data.quizId}`);
      } catch {
        if (!mountedRef.current) return;
        const message = "Couldn't make your quiz right now. Check your connection and try again.";
        setRowError({ scopeKey, unitId: scope.unitId, message });
        announce(message);
        setStartingKey(null);
      }
    },
    [router, startingKey],
  );

  return (
    <>
      <main className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12">
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {liveMessage ? <span key={liveMessage.seq}>{liveMessage.text}</span> : null}
        </div>

        <header style={step(0)} className="stagger grid animate-fade-up gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-label tracking-label text-muted uppercase tabular-nums">
              {`${remaining} of ${data.usage.limit} new quizzes left today`}
            </span>
          </div>

          <h1 className="font-display text-screen-title font-black tracking-display text-ink">
            Quizzes
          </h1>

          <p className="max-w-prose text-small text-muted">
            A topic counts as covered when you have a note and score at least 50% on its quiz, if
            you took one.
          </p>

          {!data.configured ? (
            <p className="inline-flex items-center gap-2 text-small font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-late">
              New quizzes aren&apos;t set up yet
            </p>
          ) : null}
        </header>

        {data.subjects.length === 0 ? (
          <EmptyState
            title="No subjects yet"
            body="Your semester subjects appear here once your department sets up the plan."
          />
        ) : (
          <>
            <div
              style={step(1)}
              className="stagger flex animate-fade-up items-center border-y border-line py-3"
            >
              <div
                role="group"
                aria-label="Filter quizzes by subject"
                className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap"
              >
                <button
                  type="button"
                  aria-pressed={selectedSubjectId === null}
                  onClick={() => handleSelectSubject(null)}
                  className={cx(
                    "inline-flex h-8.5 flex-none items-center gap-1.75 rounded-pill border px-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast active:scale-96",
                    selectedSubjectId === null
                      ? "border-ink bg-surface text-ink"
                      : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
                  )}
                >
                  {selectedSubjectId === null ? (
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" />
                  ) : null}
                  <span>All</span>
                </button>

                {data.subjects.map((subject) => {
                  const pressed = selectedSubjectId === subject.id;
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => handleSelectSubject(pressed ? null : subject.id)}
                      className={cx(
                        "inline-flex h-8.5 flex-none items-center gap-1.5 rounded-pill border px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-96",
                        pressed
                          ? `border-transparent text-on-sub ${subjectBg(subject.colorIndex)}`
                          : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
                      )}
                    >
                      {!pressed ? <SubjectDot colorIndex={subject.colorIndex} className="size-2" /> : null}
                      <span>{subject.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={step(2)} className="stagger grid animate-fade-up gap-8">
              {visibleSubjects.map((subject) => (
                <section
                  key={subject.id}
                  aria-labelledby={`quiz-subject-${subject.id}`}
                  className="grid min-w-0"
                >
                  <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SubjectDot colorIndex={subject.colorIndex} />
                      <h2
                        id={`quiz-subject-${subject.id}`}
                        className="truncate font-display text-title font-black tracking-title text-ink"
                      >
                        {subject.name}
                      </h2>
                    </div>
                    <span className="flex-none font-mono text-mono-xs tracking-status text-muted uppercase tabular-nums">
                      {`${subject.shortName} · ${subject.units.length} ${subject.units.length === 1 ? "unit" : "units"}`}
                    </span>
                  </div>

                  {subject.units.length === 0 ? (
                    <p className="border-b border-line py-4 text-small text-muted">
                      Units not added yet.
                    </p>
                  ) : (
                    <ul className="grid">
                      {subject.units.map((unit) => {
                        const unitScope: QuizScope = {
                          subjectId: subject.id,
                          unitId: unit.id,
                          topicId: null,
                        };
                        const unitScopeKey = quizScopeKey(unitScope);
                        const isThisStarting = startingKey === unitScopeKey;
                        const isPanelOpen =
                          activeSelection?.subject.id === subject.id &&
                          activeSelection?.unit.id === unit.id;
                        const scoreStatus = formatScoreStatus(unit.bestScore);
                        const unitRowError =
                          rowError &&
                          rowError.unitId === unit.id &&
                          (rowError.scopeKey === unitScopeKey || !isPanelOpen)
                            ? rowError.message
                            : null;

                        return (
                          <li key={unit.id} className="border-b border-line">
                            <div
                              className={cx(
                                "group relative flex flex-col gap-3 rounded-sm px-2 py-4 transition-colors duration-fast hover:bg-surface focus-within:bg-surface sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-3",
                                isPanelOpen && "bg-surface",
                              )}
                            >
                              <div className="grid min-w-0 flex-1 gap-1.5">
                                <h3 className="text-lead font-extrabold tracking-row break-words text-ink">
                                  <button
                                    type="button"
                                    id={unitButtonId(unit.id)}
                                    data-panel-trigger
                                    aria-expanded={isPanelOpen}
                                    aria-controls={UNIT_PANEL_ID}
                                    onClick={() =>
                                      setOpenSelection((current) =>
                                        current?.unitId === unit.id
                                          ? null
                                          : { subjectId: subject.id, unitId: unit.id },
                                      )
                                    }
                                    className="rounded-xs text-left after:absolute after:inset-0 after:z-1 after:rounded-sm"
                                  >
                                    <span className="mr-2 font-mono text-mono font-semibold text-muted tabular-nums">
                                      {`${unit.order} ·`}
                                    </span>
                                    <span>{unit.title}</span>
                                  </button>
                                </h3>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                  <ScoreStatusLabel label={scoreStatus.label} tone={scoreStatus.tone} />
                                  {unit.attempts > 0 ? (
                                    <span className="font-mono text-mono text-muted tabular-nums">
                                      {formatAttempts(unit.attempts)}
                                    </span>
                                  ) : null}
                                  <span className="font-mono text-mono text-muted tabular-nums">
                                    {unit.topics.length === 1
                                      ? "1 topic"
                                      : `${unit.topics.length} topics`}
                                  </span>
                                </div>

                                {unitRowError ? (
                                  <p
                                    role="alert"
                                    className="relative z-10 flex items-center gap-2 pt-1 text-fine font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
                                  >
                                    {unitRowError}
                                  </p>
                                ) : null}
                              </div>

                              <div className="relative z-10 flex flex-none items-center">
                                {unit.hasMaterial ? (
                                  <button
                                    type="button"
                                    disabled={startingKey !== null}
                                    aria-busy={isThisStarting}
                                    aria-label={
                                      isThisStarting
                                        ? `Making quiz for ${unit.title}`
                                        : unit.attempts > 0
                                          ? `Try ${unit.title} quiz again`
                                          : `Start ${unit.title} quiz`
                                    }
                                    onClick={() =>
                                      handleStartQuiz(unitScope, `${unit.order} · ${unit.title}`)
                                    }
                                    className={cx(
                                      "inline-flex h-10 items-center justify-center gap-2 rounded-pill border px-4.5 text-small font-bold whitespace-nowrap transition-colors duration-fast active:scale-95 disabled:pointer-events-none disabled:opacity-50",
                                      isThisStarting || unit.attempts === 0
                                        ? "border-transparent bg-ink text-app"
                                        : "border-line bg-app text-ink hover:border-ink hover:bg-surface",
                                    )}
                                  >
                                    {isThisStarting ? (
                                      <SpinnerIcon className="size-4 animate-spin" />
                                    ) : null}
                                    <span>
                                      {isThisStarting
                                        ? "Making your quiz…"
                                        : unit.attempts > 0
                                          ? "Try again"
                                          : "Start quiz"}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="text-small text-muted">No material yet</span>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
      </main>

      <QuizUnitPanel
        id={UNIT_PANEL_ID}
        open={activeSelection !== null}
        subject={shownSelection?.subject ?? null}
        unit={shownSelection?.unit ?? null}
        startingKey={startingKey}
        rowError={rowError}
        onClose={handleClosePanel}
        onStartQuiz={handleStartQuiz}
      />
    </>
  );
}
