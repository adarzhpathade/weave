"use client";

import { cx } from "@/components/assignments/classes";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import type { QuizScope, QuizSubjectBlock, QuizUnitRow } from "@/components/quizzes/types";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { formatAttempts, formatScoreStatus, quizScopeKey, unitButtonId } from "./format";

export type RowQuizError = {
  scopeKey: string;
  unitId: string;
  message: string;
};

export type QuizUnitPanelProps = {
  id: string;
  open: boolean;
  subject: QuizSubjectBlock | null;
  unit: QuizUnitRow | null;
  startingKey: string | null;
  rowError: RowQuizError | null;
  onClose: () => void;
  onStartQuiz: (scope: QuizScope, label: string) => void;
};

/** Right-hand drawer showing a unit's topics, each topic's best score, and its Start action. */
export function QuizUnitPanel({
  id,
  open,
  subject,
  unit,
  startingKey,
  rowError,
  onClose,
  onStartQuiz,
}: QuizUnitPanelProps) {
  const unitScope: QuizScope | null =
    subject && unit ? { subjectId: subject.id, unitId: unit.id, topicId: null } : null;
  const unitKey = unitScope ? quizScopeKey(unitScope) : "";
  const isUnitStarting = startingKey === unitKey && unitKey !== "";
  const anyStarting = startingKey !== null;
  const unitError = rowError && rowError.scopeKey === unitKey ? rowError.message : null;

  return (
    <SidePanel
      id={id}
      open={open}
      onClose={onClose}
      label={unit ? `${unit.title} topics` : "Unit topics"}
      title={unit?.title ?? ""}
      eyebrow={
        subject && unit ? (
          <div className="flex flex-wrap items-center gap-2">
            <ClassTag colorIndex={subject.colorIndex} short={subject.shortName} />
            <span className="font-mono text-mono tracking-status text-muted uppercase">
              {`Unit ${unit.order}`}
            </span>
          </div>
        ) : undefined
      }
      contentKey={unit?.id ?? ""}
      returnFocusId={unit ? unitButtonId(unit.id) : undefined}
      footer={
        subject && unit ? (
          unit.hasMaterial && unitScope ? (
            <div className="grid w-full gap-2">
              <Button
                variant="ink"
                size="wide"
                disabled={anyStarting}
                aria-busy={isUnitStarting}
                onClick={() => onStartQuiz(unitScope, `${unit.order} · ${unit.title}`)}
              >
                {isUnitStarting ? <SpinnerIcon className="size-4 animate-spin" /> : null}
                <span>
                  {isUnitStarting
                    ? "Making your quiz…"
                    : unit.attempts > 0
                      ? "Try unit quiz again"
                      : "Start unit quiz"}
                </span>
              </Button>
              {unitError ? (
                <p
                  role="alert"
                  className="flex items-center gap-2 text-fine font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
                >
                  {unitError}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-small text-muted">No material yet for this unit.</p>
          )
        ) : undefined
      }
    >
      {subject && unit ? (
        <PanelBody
          subject={subject}
          unit={unit}
          startingKey={startingKey}
          rowError={rowError}
          onStartQuiz={onStartQuiz}
        />
      ) : null}
    </SidePanel>
  );
}

function PanelBody({
  subject,
  unit,
  startingKey,
  rowError,
  onStartQuiz,
}: {
  subject: QuizSubjectBlock;
  unit: QuizUnitRow;
  startingKey: string | null;
  rowError: RowQuizError | null;
  onStartQuiz: (scope: QuizScope, label: string) => void;
}) {
  const unitScore = formatScoreStatus(unit.bestScore);
  const anyStarting = startingKey !== null;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ScoreStatusLabel label={unitScore.label} tone={unitScore.tone} />
        <span className="font-mono text-mono text-muted tabular-nums">
          {unit.attempts > 0 ? formatAttempts(unit.attempts) : "No attempts yet"}
        </span>
      </div>

      <div className="grid gap-2 border-t border-line pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-mono text-label tracking-label text-muted uppercase">Topics</h3>
          <span className="font-mono text-mono-xs text-muted tabular-nums">
            {unit.topics.length}
          </span>
        </div>

        {unit.topics.length === 0 ? (
          <p className="py-3 text-small text-muted">No topics added to this unit yet.</p>
        ) : (
          <ul className="grid divide-y divide-line border-t border-line">
            {unit.topics.map((topic) => {
              const scope: QuizScope = {
                subjectId: subject.id,
                unitId: unit.id,
                topicId: topic.id,
              };
              const scopeKey = quizScopeKey(scope);
              const isStarting = startingKey === scopeKey;
              const status = formatScoreStatus(topic.bestScore);
              const topicError =
                rowError && rowError.scopeKey === scopeKey ? rowError.message : null;

              return (
                <li key={topic.id} className="grid gap-2 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="grid min-w-0 flex-1 gap-1">
                      <span className="text-small font-bold break-words text-ink">
                        {topic.title}
                      </span>
                      <ScoreStatusLabel label={status.label} tone={status.tone} />
                    </div>

                    {unit.hasMaterial ? (
                      <button
                        type="button"
                        disabled={anyStarting}
                        aria-busy={isStarting}
                        aria-label={
                          isStarting ? `Making quiz for ${topic.title}` : `Start quiz for ${topic.title}`
                        }
                        onClick={() => onStartQuiz(scope, topic.title)}
                        className={cx(
                          "inline-flex h-9 flex-none items-center justify-center gap-1.5 rounded-pill border px-3.5 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-95 disabled:pointer-events-none disabled:opacity-50",
                          isStarting
                            ? "border-ink bg-ink text-app"
                            : "border-line bg-app text-ink hover:border-ink hover:bg-surface",
                        )}
                      >
                        {isStarting ? <SpinnerIcon className="size-3.5 animate-spin" /> : null}
                        <span>{isStarting ? "Making your quiz…" : "Start"}</span>
                      </button>
                    ) : (
                      <span className="flex-none text-hint text-muted">No material yet</span>
                    )}
                  </div>

                  {topicError ? (
                    <p
                      role="alert"
                      className="flex items-center gap-2 text-fine font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
                    >
                      {topicError}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ScoreStatusLabel({
  label,
  tone,
}: {
  label: string;
  tone: "passed" | "retry" | "none";
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.75 font-mono text-mono tabular-nums",
        tone === "none" ? "text-muted" : "font-semibold text-ink",
      )}
    >
      {tone === "passed" ? (
        <span aria-hidden="true" className="size-2 flex-none rounded-full bg-lime" />
      ) : tone === "retry" ? (
        <span aria-hidden="true" className="size-2 flex-none rounded-full bg-late" />
      ) : null}
      <span>{label}</span>
    </span>
  );
}
