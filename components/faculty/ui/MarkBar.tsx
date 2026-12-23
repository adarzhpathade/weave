import { cx } from "@/components/assignments/classes";

export type MarkBarProps = {
  submitted: number;
  late: number;
  notSubmitted: number;
  total: number;
  /** Renders the mono summary line below the bar ("18 submitted · 4 late · 2 not submitted · 6 left"). */
  legend?: boolean;
  className?: string;
};

function nonNeg(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

/**
 * 8px segmented marking progress bar (lime = submitted, amber = late, red = not submitted,
 * hairline = unmarked) with an accessible text description and optional mono legend.
 */
export function MarkBar({ submitted, late, notSubmitted, total, legend = false, className }: MarkBarProps) {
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
    { key: "left", count: left, tone: "bg-line" },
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
    <div className={cx("grid gap-1.5", className)}>
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-2 w-full gap-0.5 overflow-hidden rounded-pill"
      >
        {denom === 0 ? (
          <span className="h-full w-full rounded-pill bg-line" />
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
      {legend ? (
        <span className="font-mono text-mono text-muted tabular-nums">{legendText}</span>
      ) : null}
    </div>
  );
}
