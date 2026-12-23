import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { dueText, step } from "@/components/faculty/format";
import type { FacultyAssignmentRow } from "@/components/faculty/types";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { Section } from "@/components/faculty/ui/Section";
import { PlusIcon } from "@/components/ui/icons";
import { assignmentStateLabel, assignmentStateStyle, newAssignmentHref } from "./helpers";

export type ClassAssignmentsTabProps = {
  subjectId: string;
  divisionId: string;
  now: string;
  assignments: FacultyAssignmentRow[];
};

/**
 * Assignments tab on class detail: hairline DataRow table linking each row to marking,
 * with title + unit, due text, MarkBar + marked fraction and state pill.
 */
export function ClassAssignmentsTab({
  subjectId,
  divisionId,
  now,
  assignments,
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
          <DataHead columns="lg:grid-cols-12" hasArrow className="hidden lg:flex">
            <span className="lg:col-span-5">Assignment</span>
            <span className="lg:col-span-2">Due</span>
            <span className="lg:col-span-3">Marked</span>
            <span className="text-right lg:col-span-2">State</span>
          </DataHead>

          <div className="border-t border-line lg:border-t-0">
            {assignments.map((assignment, index) => (
              <DataRow
                key={assignment.id}
                href={`/faculty/assignments/${assignment.id}`}
                columns="grid-cols-1 lg:grid-cols-12"
                style={step(index)}
                className="animate-lift delay-list"
              >
                <div className="min-w-0 lg:col-span-5">
                  <p className="line-clamp-2 text-row font-bold text-ink break-words">
                    {assignment.title}
                  </p>
                  {assignment.unitLabel ? (
                    <p className="mt-0.5 truncate font-mono text-mono text-muted">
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
                  <span className="flex-none font-mono text-mono font-medium text-muted tabular-nums whitespace-nowrap">
                    {`${assignment.marked} / ${assignment.studentCount}`}
                  </span>
                </div>

                <div className="flex items-center lg:col-span-2 lg:justify-end">
                  <span
                    className={cx(
                      "inline-flex h-6.5 flex-none items-center rounded-pill px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap uppercase",
                      assignmentStateStyle(assignment.state),
                    )}
                  >
                    {assignmentStateLabel(assignment.state)}
                  </span>
                </div>
              </DataRow>
            ))}
          </div>
        </div>
      )}
    </Section>
  );
}
