"use client";

import { memo, useEffect, useId, useRef, type KeyboardEvent } from "react";
import { cx } from "@/components/assignments/classes";
import type { MarkingStudent, MarkStatus } from "@/components/faculty/types";
import { StatusPicker } from "@/components/faculty/ui/StatusPicker";
import { getEffectiveRow, splitEnrollmentNo, type RowDraft } from "./state";

export type RowHandle = {
  row: HTMLDivElement | null;
  marks: HTMLInputElement | null;
};

export type RowShortcutKey = "s" | "l" | "n" | "enter" | "up" | "down" | "escape" | "digit";

export type MarkingRowProps = {
  student: MarkingStudent;
  draft: RowDraft | undefined;
  maxMarks: number | null;
  showDivision: boolean;
  isActive: boolean;
  onActivate: (studentId: string) => void;
  onStatusChange: (studentId: string, status: MarkStatus | null) => void;
  onMarksChange: (studentId: string, raw: string) => void;
  onRemarkChange: (studentId: string, remark: string) => void;
  onRemarkBlur: (studentId: string) => void;
  onRowShortcut: (studentId: string, key: RowShortcutKey, digit?: string) => void;
  onMarksKeyDown: (studentId: string, event: KeyboardEvent<HTMLInputElement>) => void;
  onRemarkKeyDown: (studentId: string, event: KeyboardEvent<HTMLInputElement>) => void;
  registerHandles: (studentId: string, handle: RowHandle | null) => void;
};

function isTextField(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return true;
  }
  return target instanceof HTMLElement && target.isContentEditable;
}

/**
 * Memoised student row for fast keyboard marking across 60+ students.
 * Renders as 4 aligned columns at `@4xl`, 2 compact lines at `@2xl`, and stacked on phones.
 */
export const MarkingRow = memo(function MarkingRow({
  student,
  draft,
  maxMarks,
  showDivision,
  isActive,
  onActivate,
  onStatusChange,
  onMarksChange,
  onRemarkChange,
  onRemarkBlur,
  onRowShortcut,
  onMarksKeyDown,
  onRemarkKeyDown,
  registerHandles,
}: MarkingRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const marksRef = useRef<HTMLInputElement>(null);
  const marksErrorId = useId();

  useEffect(() => {
    registerHandles(student.studentId, {
      row: rowRef.current,
      marks: marksRef.current,
    });
    return () => {
      registerHandles(student.studentId, null);
    };
  }, [registerHandles, student.studentId, maxMarks]);

  const effective = getEffectiveRow(student, draft, maxMarks);
  const { prefix, suffix } = splitEnrollmentNo(student.enrollmentNo);
  const isNotSubmitted = effective.status === "not_submitted";
  const isUnmarked = effective.status === null;

  function handleFocus() {
    if (!isActive) {
      onActivate(student.studentId);
    }
  }

  function handleKeyDownCapture(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (isTextField(event.target)) return;

    if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      onRowShortcut(student.studentId, "up");
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      onRowShortcut(student.studentId, "down");
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onRowShortcut(student.studentId, "escape");
      return;
    }

    const lower = event.key.toLowerCase();
    if (lower === "s" || lower === "l" || lower === "n") {
      event.preventDefault();
      event.stopPropagation();
      onRowShortcut(student.studentId, lower);
      return;
    }

    if (event.key.length === 1 && event.key >= "0" && event.key <= "9") {
      if (maxMarks !== null && !isNotSubmitted) {
        event.preventDefault();
        event.stopPropagation();
        onRowShortcut(student.studentId, "digit", event.key);
      }
      return;
    }

    if (event.key === "Enter" && !isUnmarked) {
      event.preventDefault();
      event.stopPropagation();
      onRowShortcut(student.studentId, "enter");
    }
  }

  return (
    <div role="row" className="border-b border-line">
      <div
        ref={rowRef}
        tabIndex={isActive ? 0 : -1}
        data-active={isActive ? "true" : undefined}
        onFocus={handleFocus}
        onClick={handleFocus}
        onKeyDownCapture={handleKeyDownCapture}
        aria-label={`${student.fullName}, ${student.enrollmentNo}`}
        className={cx(
          "flex min-h-15 w-full items-center rounded-sm px-3 py-2.5 text-ink transition-colors duration-fast",
          isActive ? "bg-surface" : "hover:bg-surface",
        )}
      >
        <div className="grid min-w-0 flex-1 grid-cols-1 items-center gap-x-4 gap-y-2.5 @4xl:grid-cols-marking">
          <div className="flex flex-col gap-2.5 @2xl:flex-row @2xl:items-center @2xl:justify-between @4xl:contents">
            <div role="cell" className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                {effective.isDirty ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="size-2 flex-none rounded-full bg-accent"
                    />
                    <span className="sr-only">not saved</span>
                  </>
                ) : null}
                <span
                  title={student.fullName}
                  className="truncate text-row font-bold text-ink"
                >
                  {student.fullName}
                </span>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-mono tabular-nums">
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
            </div>

            <div role="cell" className="min-w-0 flex-none">
              <StatusPicker
                value={effective.status}
                onChange={(nextStatus) => onStatusChange(student.studentId, nextStatus)}
                name={student.fullName}
              />
            </div>
          </div>

          <div
            className={cx(
              "flex items-start gap-3",
              maxMarks !== null ? "@4xl:contents" : "@4xl:col-span-2",
            )}
          >
            {maxMarks !== null ? (
              <div role="cell" className="w-28 flex-none">
                <div className="flex items-center gap-1.5">
                  <input
                    ref={marksRef}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={isNotSubmitted}
                    value={isNotSubmitted ? "" : effective.marksText}
                    onChange={(event) => onMarksChange(student.studentId, event.target.value)}
                    onKeyDown={(event) => onMarksKeyDown(student.studentId, event)}
                    aria-label={`Marks for ${student.fullName}, out of ${maxMarks}`}
                    aria-invalid={effective.marksError ? true : undefined}
                    aria-describedby={effective.marksError ? marksErrorId : undefined}
                    placeholder="—"
                    className={cx(
                      "h-9 w-16 rounded-xs border px-2.5 text-right font-mono text-small font-bold tabular-nums transition-colors duration-fast outline-none placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-45",
                      effective.marksError
                        ? "border-missing bg-app text-ink"
                        : "border-line bg-app text-ink focus:border-ink",
                    )}
                  />
                  <span className="font-mono text-mono whitespace-nowrap text-muted tabular-nums">
                    {`/ ${maxMarks}`}
                  </span>
                </div>
                {effective.marksError ? (
                  <p
                    id={marksErrorId}
                    role="alert"
                    className="mt-1 font-mono text-mono-xs font-semibold text-missing"
                  >
                    {effective.marksError}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div role="cell" className="min-w-0 flex-1">
              <input
                type="text"
                autoComplete="off"
                maxLength={300}
                disabled={isUnmarked}
                value={effective.remark}
                onChange={(event) => onRemarkChange(student.studentId, event.target.value)}
                onBlur={() => onRemarkBlur(student.studentId)}
                onKeyDown={(event) => onRemarkKeyDown(student.studentId, event)}
                aria-label={`Remark for ${student.fullName}`}
                placeholder="Add a remark"
                className="h-9 w-full min-w-0 rounded-xs border border-transparent bg-transparent px-2.5 text-small text-ink transition-colors duration-fast outline-none placeholder:text-muted hover:border-line focus:border-ink focus:bg-app disabled:cursor-not-allowed disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
