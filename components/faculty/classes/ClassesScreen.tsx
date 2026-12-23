import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyClassCard } from "@/components/faculty/types";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";
import { ArrowIcon } from "@/components/ui/icons";
import { classesHeaderLabel } from "./helpers";

export type ClassesScreenProps = {
  classes: FacultyClassCard[];
};

/**
 * `/faculty/classes` — taught classes standing side by side like folders on a desk
 * (4 equal columns at 1440px, 3 at 1024px, 1 on phone).
 */
export function ClassesScreen({ classes }: ClassesScreenProps) {
  return (
    <FacultyPage>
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

function ClassFolderCard({ cls, index }: { cls: FacultyClassCard; index: number }) {
  const percent = clampPercent(cls.averagePercent);
  const band = statusBand(percent);

  return (
    <li style={step(index)} className="animate-lift delay-list">
      <Link
        href={`/faculty/classes/${cls.subjectId}/${cls.divisionId}`}
        className={cx(
          "group relative flex h-full min-h-96 flex-col justify-between gap-6 rounded-scard p-6 text-on-sub transition-transform duration-base ease-spring hover:-translate-y-2 hover:shadow-float focus-visible:-translate-y-2 focus-visible:shadow-float md:min-h-110",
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
