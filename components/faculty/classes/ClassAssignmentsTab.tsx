"use client";

import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { dueText, step } from "@/components/faculty/format";
import type { FacultyAssignmentRow } from "@/components/faculty/types";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { Section } from "@/components/faculty/ui/Section";
import { ArrowIcon, PlusIcon } from "@/components/ui/icons";
import { assignmentStateLabel, assignmentStateStyle, newAssignmentHref } from "./helpers";

export type ClassAssignmentsTabProps = {
  subjectId: string;
  divisionId: string;
  now: string;
  assignments: FacultyAssignmentRow[];
  openAssignmentId: string | null;
  panelId: string;
  onSelectAssignment: (assignmentId: string | null) => void;
};

export function classAssignmentRowButtonId(assignmentId: string): string {
  return `class-assignment-row-${assignmentId}`;
}

/**
 * Assignments tab on class detail: hairline DataRow table where clicking a row opens
 * `AssignmentPanel` from the right with division-scoped counts.
 */
export function ClassAssignmentsTab({
  subjectId,
  divisionId,
  now,
  assignments,
  openAssignmentId,
  panelId,
  onSelectAssignment,
}: ClassAssignmentsTabProps) {
  const createHref = newAssignmentHref(subjectId, divisionId);

  return (
    <Section title="Assignments" count={assignments.length}>
      {assignments.length === 0 ? (
        <EmptyState
          title="No assignments for this class yet."
          body="Create an assignment to track offline submissions and mark papers."
          action={
            <Link
              href={createHref}
              className="inline-flex h-button items-center justify-center gap-2 rounded-pill bg-ink px-5.5 text-button font-bold text-app transition-transform duration-fast ease-out active:scale-95"
            >
              <PlusIcon className="size-4" />
              <span>New assignment</span>
            </Link>
          }
        />
      ) : (
        <div>
          <DataHead columns="lg:grid-cols-12" className="hidden lg:flex">
            <span className="lg:col-span-5">Assignment</span>
            <span className="lg:col-span-2">Due</span>
            <span className="lg:col-span-3">Marked</span>
            <span className="text-right lg:col-span-2 lg:pr-7">State</span>
          </DataHead>

          <div className="border-t border-line lg:border-t-0">
            {assignments.map((assignment, index) => {
              const open = assignment.id === openAssignmentId;

              return (
                <DataRow
                  key={assignment.id}
                  columns="grid-cols-1 lg:grid-cols-12"
                  style={step(index)}
                  className={cx(
                    "group relative scroll-my-28 animate-lift delay-list focus-within:bg-surface",
                    open && "bg-surface",
                  )}
                >
                  <div className="grid min-w-0 gap-0.5 lg:col-span-5">
                    <button
                      type="button"
                      id={classAssignmentRowButtonId(assignment.id)}
                      data-panel-trigger
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => onSelectAssignment(open ? null : assignment.id)}
                      className="max-w-prose scroll-my-28 justify-self-start rounded-xs text-left text-row font-bold text-ink after:absolute after:inset-0 after:z-1 after:rounded-sm"
                    >
                      <span className="line-clamp-2 break-words">{assignment.title}</span>
                    </button>
                    {assignment.unitLabel ? (
                      <p className="truncate font-mono text-mono text-muted">
                        {`Unit ${assignment.unitLabel}`}
                      </p>
                    ) : null}
                  </div>

                  <span className="min-w-0 text-small font-semibold text-muted lg:col-span-2">
                    {dueText(assignment.dueAt, now)}
                  </span>

                  <div className="flex min-w-0 items-center gap-3 lg:col-span-3">
                    <MarkBar
                      submitted={assignment.submitted}
                      late={assignment.late}
                      notSubmitted={assignment.notSubmitted}
                      total={assignment.studentCount}
                      className="min-w-0 flex-1"
                    />
                    <span className="flex-none font-mono text-mono font-medium whitespace-nowrap text-muted tabular-nums">
                      {`${assignment.marked} / ${assignment.studentCount}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 lg:col-span-2 lg:justify-end">
                    <span
                      className={cx(
                        "inline-flex h-6.5 flex-none items-center rounded-pill px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap uppercase",
                        assignmentStateStyle(assignment.state),
                      )}
                    >
                      {assignmentStateLabel(assignment.state)}
                    </span>
                    <ArrowIcon className="size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-focus-within:translate-x-1 group-focus-within:text-ink group-focus-within:opacity-100 group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100" />
                  </div>
                </DataRow>
              );
            })}
          </div>
        </div>
      )}
    </Section>
  );
}
