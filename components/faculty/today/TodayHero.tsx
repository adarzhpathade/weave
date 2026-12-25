import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { dueText, step } from "@/components/faculty/format";
import type { FacultyAssignmentRow } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { ArrowIcon } from "@/components/ui/icons";

export type TodayHeroProps = {
  toMark: FacultyAssignmentRow | null;
  assignmentsToMark: number;
  nextDue: FacultyAssignmentRow | null;
  now: string;
};

function nonNeg(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

/**
 * Dark focus hero on `/faculty`: surfaces the single most urgent unmarked assignment
 * (or the calm "All marked" state when nothing waits) and links directly to marking.
 */
export function TodayHero({ toMark, assignmentsToMark, nextDue, now }: TodayHeroProps) {
  const moreCount = Math.max(0, assignmentsToMark - 1);

  return (
    <div style={step(2)} className="stagger grid animate-fade-up gap-2.5">
      {toMark ? (
        <ToMarkHero assignment={toMark} now={now} />
      ) : (
        <AllMarkedHero nextDue={nextDue} now={now} />
      )}

      {toMark && moreCount > 0 ? (
        <Link
          href="/faculty/assignments"
          className="group inline-flex items-center gap-1.5 justify-self-start text-small font-bold text-muted transition-colors duration-fast hover:text-ink"
        >
          <span className="tabular-nums">
            {moreCount === 1
              ? "1 more assignment to mark"
              : `${moreCount} more assignments to mark`}
          </span>
          <ArrowIcon className="size-3.5 transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}

function ToMarkHero({ assignment, now }: { assignment: FacultyAssignmentRow; now: string }) {
  const papersLeft = Math.max(0, nonNeg(assignment.studentCount) - nonNeg(assignment.marked));
  const actionLabel = assignment.marked > 0 ? "Keep marking" : "Start marking";

  return (
    <section
      aria-label="Assignment to mark"
      className="rounded-md border border-night-line bg-night text-on-night shadow-float"
    >
      <Link
        href={`/faculty/assignments/${assignment.id}`}
        className="group grid gap-5 rounded-md p-5 transition-transform duration-fast ease-out active:scale-99 sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          <div className="grid min-w-0 flex-1 gap-3">
            <span className="flex items-center gap-2 font-mono text-label tracking-label text-on-night/70 uppercase before:size-2 before:flex-none before:rounded-full before:bg-lime">
              {`To mark · ${assignment.subjectShort}`}
            </span>

            <h2 className="line-clamp-2 font-display text-h2 leading-tight font-extrabold tracking-title break-words text-on-night">
              {assignment.title}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
              {assignment.divisions.map((division) => (
                <ClassTag
                  key={division.id}
                  colorIndex={assignment.colorIndex}
                  short={division.name}
                />
              ))}
              <span className="font-mono text-mono text-on-night/70">
                {dueText(assignment.dueAt, now)}
              </span>
            </div>
          </div>

          <div className="flex flex-none flex-col items-start sm:items-end sm:text-right">
            <span className="font-display text-greet font-extrabold tracking-display text-on-night tabular-nums">
              {papersLeft}
            </span>
            <span className="mt-1 font-mono text-label tracking-label text-on-night/70 uppercase">
              {papersLeft === 1 ? "paper left" : "papers left"}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-night-line pt-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <NightMarkBar
            submitted={assignment.submitted}
            late={assignment.late}
            notSubmitted={assignment.notSubmitted}
            total={assignment.studentCount}
            className="min-w-0 flex-1"
          />

          <span className="inline-flex h-11 flex-none items-center justify-center gap-2 self-start rounded-pill bg-lime px-5 text-small font-extrabold whitespace-nowrap text-on-lime transition-transform duration-fast ease-out group-hover:translate-x-0.5 sm:self-auto">
            <span>{actionLabel}</span>
            <ArrowIcon className="size-4 transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>
    </section>
  );
}

function AllMarkedHero({
  nextDue,
  now,
}: {
  nextDue: FacultyAssignmentRow | null;
  now: string;
}) {
  return (
    <section
      aria-label="Marking status"
      className="rounded-md border border-night-line bg-night text-on-night shadow-float"
    >
      <Link
        href="/faculty/assignments"
        className="group grid gap-5 rounded-md p-5 transition-transform duration-fast ease-out active:scale-99 sm:p-7"
      >
        <div className="grid gap-2">
          <span className="flex items-center gap-2 font-mono text-label tracking-label text-on-night/70 uppercase before:size-2 before:flex-none before:rounded-full before:bg-lime">
            To mark
          </span>
          <h2 className="font-display text-h2 leading-tight font-extrabold tracking-title text-on-night">
            All marked
          </h2>
          <p className="max-w-prose text-small text-on-night/75">
            Every paper you collected is marked.
          </p>
        </div>

        <div className="flex flex-col gap-4 border-t border-night-line pt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          {nextDue ? (
            <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-mono text-on-night/70 sm:flex-nowrap">
              <span className="flex-none">{`Next · ${dueText(nextDue.dueAt, now)}`}</span>
              <span aria-hidden="true" className="flex-none">
                ·
              </span>
              <span className="min-w-0 truncate">{nextDue.title}</span>
            </p>
          ) : (
            <p className="min-w-0 flex-1 font-mono text-mono text-on-night/70">
              Nothing due in the next 7 days.
            </p>
          )}

          <span className="inline-flex h-11 flex-none items-center justify-center gap-2 self-start rounded-pill bg-lime px-5 text-small font-extrabold whitespace-nowrap text-on-lime transition-transform duration-fast ease-out group-hover:translate-x-0.5 sm:self-auto">
            <span>Assignments</span>
            <ArrowIcon className="size-4 transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>
    </section>
  );
}

type NightMarkBarProps = {
  submitted: number;
  late: number;
  notSubmitted: number;
  total: number;
  className?: string;
};

/**
 * Night-surface variant of `MarkBar`: uses `bg-night-line` for unmarked papers
 * and `text-on-night/70` for AA contrast on `bg-night`.
 */
function NightMarkBar({ submitted, late, notSubmitted, total, className }: NightMarkBarProps) {
  const sub = nonNeg(submitted);
  const lat = nonNeg(late);
  const notSub = nonNeg(notSubmitted);
  const tot = nonNeg(total);
  const left = Math.max(0, tot - (sub + lat + notSub));
  const denom = Math.max(tot, sub + lat + notSub);

  const segments = [
    { key: "submitted", count: sub, tone: "bg-lime" },
    { key: "late", count: lat, tone: "bg-late" },
    { key: "not_submitted", count: notSub, tone: "bg-missing" },
    { key: "left", count: left, tone: "bg-night-line" },
  ].filter((segment) => segment.count > 0);

  const ariaLabel =
    tot === 0
      ? "0 students"
      : `${sub} submitted, ${lat} late, ${notSub} not submitted, ${left} left of ${tot}`;

  const legendText =
    tot === 0
      ? "0 students"
      : `${sub} submitted · ${lat} late · ${notSub} not submitted · ${left} left`;

  return (
    <div className={cx("grid gap-2", className)}>
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-2 w-full gap-0.5 overflow-hidden rounded-pill"
      >
        {denom === 0 ? (
          <span className="h-full w-full rounded-pill bg-night-line" />
        ) : (
          segments.map((segment) => (
            <span
              key={segment.key}
              style={{ width: `${(segment.count / denom) * 100}%` }}
              className={cx("h-full origin-left animate-grow rounded-pill", segment.tone)}
            />
          ))
        )}
      </div>
      <span className="font-mono text-mono text-on-night/70 tabular-nums">{legendText}</span>
    </div>
  );
}
