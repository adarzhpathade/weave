"use client";

import Link from "next/link";
import type { JSX } from "react";
import { ArrowIcon } from "@/components/ui/icons";
import { ModeToggle, WhatsLeftToggle, type Mode } from "./GraphShared";
import { SubjectChips } from "./GraphSummary";
import type { GraphProgress } from "./progress";
import type { GraphData } from "./types";

type GraphHeaderProps = {
  data: GraphData;
  progress: GraphProgress;
  mode: Mode;
  whatsLeft: boolean;
  onModeChange: (mode: Mode) => void;
  onToggleWhatsLeft: () => void;
};

/** Slim tablet/desktop header above the pan/zoom canvas (one row on lg, wraps cleanly on md). */
export function GraphHeader({
  data,
  progress,
  mode,
  whatsLeft,
  onModeChange,
  onToggleWhatsLeft,
}: GraphHeaderProps): JSX.Element {
  return (
    <header className="hidden flex-none flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-2.5 md:flex lg:flex-nowrap lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex min-w-0 max-w-gtitle shrink items-baseline gap-2">
          <span className="flex-none font-mono text-label tracking-label text-muted uppercase">
            Graph
          </span>
          <h1
            title={data.subject.name}
            className="truncate font-display text-title font-extrabold tracking-title text-ink"
          >
            {data.subject.name}
          </h1>
        </div>
        <SubjectChips data={data} variant="header" />
      </div>

      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-3.5 gap-y-2 lg:flex-nowrap">
        <div className="flex flex-none items-center gap-2 whitespace-nowrap">
          <span className="flex items-baseline gap-1.5">
            <b className="text-small font-extrabold tracking-snug text-ink tabular-nums">
              {`${progress.subjectPercent}%`}
            </b>
            <span aria-hidden="true" className="text-hint font-bold text-muted">
              ·
            </span>
            <span className="font-mono text-mono tracking-status text-muted uppercase">
              {progress.subjectStatusLabel}
            </span>
          </span>
          <span aria-hidden="true" className="text-hint font-bold text-muted">
            ·
          </span>
          <span className="text-hint font-semibold text-muted tabular-nums">
            {`${progress.coveredTopics}/${progress.totalTopics} topics`}
          </span>
          <span className="h-1.5 w-gbar flex-none overflow-hidden rounded-pill bg-line" aria-hidden="true">
            <span
              className="block h-full origin-left animate-grow rounded-pill bg-lime"
              style={{ width: `${progress.subjectPercent}%` }}
            />
          </span>
        </div>

        {progress.nextTopic ? (
          <Link
            href={`/notes/new?topic=${encodeURIComponent(progress.nextTopic.id)}`}
            title={`Next up: ${progress.nextTopic.title}`}
            className="group inline-flex min-w-0 max-w-gnext items-center gap-1 text-hint font-bold text-ink transition-colors duration-fast hover:text-accent"
          >
            <span className="truncate">{`Next up: ${progress.nextTopic.title}`}</span>
            <ArrowIcon className="size-3.5 flex-none text-muted transition-transform duration-fast ease-out group-hover:translate-x-0.5 group-hover:text-accent" />
          </Link>
        ) : null}

        <div className="flex flex-none items-center gap-2">
          <ModeToggle mode={mode} onChange={onModeChange} />
          <WhatsLeftToggle pressed={whatsLeft} onToggle={onToggleWhatsLeft} />
        </div>
      </div>
    </header>
  );
}
