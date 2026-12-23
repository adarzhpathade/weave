"use client";

import { useState } from "react";
import { cx } from "@/components/assignments/classes";
import { KeyHint } from "@/components/faculty/ui/KeyHint";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { Section } from "@/components/faculty/ui/Section";
import type { MarkingStats } from "./state";

export type MarkingCompactSummaryProps = {
  stats: MarkingStats;
  activeDivisionName: string | null;
  onFillRemaining: () => void;
  className?: string;
};

export type MarkingSideProps = {
  stats: MarkingStats;
  maxMarks: number | null;
  activeDivisionName: string | null;
  description: string;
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

function AverageLine({ stats, maxMarks }: { stats: MarkingStats; maxMarks: number | null }) {
  if (maxMarks === null || stats.averageMarks === null) {
    return null;
  }
  return (
    <p className="border-t border-line pt-3 text-small font-bold text-ink tabular-nums">
      {`Average ${formatAverage(stats.averageMarks)} / ${maxMarks}`}
      <span className="ml-2 font-mono text-mono font-normal text-muted">
        {stats.marksCount === 1 ? "1 mark" : `${stats.marksCount} marks`}
      </span>
    </p>
  );
}

function KeysSection({
  maxMarks,
  columnsClassName = "grid-cols-2",
}: {
  maxMarks: number | null;
  columnsClassName?: string;
}) {
  return (
    <Section title="Keys" className="hidden lg:grid">
      <dl className={cx("grid gap-x-4 gap-y-2.5 text-hint", columnsClassName)}>
        <KeyRow keys={["/"]} label="Find" />
        <KeyRow keys={["↑", "↓"]} label="Move" />
        <KeyRow keys={["S"]} label="Submitted" />
        <KeyRow keys={["L"]} label="Late" />
        <KeyRow keys={["N"]} label="Not submitted" />
        {maxMarks !== null ? <KeyRow keys={["0–9"]} label="Marks" /> : null}
        <KeyRow keys={["Enter"]} label="Next paper" />
        <KeyRow keys={["Ctrl", "S"]} label="Save" />
      </dl>
    </Section>
  );
}

function InstructionsSection({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false);

  const trimmedDescription = description.trim();
  if (trimmedDescription.length === 0) {
    return null;
  }

  const canToggleDescription =
    trimmedDescription.length > 140 || trimmedDescription.includes("\n");

  return (
    <Section title="Instructions">
      <div className="grid justify-items-start gap-2">
        <p
          className={cx(
            "text-small break-words whitespace-pre-line text-muted",
            !expanded && "line-clamp-3",
          )}
        >
          {trimmedDescription}
        </p>
        {canToggleDescription ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="text-hint font-bold text-ink transition-opacity duration-fast hover:opacity-75"
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        ) : null}
      </div>
    </Section>
  );
}

/**
 * Compact summary strip shown above the Find box below `xl` (`< 1280px`):
 * one ~64px row at `md`+ (count · growing `MarkBar` · bulk fill button),
 * and two compact rows on phones (count + button, `MarkBar` underneath).
 */
export function MarkingCompactSummary({
  stats,
  activeDivisionName,
  onFillRemaining,
  className,
}: MarkingCompactSummaryProps) {
  const fillLabel = getFillLabel(stats);

  return (
    <div
      className={cx(
        "flex flex-col gap-2.5 border-y border-line py-2.5 md:flex-row md:items-center md:gap-5 xl:hidden",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 md:contents">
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

        {stats.left > 0 ? (
          <button
            type="button"
            onClick={onFillRemaining}
            className="inline-flex min-h-10 min-w-0 shrink items-center justify-center rounded-pill stroke-field border-line bg-transparent px-3.5 py-1.5 text-center text-hint leading-snug font-bold text-ink transition duration-fast ease-out select-none hover:border-ink active:scale-95 sm:text-small md:order-3 md:h-10 md:flex-none md:px-4 md:py-0 md:whitespace-nowrap"
          >
            {fillLabel}
          </button>
        ) : null}
      </div>

      <MarkBar
        submitted={stats.submitted}
        late={stats.late}
        notSubmitted={stats.notSubmitted}
        total={stats.total}
        legend
        className="md:order-2 md:min-w-0 md:flex-1"
      />
    </div>
  );
}

/**
 * Marking summary rendered once inside `FacultyPage`'s `side` slot:
 * at `xl`+, shows papers left, `MarkBar`, class average, keyboard shortcuts (2 columns),
 * and collapsible instructions inside the right sidebar; below `xl`, `FacultyPage` stacks it
 * after the table with papers left and `MarkBar` hidden (shown in `MarkingCompactSummary` above).
 */
export function MarkingSide({
  stats,
  maxMarks,
  activeDivisionName,
  description,
  className,
}: MarkingSideProps) {
  const hasAverage = maxMarks !== null && stats.averageMarks !== null;
  const hasDescription = description.trim().length > 0;
  const hasAlwaysVisibleContent = hasAverage || hasDescription;

  return (
    <div
      className={cx(
        hasAlwaysVisibleContent ? "grid gap-6" : "hidden gap-6 lg:grid",
        className,
      )}
    >
      <div className={cx("gap-4", hasAverage ? "grid" : "hidden xl:grid")}>
        <div className="hidden gap-4 xl:grid">
          <div className="grid gap-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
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

          <MarkBar
            submitted={stats.submitted}
            late={stats.late}
            notSubmitted={stats.notSubmitted}
            total={stats.total}
            legend
          />
        </div>

        <AverageLine stats={stats} maxMarks={maxMarks} />
      </div>

      <KeysSection
        maxMarks={maxMarks}
        columnsClassName="grid-cols-2 lg:grid-cols-4 xl:grid-cols-2"
      />
      <InstructionsSection description={description} />
    </div>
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
