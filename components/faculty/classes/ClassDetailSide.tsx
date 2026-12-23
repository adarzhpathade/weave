import { cx } from "@/components/assignments/classes";
import { Section } from "@/components/faculty/ui/Section";
import { clampPercent } from "@/components/subjects/format";
import type { ProgressStatusBand } from "@/lib/progress";
import { BAND_ROWS, type LowestTopic } from "./helpers";

export type ClassDetailSideProps = {
  bands: Record<ProgressStatusBand, number>;
  studentCount: number;
  lowestTopic: LowestTopic | null;
};

/**
 * Sidebar content shown on every tab of `/faculty/classes/[subjectId]/[divisionId]`:
 * class-level status band totals with privacy note, followed by the least-covered topic.
 */
export function ClassDetailSide({ bands, studentCount, lowestTopic }: ClassDetailSideProps) {
  const lowestPercent = lowestTopic ? clampPercent(lowestTopic.coveredPercent) : 0;
  const teachAgain = lowestTopic !== null && studentCount > 0 && lowestPercent < 30;

  return (
    <div className="grid min-w-0 gap-6">
      <Section title="Where the class stands" className="border-t-0 pt-0">
        <dl className="grid border-t border-line">
          {BAND_ROWS.map((band) => {
            const count = bands[band.key];
            const share =
              studentCount > 0 ? Math.min(100, Math.round((count / studentCount) * 100)) : 0;

            return (
              <div key={band.key} className="grid gap-2 border-b border-line py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-small font-bold text-ink">{band.label}</dt>
                  <dd
                    className={cx(
                      "font-display text-row tabular-nums",
                      count === 0 ? "font-semibold text-muted" : "font-extrabold text-ink",
                    )}
                  >
                    {count}
                    <span className="sr-only">{count === 1 ? " student" : " students"}</span>
                  </dd>
                </div>
                <div
                  role="img"
                  aria-label={`${band.label}: ${count} of ${studentCount} students (${share}%)`}
                  className="h-2 w-full overflow-hidden rounded-pill bg-line"
                >
                  <span
                    style={{ width: `${share}%` }}
                    className={cx("block h-full origin-left animate-grow rounded-pill", band.barTone)}
                  />
                </div>
              </div>
            );
          })}
        </dl>

        <p className="text-hint text-muted">Totals only. Students&apos; notes stay private.</p>
      </Section>

      {lowestTopic !== null ? (
        <Section title="Least covered" className="pt-6">
          <div className="grid gap-2.5">
            <p className="text-row font-bold break-words text-ink">{lowestTopic.title}</p>

            <div
              role="img"
              aria-label={`${lowestTopic.title}: ${lowestPercent}% of the class`}
              className="h-2 w-full overflow-hidden rounded-pill bg-line"
            >
              <span
                style={{ width: `${lowestPercent}%` }}
                className={cx(
                  "block h-full origin-left animate-grow rounded-pill",
                  teachAgain ? "bg-missing" : "bg-ink",
                )}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-mono text-muted tabular-nums">
                {`${lowestPercent}% of the class`}
              </span>
              {teachAgain ? (
                <span className="inline-flex h-5.5 flex-none items-center gap-1.5 rounded-pill border border-missing px-2 font-mono text-mono-2xs font-medium tracking-status whitespace-nowrap text-ink uppercase before:size-1.5 before:rounded-full before:bg-missing">
                  Teach again?
                </span>
              ) : null}
            </div>
          </div>
        </Section>
      ) : null}
    </div>
  );
}
