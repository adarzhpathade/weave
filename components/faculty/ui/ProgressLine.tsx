import { cx } from "@/components/assignments/classes";
import { clampPercent, statusBand } from "@/components/subjects/format";

export type ProgressLineProps = {
  percent: number;
  /** Optional label placed above the bar (e.g. a unit or topic title). */
  label?: string;
  className?: string;
};

/**
 * 8px ink progress bar paired with its numeric percentage and status band word
 * ("Not started", "Low", "In progress", "Mastered") so progress is never shown by colour alone.
 */
export function ProgressLine({ percent, label, className }: ProgressLineProps) {
  const value = clampPercent(percent);
  const band = statusBand(value);

  if (label) {
    return (
      <div className={cx("grid gap-1.5", className)}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate text-small font-semibold text-ink">{label}</span>
          <span className="flex flex-none items-baseline gap-2">
            <b className="font-display text-small font-extrabold text-ink tabular-nums">{`${value}%`}</b>
            <span className="font-mono text-mono tracking-status whitespace-nowrap text-muted uppercase">
              {band}
            </span>
          </span>
        </div>
        <div
          role="img"
          aria-label={`${label}: ${value}%, ${band}`}
          className="h-2 w-full overflow-hidden rounded-pill bg-line"
        >
          <span
            style={{ width: `${value}%` }}
            className="block h-full origin-left animate-grow rounded-pill bg-ink"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${value}%, ${band}`}
      className={cx("flex items-center gap-3", className)}
    >
      <div aria-hidden="true" className="h-2 min-w-16 flex-1 overflow-hidden rounded-pill bg-line">
        <span
          style={{ width: `${value}%` }}
          className="block h-full origin-left animate-grow rounded-pill bg-ink"
        />
      </div>
      <b aria-hidden="true" className="flex-none font-display text-small font-extrabold text-ink tabular-nums">
        {`${value}%`}
      </b>
      <span
        aria-hidden="true"
        className="flex-none font-mono text-mono tracking-status whitespace-nowrap text-muted uppercase"
      >
        {band}
      </span>
    </div>
  );
}
