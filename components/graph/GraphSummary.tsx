"use client";

import Link from "next/link";
import type { JSX } from "react";
import { ArrowIcon } from "@/components/ui/icons";
import type { GraphProgress } from "./progress";
import type { GraphData } from "./types";
import { cx } from "./utils";

/** Subject chips for switching between visible subjects in the semester. */
export function SubjectChips({ data }: { data: GraphData }): JSX.Element | null {
  if (data.subjects.length < 2) return null;
  return (
    <nav
      aria-label="Subjects"
      className="-mx-4.5 no-scrollbar flex gap-2 overflow-x-auto px-4.5 md:mx-0 md:flex-wrap md:px-0"
    >
      {data.subjects.map((subject) => {
        const current = subject.id === data.subject.id;
        return (
          <Link
            key={subject.id}
            href={`/graph?subject=${encodeURIComponent(subject.id)}`}
            aria-current={current ? "page" : undefined}
            title={subject.name}
            scroll={false}
            className={cx(
              "inline-flex h-8.5 flex-none items-center gap-1.75 rounded-pill border px-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast",
              current
                ? "border-ink bg-surface text-ink before:size-1.5 before:rounded-full before:bg-ink"
                : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
            )}
          >
            {subject.shortName}
          </Link>
        );
      })}
    </nav>
  );
}

/** Tablet and desktop summary strip above the graph. */
export function GraphSummaryStrip({
  data,
  progress,
}: {
  data: GraphData;
  progress: GraphProgress;
}): JSX.Element {
  return (
    <section
      aria-label={`${data.subject.name} progress`}
      className="hidden gap-3 rounded-lg border border-line bg-surface p-5 md:grid"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <b className="font-display text-stat font-extrabold tracking-title tabular-nums">
            {`${progress.subjectPercent}%`}
          </b>
          <span aria-hidden="true" className="text-small font-bold text-muted">
            ·
          </span>
          <span className="font-mono text-mono tracking-status text-muted uppercase">
            {progress.subjectStatusLabel}
          </span>
          <span className="text-hint font-semibold text-muted tabular-nums">
            {`${progress.coveredTopics} of ${progress.totalTopics} topics covered`}
          </span>
        </div>

        {progress.nextTopic ? (
          <Link
            href={`/notes/new?topic=${encodeURIComponent(progress.nextTopic.id)}`}
            className="group inline-flex max-w-full min-w-0 items-center gap-2 rounded-pill border border-line bg-app px-3.5 py-2 text-small font-bold text-ink transition-colors duration-fast hover:border-ink"
          >
            <span className="truncate">{`Next up: ${progress.nextTopic.title}`}</span>
            <ArrowIcon className="size-3.5 flex-none text-muted transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
          </Link>
        ) : null}
      </div>

      <div className="h-2 w-full overflow-hidden rounded-pill bg-line" aria-hidden="true">
        <div
          className="h-full origin-left animate-grow rounded-pill bg-lime"
          style={{ width: `${progress.subjectPercent}%` }}
        />
      </div>
    </section>
  );
}
