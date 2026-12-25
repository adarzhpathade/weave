"use client";

import { useId } from "react";
import { cx } from "@/components/assignments/classes";
import type { MarkingStudent, MarkStatus } from "@/components/faculty/types";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { StatusPicker } from "@/components/faculty/ui/StatusPicker";
import { TextArea } from "@/components/faculty/ui/TextArea";
import { Button } from "@/components/ui/button";
import { getFillLabel, MarkingKeys } from "./MarkingSide";
import {
  getEffectiveRow,
  splitEnrollmentNo,
  type MarkingStats,
  type RowDraft,
} from "./state";

export type StudentPanelProps = {
  id: string;
  open: boolean;
  /** Student to show; the last active student stays here while the panel slides out. */
  student: MarkingStudent | null;
  draft: RowDraft | undefined;
  maxMarks: number | null;
  showDivision: boolean;
  description: string;
  stats: MarkingStats;
  hasPrevious: boolean;
  hasNext: boolean;
  returnFocusId?: string;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onFillRemaining: () => void;
  onStatusChange: (studentId: string, status: MarkStatus | null) => void;
  onMarksChange: (studentId: string, raw: string) => void;
  onRemarkChange: (studentId: string, remark: string) => void;
  onRemarkBlur: (studentId: string) => void;
};

/**
 * Non-modal (from `md` up) right-hand panel for the active student during marking.
 * Shares the exact same draft state and handlers as `MarkingRow`.
 */
export function StudentPanel({
  id,
  open,
  student,
  draft,
  maxMarks,
  showDivision,
  description,
  stats,
  hasPrevious,
  hasNext,
  returnFocusId,
  onClose,
  onPrevious,
  onNext,
  onFillRemaining,
  onStatusChange,
  onMarksChange,
  onRemarkChange,
  onRemarkBlur,
}: StudentPanelProps) {
  const eyebrow = student ? (
    <StudentEyebrow student={student} showDivision={showDivision} />
  ) : undefined;

  return (
    <SidePanel
      id={id}
      open={open}
      onClose={onClose}
      takeFocus={false}
      label="Student marking"
      contentKey={student?.studentId ?? ""}
      returnFocusId={returnFocusId}
      eyebrow={eyebrow}
      title={student?.fullName ?? ""}
      footer={
        student ? (
          <PanelFooter
            hasPrevious={hasPrevious}
            hasNext={hasNext}
            stats={stats}
            onPrevious={onPrevious}
            onNext={onNext}
            onFillRemaining={onFillRemaining}
          />
        ) : undefined
      }
    >
      {student ? (
        <PanelBody
          student={student}
          draft={draft}
          maxMarks={maxMarks}
          description={description}
          onStatusChange={onStatusChange}
          onMarksChange={onMarksChange}
          onRemarkChange={onRemarkChange}
          onRemarkBlur={onRemarkBlur}
        />
      ) : null}
    </SidePanel>
  );
}

function StudentEyebrow({
  student,
  showDivision,
}: {
  student: MarkingStudent;
  showDivision: boolean;
}) {
  const { prefix, suffix } = splitEnrollmentNo(student.enrollmentNo);

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 font-mono text-mono tabular-nums">
      <span>
        {prefix ? <span className="text-muted">{prefix}</span> : null}
        <span className="font-semibold text-ink">{suffix}</span>
      </span>
      {showDivision ? (
        <span className="tracking-status text-muted uppercase">
          {`· ${student.divisionName}`}
        </span>
      ) : null}
    </div>
  );
}

