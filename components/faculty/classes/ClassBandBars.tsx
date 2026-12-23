import { cx } from "@/components/assignments/classes";
import type { ProgressStatusBand } from "@/lib/progress";
import { BAND_ROWS } from "./helpers";

export type ClassBandBarsProps = {
  bands: Record<ProgressStatusBand, number>;
  studentCount: number;
  /** `"list"` stacks vertically for `ClassPanel`; `"grid"` spreads across 4 columns (`2x2` below `md`). */
  layout?: "list" | "grid";
  showPrivacyNote?: boolean;
};

/**
 * Shared "Where the class stands" band distribution bars (totals only, never per-student progress).
 */
export function ClassBandBars({
  bands,
  studentCount,
  layout = "list",
  showPrivacyNote = true,
}: ClassBandBarsProps) {
  return (
    <div className="grid gap-2.5">
      {layout === "grid" ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-4 md:grid-cols-4 md:gap-0">
          {BAND_ROWS.map((band, index) => {
            const count = bands[band.key];
            const share =
              studentCount > 0 ? Math.min(100, Math.round((count / studentCount) * 100)) : 0;

            const cellSpacing =
              index === 0
                ? "pr-2 md:pr-5"
                : index === 1
                  ? "border-l border-line pl-4 md:px-5"
                  : index === 2
                    ? "pr-2 md:border-l md:border-line md:px-5"
                    : "border-l border-line pl-4 md:pl-5";

            return (
              <div key={band.key} className={cx("grid min-w-0 gap-2", cellSpacing)}>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="truncate text-small font-bold text-ink">{band.label}</dt>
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
      ) : (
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
      )}

      {showPrivacyNote ? (
        <p className="text-hint text-muted">Totals only. Students&apos; notes stay private.</p>
      ) : null}
    </div>
  );
}
