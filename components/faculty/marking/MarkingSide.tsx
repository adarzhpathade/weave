"use client";

import { useParams } from "next/navigation";
import { useId, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { ExportCsvButton } from "@/components/faculty/export/ExportCsvButton";
import { KeyHint } from "@/components/faculty/ui/KeyHint";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import type { MarkingStats } from "./state";

export type MarkingCompactSummaryProps = {
  assignmentId?: string;
  stats: MarkingStats;
  maxMarks: number | null;
  activeDivisionName: string | null;
  onFillRemaining: () => void;
  className?: string;
};

function formatAverage(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Label for the bulk "Mark remaining as submitted" action. */
export function getFillLabel(stats: MarkingStats): string {
  return stats.marked === 0
    ? `Mark all ${stats.left} as submitted`
    : `Mark the other ${stats.left} as submitted`;
}

function PapersLeftLabel({ stats }: { stats: MarkingStats }) {
  if (stats.total === 0) {
    return <span className="text-small font-semibold text-muted">No students</span>;
  }
  if (stats.left === 0) {
    return (
      <span className="inline-flex items-center gap-2 text-small font-bold text-ink before:size-2 before:rounded-full before:bg-lime">
        All marked
      </span>
    );
  }
  return (
    <span className="text-small font-semibold text-muted">
      {stats.left === 1 ? "paper left" : "papers left"}
    </span>
  );
}

/**
 * Keyboard shortcut reference list shown inside `StudentPanel` from `md` up.
 */
export function MarkingKeys({
  maxMarks,
  className,
}: {
  maxMarks: number | null;
  className?: string;
}) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={cx("hidden gap-3 border-t border-line pt-4 md:grid", className)}
    >
      <h3 id={headingId} className="text-row font-bold text-ink">
        Keys
      </h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-hint">
        <KeyRow keys={["/"]} label="Find" />
        <KeyRow keys={["↑", "↓"]} label="Move" />
        <KeyRow keys={["S"]} label="Submitted" />
        <KeyRow keys={["L"]} label="Late" />
        <KeyRow keys={["N"]} label="Not submitted" />
        {maxMarks !== null ? <KeyRow keys={["0–9"]} label="Marks" /> : null}
        <KeyRow keys={["Enter"]} label="Next paper" />
        <KeyRow keys={["Ctrl", "S"]} label="Save" />
      </dl>
    </section>
  );
}

/**
 * Summary strip shown above the Find box at every width:
 * one compact row from `md` up (papers left · growing `MarkBar` · average · bulk fill button),
 * and stacked compact rows on phones.
 */
export function MarkingCompactSummary({
  assignmentId,
  stats,
  maxMarks,
  activeDivisionName,
  onFillRemaining,
  className,
}: MarkingCompactSummaryProps) {
  const params = useParams<{ assignmentId?: string }>();
  const resolvedAssignmentId = assignmentId ?? params.assignmentId;
  const [exportError, setExportError] = useState<string | null>(null);
  const fillLabel = getFillLabel(stats);
  const hasAverage = maxMarks !== null && stats.averageMarks !== null;

  return (
    <>
      <div
        className={cx(
          "flex flex-col gap-2.5 border-y border-line py-2.5 md:flex-row md:items-center md:gap-4 lg:gap-5",
          className,
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 md:contents">
          <div className="flex flex-none flex-col justify-center md:order-1">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-stat font-extrabold tracking-display text-ink tabular-nums">
                {stats.left}
              </span>
              <PapersLeftLabel stats={stats} />
            </div>
            {activeDivisionName ? (
              <span className="font-mono text-mono tracking-label text-muted uppercase">
                {`Showing ${activeDivisionName}`}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 md:order-4 md:flex-none">
            {stats.left > 0 ? (
              <button
                type="button"
                onClick={onFillRemaining}
                className="inline-flex min-h-11 min-w-0 shrink items-center justify-center rounded-pill stroke-field border-line bg-transparent px-3.5 py-1.5 text-center text-hint leading-snug font-bold text-ink transition duration-fast ease-out select-none hover:border-ink active:scale-95 sm:text-small md:flex-none md:px-4 md:py-0 md:whitespace-nowrap lg:h-10 lg:min-h-10"
              >
                {fillLabel}
              </button>
            ) : null}
            {resolvedAssignmentId ? (
              <ExportCsvButton
                key={resolvedAssignmentId}
                target={{ kind: "assignment", assignmentId: resolvedAssignmentId }}
                onError={setExportError}
              />
            ) : null}
          </div>
        </div>

        <MarkBar
          submitted={stats.submitted}
          late={stats.late}
          notSubmitted={stats.notSubmitted}
          total={stats.total}
          legend
          className="md:order-2 md:min-w-0 md:flex-1"
        />

        {hasAverage && stats.averageMarks !== null ? (
          <div className="flex flex-none items-baseline gap-2 md:order-3 md:flex-col md:gap-0 md:border-l md:border-line md:pl-4 lg:pl-5">
            <span className="text-small font-bold whitespace-nowrap text-ink tabular-nums">
              {`Average ${formatAverage(stats.averageMarks)} / ${maxMarks}`}
            </span>
            <span className="font-mono text-mono whitespace-nowrap text-muted tabular-nums">
              {stats.marksCount === 1 ? "1 mark" : `${stats.marksCount} marks`}
            </span>
          </div>
        ) : null}
      </div>
      {exportError ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
        >
          {exportError}
        </p>
      ) : null}
    </>
  );
}

function KeyRow({ keys, label }: { keys: readonly string[]; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="flex flex-none items-center gap-1">
        {keys.map((key) => (
          <KeyHint key={key}>{key}</KeyHint>
        ))}
      </dt>
      <dd className="truncate font-medium text-muted">{label}</dd>
    </div>
  );
}
