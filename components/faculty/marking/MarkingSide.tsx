"use client";

import { useState } from "react";
import { cx } from "@/components/assignments/classes";
import { KeyHint } from "@/components/faculty/ui/KeyHint";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { Section } from "@/components/faculty/ui/Section";
import { Button } from "@/components/ui/button";
import type { MarkingStats } from "./state";

export type MarkingSideProps = {
  stats: MarkingStats;
  maxMarks: number | null;
  activeDivisionName: string | null;
  description: string;
  onFillRemaining: () => void;
  className?: string;
};

function formatAverage(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Sticky right-hand column on desktop (reordered above the table on phones without the Keys list):
 * live papers-left counter, segmented `MarkBar`, bulk fill button, class average, shortcut legend,
 * and collapsible assignment instructions.
 */
export function MarkingSide({
  stats,
  maxMarks,
  activeDivisionName,
  description,
  onFillRemaining,
  className,
}: MarkingSideProps) {
  const [expanded, setExpanded] = useState(false);

  const trimmedDescription = description.trim();
  const canToggleDescription =
    trimmedDescription.length > 140 || trimmedDescription.includes("\n");

  const fillLabel =
    stats.marked === 0
      ? `Mark all ${stats.left} as submitted`
      : `Mark the other ${stats.left} as submitted`;

  return (
    <aside
      className={cx(
        "grid gap-6 xl:sticky xl:top-6 xl:border-l xl:border-line xl:pl-10",
        className,
      )}
    >
      <div className="grid gap-4">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
              {stats.left}
            </span>
            {stats.total === 0 ? (
              <span className="text-small font-semibold text-muted">No students</span>
            ) : stats.left === 0 ? (
              <span className="inline-flex items-center gap-2 text-small font-bold text-ink before:size-2 before:rounded-full before:bg-lime">
                All marked
              </span>
            ) : (
              <span className="text-small font-semibold text-muted">
                {stats.left === 1 ? "paper left" : "papers left"}
              </span>
            )}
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

        {stats.left > 0 ? (
          <Button variant="ghost" size="wide" onClick={onFillRemaining}>
            {fillLabel}
          </Button>
        ) : null}

        {maxMarks !== null && stats.averageMarks !== null ? (
          <p className="border-t border-line pt-3 text-small font-bold text-ink tabular-nums">
            {`Average ${formatAverage(stats.averageMarks)} / ${maxMarks}`}
            <span className="ml-2 font-mono text-mono font-normal text-muted">
              {stats.marksCount === 1 ? "1 mark" : `${stats.marksCount} marks`}
            </span>
          </p>
        ) : null}
      </div>

      <Section title="Keys" className="hidden lg:grid">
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
      </Section>

      {trimmedDescription.length > 0 ? (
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
      ) : null}
    </aside>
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
