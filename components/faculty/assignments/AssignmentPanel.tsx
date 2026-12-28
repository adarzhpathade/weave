"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ExportCsvButton } from "@/components/faculty/export/ExportCsvButton";
import type { FacultyAssignmentRow } from "@/components/faculty/types";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { ClassTags } from "./ClassTags";
import { formatTableDue } from "./dates";

export type AssignmentPanelProps = {
  id: string;
  open: boolean;
  /** Assignment to show; the last one stays here while the panel slides out. */
  row: FacultyAssignmentRow | null;
  now: string;
  returnFocusId?: string;
  onClose: () => void;
};

/** Right-hand details and actions for one row of `/faculty/assignments`. */
export function AssignmentPanel({ id, open, row, now, returnFocusId, onClose }: AssignmentPanelProps) {
  return (
    <SidePanel
      id={id}
      open={open}
      onClose={onClose}
      label="Assignment details"
      contentKey={row?.id ?? ""}
      returnFocusId={returnFocusId}
      title={row?.title ?? ""}
      eyebrow={
        row ? (
          <ClassTags colorIndex={row.colorIndex} subjectShort={row.subjectShort} divisions={row.divisions} />
        ) : undefined
      }
      footer={row ? <PanelActions row={row} /> : undefined}
    >
      {row ? <PanelBody row={row} now={now} /> : null}
    </SidePanel>
  );
}

function PanelBody({ row, now }: { row: FacultyAssignmentRow; now: string }) {
  const due = formatTableDue(row.dueAt, now);
  const left = Math.max(0, row.studentCount - row.marked);
  const description = row.description.trim();

  return (
    <div className="grid gap-5">
      <div className="grid gap-0.5">
        <p className="text-small font-bold text-ink tabular-nums">{due.primary}</p>
        {due.secondary ? <p className="font-mono text-mono text-muted">{due.secondary}</p> : null}
      </div>

      <div className="grid gap-3 border-t border-line pt-4">
        {row.studentCount === 0 ? (
          <p className="text-small font-semibold text-muted">No students</p>
        ) : left === 0 ? (
          <p className="inline-flex items-center gap-2 font-display text-stat font-extrabold tracking-display text-ink before:size-2 before:rounded-full before:bg-lime">
            All marked
          </p>
        ) : (
          <p className="flex items-baseline gap-2">
            <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
              {left}
            </span>
            <span className="text-small font-semibold text-muted">{left === 1 ? "paper left" : "papers left"}</span>
          </p>
        )}
        <MarkBar
          submitted={row.submitted}
          late={row.late}
          notSubmitted={row.notSubmitted}
          total={row.studentCount}
          legend
        />
        {row.marksCount > 0 && row.averageMarks !== null && row.maxMarks !== null ? (
          <p className="text-small font-bold text-ink tabular-nums">
            {`Average ${Math.round(row.averageMarks * 10) / 10} / ${row.maxMarks}`}
            <span className="ml-2 font-mono text-mono font-normal text-muted">
              {row.marksCount === 1 ? "1 mark" : `${row.marksCount} marks`}
            </span>
          </p>
        ) : null}
      </div>

      <dl className="grid gap-2 border-t border-line pt-4">
        <Fact term="Unit">{row.unitLabel ?? "Whole subject"}</Fact>
        <Fact term="Max marks">{row.maxMarks ?? "No marks"}</Fact>
      </dl>

      <div className="grid gap-2 border-t border-line pt-4">
        <h3 className="text-row font-bold text-ink">Instructions</h3>
        <p className="text-small break-words whitespace-pre-line text-muted">{description || "No instructions"}</p>
      </div>
    </div>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="flex-none text-hint font-semibold text-muted">{term}</dt>
      <dd className="min-w-0 text-right text-small font-bold break-words text-ink">{children}</dd>
    </div>
  );
}

function PanelActions({ row }: { row: FacultyAssignmentRow }) {
  const label =
    row.marked === 0 ? "Start marking" : row.marked < row.studentCount ? "Continue marking" : "Open marks";

  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <Link
        href={`/faculty/assignments/${row.id}`}
        className="inline-flex h-button min-w-36 flex-1 items-center justify-center rounded-pill bg-lime px-5.5 text-button font-extrabold whitespace-nowrap text-on-lime transition-transform duration-fast ease-out active:scale-95"
      >
        {label}
      </Link>
      <ExportCsvButton
        target={{ kind: "assignment", assignmentId: row.id }}
        className="h-button lg:h-button"
      />
      {row.canEdit ? (
        <Link
          href={`/faculty/assignments/${row.id}/edit`}
          className="inline-flex h-button flex-none items-center rounded-pill px-4 text-small font-bold text-muted transition-colors duration-fast hover:bg-app hover:text-ink"
        >
          Edit
        </Link>
      ) : null}
    </div>
  );
}
