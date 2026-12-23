"use client";

import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { dueText } from "@/components/faculty/format";
import type { ClassRosterRow, MarkStatus } from "@/components/faculty/types";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { ArrowIcon } from "@/components/ui/icons";

export type StudentWorkPanelProps = {
  id: string;
  open: boolean;
  /** Student to show; the last one stays here while the panel slides out. */
  student: ClassRosterRow | null;
  now: string;
  returnFocusId?: string;
  onClose: () => void;
};

const WORK_STATUS_LABEL: Record<MarkStatus, string> = {
  submitted: "Submitted",
  late: "Late",
  not_submitted: "Not submitted",
};

const WORK_STATUS_STYLE: Record<MarkStatus, string> = {
  submitted: "bg-lime text-on-status",
  late: "bg-late text-on-status",
  not_submitted: "bg-missing text-on-status",
};

/**
 * Right-hand assignment submission record for one student on the class Students tab.
 * Never displays syllabus progress or private notes.
 */
export function StudentWorkPanel({
  id,
  open,
  student,
  now,
  returnFocusId,
  onClose,
}: StudentWorkPanelProps) {
  return (
    <SidePanel
      id={id}
      open={open}
      onClose={onClose}
      label="Student assignments"
      contentKey={student?.studentId ?? ""}
      returnFocusId={returnFocusId}
      title={student?.fullName ?? ""}
      eyebrow={
        student ? (
          <span className="font-mono text-label tracking-label text-muted tabular-nums uppercase">
            {student.enrollmentNo}
          </span>
        ) : undefined
      }
    >
      {student ? <PanelBody student={student} now={now} /> : null}
    </SidePanel>
  );
}

function PanelBody({ student, now }: { student: ClassRosterRow; now: string }) {
  return (
    <div className="grid gap-5">
      <dl className="grid gap-2">
        <Fact term="Submitted" value={student.submitted} />
        <Fact term="Late" value={student.late} />
        <Fact term="Not submitted" value={student.notSubmitted} />
        <Fact term="Not marked" value={student.unmarked} />
      </dl>

      <div className="grid gap-3 border-t border-line pt-4">
        <h3 className="text-row font-bold text-ink">Past assignments</h3>

        {student.work.length === 0 ? (
          <p className="text-small text-muted">No past assignments yet</p>
        ) : (
          <ul className="grid border-t border-line">
            {student.work.map((item) => {
              const label = item.status ? WORK_STATUS_LABEL[item.status] : "Not marked";
              const pillStyle = item.status
                ? WORK_STATUS_STYLE[item.status]
                : "border border-line text-muted";

              return (
                <li key={item.assignmentId} className="border-b border-line">
                  <Link
                    href={`/faculty/assignments/${item.assignmentId}`}
                    className="group -mx-2 flex items-center justify-between gap-3 rounded-sm px-2 py-3 transition-colors duration-fast hover:bg-app focus-visible:bg-app"
                  >
                    <div className="grid min-w-0 gap-0.5">
                      <span className="line-clamp-2 text-small font-bold break-words text-ink">
                        {item.title}
                      </span>
                      <span className="font-mono text-mono text-muted">
                        {dueText(item.dueAt, now)}
                      </span>
                    </div>

                    <div className="flex flex-none items-center gap-2">
                      <span
                        className={cx(
                          "inline-flex h-6.5 flex-none items-center rounded-pill px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap uppercase",
                          pillStyle,
                        )}
                      >
                        {label}
                      </span>
                      <ArrowIcon className="size-3.5 flex-none text-muted opacity-40 transition duration-fast ease-out group-hover:translate-x-0.5 group-hover:text-ink group-hover:opacity-100 group-focus-visible:translate-x-0.5 group-focus-visible:text-ink group-focus-visible:opacity-100" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function Fact({ term, value }: { term: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="flex-none text-hint font-semibold text-muted">{term}</dt>
      <dd
        className={cx(
          "font-display text-small tabular-nums",
          value === 0 ? "font-semibold text-muted" : "font-bold text-ink",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
