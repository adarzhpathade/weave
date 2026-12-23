"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { FacultyClassCard } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { clampPercent, statusBand } from "@/components/subjects/format";
import { ClassBandBars } from "./ClassBandBars";
import { LeastCoveredTopic } from "./LeastCoveredTopic";

export type ClassPanelProps = {
  id: string;
  open: boolean;
  /** Class to show; the last one stays here while the panel slides out. */
  cls: FacultyClassCard | null;
  returnFocusId?: string;
  onClose: () => void;
};

/** Right-hand class overview and quick actions for `/faculty/classes` (and Today). */
export function ClassPanel({ id, open, cls, returnFocusId, onClose }: ClassPanelProps) {
  return (
    <SidePanel
      id={id}
      open={open}
      onClose={onClose}
      label="Class summary"
      contentKey={cls ? `${cls.subjectId}:${cls.divisionId}` : ""}
      returnFocusId={returnFocusId}
      title={
        cls ? (
          <>
            {cls.subjectName} <span className="text-muted">{cls.divisionName}</span>
          </>
        ) : (
          ""
        )
      }
      eyebrow={
        cls ? (
          <div className="flex flex-wrap items-center gap-2">
            <ClassTag colorIndex={cls.colorIndex} short={cls.subjectShort} division={cls.divisionName} />
            <span className="font-mono text-mono font-medium tracking-status text-muted uppercase">
              {cls.subjectCode}
            </span>
          </div>
        ) : undefined
      }
      footer={cls ? <PanelActions cls={cls} /> : undefined}
    >
      {cls ? <PanelBody cls={cls} /> : null}
    </SidePanel>
  );
}

function PanelBody({ cls }: { cls: FacultyClassCard }) {
  const percent = clampPercent(cls.averagePercent);
  const band = statusBand(percent);
  const toMark = Math.max(0, Math.round(cls.papersToMark));

  return (
    <div className="grid gap-5">
      <div className="flex items-baseline gap-2.5">
        <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
          {`${percent}%`}
        </span>
        <span className="font-mono text-mono font-medium tracking-status text-muted uppercase">
          {band}
        </span>
      </div>

      <dl className="grid gap-2 border-t border-line pt-4">
        <Fact term="Papers to mark">
          {toMark === 0 ? "All marked" : toMark}
        </Fact>
        <Fact term="Open assignments">{cls.openAssignments}</Fact>
        <Fact term="Students">{cls.studentCount}</Fact>
      </dl>

      <div className="grid gap-3 border-t border-line pt-4">
        <h3 className="text-row font-bold text-ink">Where the class stands</h3>
        <ClassBandBars bands={cls.bands} studentCount={cls.studentCount} layout="list" />
      </div>

      {cls.lowestTopic !== null ? (
        <div className="grid gap-3 border-t border-line pt-4">
          <h3 className="text-row font-bold text-ink">Least covered</h3>
          <LeastCoveredTopic
            lowestTopic={cls.lowestTopic}
            studentCount={cls.studentCount}
            layout="panel"
          />
        </div>
      ) : null}
    </div>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="flex-none text-hint font-semibold text-muted">{term}</dt>
      <dd className="min-w-0 text-right text-small font-bold break-words text-ink tabular-nums">
        {children}
      </dd>
    </div>
  );
}

function PanelActions({ cls }: { cls: FacultyClassCard }) {
  const toMark = Math.max(0, Math.round(cls.papersToMark));
  const classHref = `/faculty/classes/${cls.subjectId}/${cls.divisionId}`;

  return (
    <>
      <Link
        href={classHref}
        className="inline-flex h-button flex-1 items-center justify-center rounded-pill bg-lime px-5.5 text-button font-extrabold text-on-lime transition-transform duration-fast ease-out active:scale-95"
      >
        Open class
      </Link>
      {toMark > 0 ? (
        <Link
          href={`${classHref}?tab=assignments`}
          className="inline-flex h-button flex-none items-center rounded-pill px-4 text-small font-bold whitespace-nowrap text-muted transition-colors duration-fast hover:bg-app hover:text-ink"
        >
          {`${toMark} to mark`}
        </Link>
      ) : null}
    </>
  );
}
