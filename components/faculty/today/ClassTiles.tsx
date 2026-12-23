import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyClassCard } from "@/components/faculty/types";
import { Section } from "@/components/faculty/ui/Section";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";

export type ClassTilesProps = {
  classes: FacultyClassCard[];
};

/**
 * Right-rail pastel class tiles on `/faculty` (~84px tall, 8px gaps):
 * subject short + division on the left, class average + status band on the right,
 * and unmarked paper count in mono when > 0.
 */
export function ClassTiles({ classes }: ClassTilesProps) {
  return (
    <div style={step(2)} className="stagger animate-fade-up">
      <Section
        title="Classes"
        count={classes.length}
        action={{ href: "/faculty/classes", label: "See all" }}
        className="border-t-0 pt-0"
      >
        <ul className="grid gap-2">
          {classes.map((cls, index) => {
            const percent = clampPercent(cls.averagePercent);
            const band = statusBand(percent);
            const toMark = Math.max(0, Math.round(cls.papersToMark));
            const label =
              toMark > 0
                ? `${cls.subjectName}, ${cls.divisionName}, ${percent}% ${band}, ${toMark} to mark`
                : `${cls.subjectName}, ${cls.divisionName}, ${percent}% ${band}`;

            return (
              <li
                key={`${cls.subjectId}-${cls.divisionId}`}
                style={step(index)}
                className="animate-lift delay-list"
              >
                <Link
                  href={`/faculty/classes/${cls.subjectId}/${cls.divisionId}`}
                  aria-label={label}
                  className={cx(
                    "flex min-h-21 items-center justify-between gap-3 rounded-md px-4.5 py-3.5 text-on-sub transition-transform duration-fast ease-out hover:translate-x-1 focus-visible:translate-x-1 active:scale-98",
                    subjectBg(cls.colorIndex),
                  )}
                >
                  <div className="grid min-w-0 gap-0.5">
                    <span className="truncate font-display text-h2 leading-none font-extrabold tracking-title text-on-sub">
                      {cls.subjectShort}
                    </span>
                    <span className="truncate font-mono text-mono tracking-status text-on-sub/80 uppercase">
                      {cls.divisionName}
                    </span>
                    {toMark > 0 ? (
                      <span className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-mono-xs font-medium tracking-label text-on-sub tabular-nums uppercase before:size-1.5 before:flex-none before:rounded-full before:bg-night">
                        {`${toMark} to mark`}
                      </span>
                    ) : null}
                  </div>

                  <div className="grid flex-none justify-items-end gap-1 text-right">
                    <span className="font-display text-h2 leading-none font-extrabold tracking-title text-on-sub tabular-nums">
                      {`${percent}%`}
                    </span>
                    <span className="font-mono text-mono-xs tracking-status text-on-sub/80 uppercase">
                      {band}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}
