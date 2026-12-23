import Link from "next/link";
import { dueText } from "@/components/faculty/format";
import type { FacultyAssignmentRow } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { Section } from "@/components/faculty/ui/Section";
import { ArrowIcon } from "@/components/ui/icons";

export type AssignmentsListSideProps = {
  items: readonly FacultyAssignmentRow[];
  now: string;
};

/**
 * Right-hand sidebar summary for `/faculty/assignments`, computed from ALL assignments:
 * total papers left to mark in "To mark", segmented `MarkBar`, and the next 3 open assignments.
 */
export function AssignmentsListSide({ items, now }: AssignmentsListSideProps) {
  let toMarkCount = 0;
  let submitted = 0;
  let late = 0;
  let notSubmitted = 0;
  let total = 0;

  for (const row of items) {
    if (row.state === "to_mark") {
      toMarkCount += 1;
      submitted += row.submitted;
      late += row.late;
      notSubmitted += row.notSubmitted;
      total += row.studentCount;
    }
  }

  const left = Math.max(0, total - (submitted + late + notSubmitted));

  const upNext = items
    .filter((row) => row.state === "open")
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))
    .slice(0, 3);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
              {left}
            </span>
            {left === 0 ? (
              <span className="inline-flex items-center gap-2 text-small font-bold text-ink before:size-2 before:rounded-full before:bg-lime">
                All marked
              </span>
            ) : (
              <span className="text-small font-semibold text-muted">
                {left === 1 ? "paper left" : "papers left"}
              </span>
            )}
          </div>
          {toMarkCount > 0 ? (
            <span className="font-mono text-mono tracking-label text-muted uppercase">
              {toMarkCount === 1
                ? "1 assignment to mark"
                : `${toMarkCount} assignments to mark`}
            </span>
          ) : null}
        </div>

        <MarkBar
          submitted={submitted}
          late={late}
          notSubmitted={notSubmitted}
          total={total}
          legend={total > 0}
        />
      </div>

      <Section title="Up next" className="pt-6">
        {upNext.length === 0 ? (
          <p className="text-small text-muted">Nothing due</p>
        ) : (
          <ul className="grid border-t border-line">
            {upNext.map((row) => {
              const divisionText =
                row.divisions.length > 0
                  ? row.divisions.map((division) => division.name).join(" + ")
                  : undefined;

              return (
                <li key={row.id} className="border-b border-line">
                  <Link
                    href={`/faculty/assignments/${row.id}`}
                    className="group flex items-center justify-between gap-3 rounded-sm px-2 py-2.5 transition-colors duration-fast hover:bg-surface focus-visible:bg-surface"
                  >
                    <div className="grid min-w-0 gap-1.5">
                      <span className="line-clamp-2 text-small font-bold break-words text-ink">
                        {row.title}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <ClassTag
                          colorIndex={row.colorIndex}
                          short={row.subjectShort}
                          division={divisionText}
                        />
                        <span className="font-mono text-mono-xs text-muted tabular-nums">
                          {dueText(row.dueAt, now)}
                        </span>
                      </div>
                    </div>
                    <ArrowIcon className="size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:text-ink group-focus-visible:opacity-100" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}
