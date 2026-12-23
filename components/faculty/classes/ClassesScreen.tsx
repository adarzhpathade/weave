import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { papersText, step } from "@/components/faculty/format";
import type { FacultyClassCard } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";
import { ArrowIcon } from "@/components/ui/icons";
import { classesHeaderLabel, summarizeClasses, type ClassesSummary } from "./helpers";

export type ClassesScreenProps = {
  classes: FacultyClassCard[];
};

/**
 * `/faculty/classes` — taught classes standing side by side like folders on a desk
 * (4 equal columns at `xl` filling the full width) paired with `Classes summary` in the sidebar.
 */
export function ClassesScreen({ classes }: ClassesScreenProps) {
  const summary = classes.length > 0 ? summarizeClasses(classes) : null;

  return (
    <FacultyPage
      side={summary ? <ClassesSummarySide summary={summary} /> : undefined}
      sideLabel="Classes summary"
    >
      <PageHead label={classesHeaderLabel(classes)} title="Your" muted="classes" />

      {classes.length === 0 ? (
        <EmptyState
          title="No classes assigned yet"
          body="You don't teach any classes yet. Ask the department to add you."
        />
      ) : (
        <ul
          aria-label="Your classes"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {classes.map((cls, index) => (
            <ClassFolderCard key={`${cls.subjectId}-${cls.divisionId}`} cls={cls} index={index} />
          ))}
        </ul>
      )}
    </FacultyPage>
  );
}

function ClassesSummarySide({ summary }: { summary: ClassesSummary }) {
  return (
    <div className="grid min-w-0 gap-6">
      <section aria-labelledby="classes-summary-heading" className="grid gap-4">
        <h2 id="classes-summary-heading" className="text-row font-bold text-ink">
          Classes summary
        </h2>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
            {summary.papersToMark}
          </span>
          {summary.papersToMark === 0 ? (
            <span className="inline-flex items-center gap-2 text-small font-bold text-ink before:size-2 before:rounded-full before:bg-lime">
              All marked
            </span>
          ) : (
            <span className="text-small font-semibold text-muted">
              {summary.papersToMark === 1 ? "paper to mark" : "papers to mark"}
            </span>
          )}
        </div>

        {summary.pendingClasses.length > 0 ? (
          <ul aria-label="Classes with papers to mark" className="grid border-t border-line">
            {summary.pendingClasses.map((cls) => {
              const count = Math.max(0, Math.round(cls.papersToMark));
              return (
                <li key={`${cls.subjectId}-${cls.divisionId}`} className="border-b border-line">
                  <Link
                    href={`/faculty/classes/${cls.subjectId}/${cls.divisionId}?tab=assignments`}
                    aria-label={`${cls.subjectName}, ${cls.divisionName}, ${papersText(count)} to mark`}
                    className="group -mx-2 flex min-h-11 items-center justify-between gap-3 rounded-sm px-2 py-2 transition-colors duration-fast hover:bg-surface focus-visible:bg-surface"
                  >
                    <ClassTag
                      colorIndex={cls.colorIndex}
                      short={cls.subjectShort}
                      division={cls.divisionName}
                    />
                    <span className="flex flex-none items-center gap-1.5 font-mono text-small font-bold text-ink tabular-nums">
                      <span>{count}</span>
                      <ArrowIcon className="size-3.5 text-muted opacity-40 transition duration-fast ease-out group-hover:translate-x-0.5 group-hover:text-ink group-hover:opacity-100 group-focus-visible:translate-x-0.5 group-focus-visible:text-ink group-focus-visible:opacity-100" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="classes-totals-heading" className="grid gap-3 border-t border-line pt-6">
        <h3 id="classes-totals-heading" className="text-row font-bold text-ink">
          Totals
        </h3>
        <dl className="grid border-t border-line">
          <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-small">
            <dt className="text-muted">Students</dt>
            <dd className="font-display text-row font-extrabold text-ink tabular-nums">
              {summary.studentsTotal}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-small">
            <dt className="text-muted">Open assignments</dt>
            <dd className="font-display text-row font-extrabold text-ink tabular-nums">
              {summary.openAssignments}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function ClassFolderCard({ cls, index }: { cls: FacultyClassCard; index: number }) {
  const percent = clampPercent(cls.averagePercent);
  const band = statusBand(percent);

  return (
    <li style={step(index)} className="min-w-0 animate-lift delay-list">
      <Link
        href={`/faculty/classes/${cls.subjectId}/${cls.divisionId}`}
        className={cx(
          "group relative flex h-full min-h-96 min-w-0 flex-col justify-between gap-6 rounded-scard p-6 text-on-sub transition-transform duration-base ease-spring hover:-translate-y-2 hover:shadow-float focus-visible:-translate-y-2 focus-visible:shadow-float md:min-h-110 xl:p-5 2xl:p-6",
          subjectBg(cls.colorIndex),
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-5 right-5 grid size-10 scale-90 place-items-center rounded-full bg-night text-on-night opacity-0 transition duration-base ease-spring group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
        >
          <ArrowIcon className="size-4.5" />
        </span>

        <div className="grid gap-2 pr-12">
          <span className="truncate font-mono text-mono font-medium tracking-status uppercase opacity-70">
            {`${cls.subjectCode} · ${cls.subjectShort}`}
          </span>
          <h2 className="font-display text-card-name font-extrabold tracking-row break-words">
            {cls.subjectName}
          </h2>
        </div>

        <div className="grid gap-4">
          <p className="font-display text-h1 leading-none font-black tracking-display break-words">
            {cls.divisionName}
          </p>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-current pt-4">
            <div className="min-w-0">
              <dt className="font-mono text-mono-2xs tracking-label uppercase opacity-70">Average</dt>
              <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="text-title leading-tight font-extrabold tracking-snug tabular-nums">
                  {`${percent}%`}
                </span>
                <span className="font-mono text-mono-2xs tracking-status uppercase opacity-75">
                  {band}
                </span>
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-mono text-mono-2xs tracking-label uppercase opacity-70">Students</dt>
              <dd className="mt-0.5 text-title leading-tight font-extrabold tracking-snug tabular-nums">
                {cls.studentCount}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-mono text-mono-2xs tracking-label uppercase opacity-70">Open</dt>
              <dd className="mt-0.5 text-title leading-tight font-extrabold tracking-snug tabular-nums">
                {cls.openAssignments}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="font-mono text-mono-2xs tracking-label uppercase opacity-70">To mark</dt>
              <dd className="mt-0.5 text-title leading-tight font-extrabold tracking-snug tabular-nums">
                {cls.papersToMark}
              </dd>
            </div>
          </dl>
        </div>
      </Link>
    </li>
  );
}
