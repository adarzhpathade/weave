import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyClassCard } from "@/components/faculty/types";
import { Section } from "@/components/faculty/ui/Section";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";

export type ClassTilesProps = {
  classes: FacultyClassCard[];
  panelId: string;
  openKey: string | null;
  onSelect: (cls: FacultyClassCard) => void;
};

export function classTileKey(cls: Pick<FacultyClassCard, "subjectId" | "divisionId">): string {
  return `${cls.subjectId}:${cls.divisionId}`;
}

export function classTileButtonId(subjectId: string, divisionId: string): string {
  return `today-class-tile-${subjectId}-${divisionId}`;
}

/**
 * Full-width "Your classes" pastel tile grid on `/faculty` (4 columns from `lg`, 2 from `sm`,
 * 1 below): clicking a tile opens `ClassPanel` from the right.
 */
export function ClassTiles({ classes, panelId, openKey, onSelect }: ClassTilesProps) {
  return (
    <div style={step(3)} className="stagger animate-fade-up">
      <Section
        title="Your classes"
        count={classes.length}
        action={{ href: "/faculty/classes", label: "See all" }}
      >
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {classes.map((cls, index) => {
            const key = classTileKey(cls);
            const isOpen = key === openKey;
            const percent = clampPercent(cls.averagePercent);
            const band = statusBand(percent);
            const toMark = Math.max(0, Math.round(cls.papersToMark));
            const label =
              toMark > 0
                ? `${cls.subjectName}, ${cls.divisionName}, ${percent}% ${band}, ${toMark} to mark`
                : `${cls.subjectName}, ${cls.divisionName}, ${percent}% ${band}`;

            return (
              <li
                key={key}
                style={step(index)}
                className="min-w-0 animate-lift delay-list"
              >
                <button
                  type="button"
                  id={classTileButtonId(cls.subjectId, cls.divisionId)}
                  data-panel-trigger
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  aria-label={label}
                  onClick={() => onSelect(cls)}
                  className={cx(
                    "flex min-h-21 w-full items-center justify-between gap-3 rounded-md px-4.5 py-3.5 text-left text-on-sub transition-[transform,box-shadow] duration-fast ease-out hover:-translate-y-0.5 hover:shadow-float focus-visible:-translate-y-0.5 active:scale-98",
                    subjectBg(cls.colorIndex),
                    isOpen && "-translate-y-0.5 shadow-float ring-2 ring-ink",
                  )}
                >
                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-0.5">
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
                </button>
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}