function PanelBody({
  student,
  draft,
  maxMarks,
  description,
  onStatusChange,
  onMarksChange,
  onRemarkChange,
  onRemarkBlur,
}: {
  student: MarkingStudent;
  draft: RowDraft | undefined;
  maxMarks: number | null;
  description: string;
  onStatusChange: (studentId: string, status: MarkStatus | null) => void;
  onMarksChange: (studentId: string, raw: string) => void;
  onRemarkChange: (studentId: string, remark: string) => void;
  onRemarkBlur: (studentId: string) => void;
}) {
  const marksInputId = useId();
  const marksErrorId = useId();
  const remarkInputId = useId();

  const effective = getEffectiveRow(student, draft, maxMarks);
  const isNotSubmitted = effective.status === "not_submitted";
  const isUnmarked = effective.status === null;
  const trimmedDescription = description.trim();

  return (
    <div className="grid gap-5">
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <span className="font-mono text-label tracking-label text-muted uppercase">
            Status
          </span>
          <StatusPicker
            value={effective.status}
            onChange={(nextStatus) => onStatusChange(student.studentId, nextStatus)}
            name={student.fullName}
            className="sm:w-full"
          />
        </div>

        {maxMarks !== null ? (
          <div className="grid gap-1.5">
            <label
              htmlFor={marksInputId}
              className="font-mono text-label tracking-label text-muted uppercase"
            >
              Marks
            </label>
            <div className="flex items-center gap-2">
              <input
                id={marksInputId}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                disabled={isNotSubmitted}
                value={isNotSubmitted ? "" : effective.marksText}
                onChange={(event) => onMarksChange(student.studentId, event.target.value)}
                aria-invalid={effective.marksError ? true : undefined}
                aria-describedby={effective.marksError ? marksErrorId : undefined}
                placeholder="—"
                className={cx(
                  "h-11 w-24 rounded-xs stroke-field px-3 text-right font-mono text-small font-bold tabular-nums transition-colors duration-fast outline-none placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-45 lg:h-10",
                  effective.marksError
                    ? "border-missing bg-app text-ink"
                    : "border-line bg-app text-ink focus:border-ink",
                )}
              />
              <span className="font-mono text-small whitespace-nowrap text-muted tabular-nums">
                {`/ ${maxMarks}`}
              </span>
            </div>
            {effective.marksError ? (
              <p
                id={marksErrorId}
                role="alert"
                className="font-mono text-mono-xs font-semibold text-missing"
              >
                {effective.marksError}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-1.5">
          <label
            htmlFor={remarkInputId}
            className="font-mono text-label tracking-label text-muted uppercase"
          >
            Remark
          </label>
          <TextArea
            id={remarkInputId}
            maxLength={300}
            disabled={isUnmarked}
            value={effective.remark}
            onChange={(event) => onRemarkChange(student.studentId, event.target.value)}
            onBlur={() => onRemarkBlur(student.studentId)}
            placeholder="Add a remark"
            className="disabled:cursor-not-allowed disabled:opacity-45"
          />
        </div>

        {effective.isDirty ? (
          <p className="flex items-center gap-2 text-hint font-semibold text-ink">
            <span aria-hidden="true" className="size-2 flex-none rounded-full bg-accent" />
            <span>Not saved yet</span>
          </p>
        ) : null}
      </div>

      <div className="grid gap-2 border-t border-line pt-4">
        <h3 className="text-row font-bold text-ink">Instructions</h3>
        <p className="text-small break-words whitespace-pre-line text-muted">
          {trimmedDescription || "No instructions"}
        </p>
      </div>

      <MarkingKeys maxMarks={maxMarks} />
    </div>
  );
}

function PanelFooter({
  hasPrevious,
  hasNext,
  stats,
  onPrevious,
  onNext,
  onFillRemaining,
}: {
  hasPrevious: boolean;
  hasNext: boolean;
  stats: MarkingStats;
  onPrevious: () => void;
  onNext: () => void;
  onFillRemaining: () => void;
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          disabled={!hasPrevious}
          onClick={onPrevious}
          className="h-11 flex-1 text-small lg:h-10"
        >
          Previous
        </Button>
        <Button
          variant="ghost"
          disabled={!hasNext}
          onClick={onNext}
          className="h-11 flex-1 text-small lg:h-10"
        >
          Next
        </Button>
      </div>
      {stats.left > 0 ? (
        <button
          type="button"
          onClick={onFillRemaining}
          className="inline-flex h-11 w-full items-center justify-center rounded-pill px-4 text-hint font-bold text-muted transition-colors duration-fast hover:bg-app hover:text-ink active:scale-95 lg:h-10"
        >
          {getFillLabel(stats)}
        </button>
      ) : null}
    </div>
  );
}
