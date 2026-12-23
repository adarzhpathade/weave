import { cx } from "@/components/assignments/classes";
import type { ClassLowestTopic } from "@/components/faculty/types";
import { clampPercent } from "@/components/subjects/format";

export type LeastCoveredTopicProps = {
  lowestTopic: ClassLowestTopic;
  studentCount: number;
  layout?: "panel" | "wide";
};

/**
 * Shared "Least covered" topic progress indicator with the "Teach again?" tag below 30%.
 */
export function LeastCoveredTopic({
  lowestTopic,
  studentCount,
  layout = "panel",
}: LeastCoveredTopicProps) {
  const lowestPercent = clampPercent(lowestTopic.coveredPercent);
  const teachAgain = studentCount > 0 && lowestPercent < 30;
  const barTone = teachAgain ? "bg-missing" : "bg-ink";

  if (layout === "wide") {
    return (
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
        <p className="min-w-0 flex-1 text-row font-bold break-words text-ink">
          {lowestTopic.title}
        </p>

        <div className="flex flex-wrap items-center gap-3 md:flex-none">
          {teachAgain ? <TeachAgainTag /> : null}

          <div
            role="img"
            aria-label={`${lowestTopic.title}: ${lowestPercent}% of the class`}
            className="h-2 w-full overflow-hidden rounded-pill bg-line sm:w-44 md:w-56 xl:w-64"
          >
            <span
              style={{ width: `${lowestPercent}%` }}
              className={cx("block h-full origin-left animate-grow rounded-pill", barTone)}
            />
          </div>

          <span className="font-mono text-mono whitespace-nowrap text-muted tabular-nums">
            {`${lowestPercent}% of the class`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-2.5">
      <p className="text-row font-bold break-words text-ink">{lowestTopic.title}</p>

      <div
        role="img"
        aria-label={`${lowestTopic.title}: ${lowestPercent}% of the class`}
        className="h-2 w-full overflow-hidden rounded-pill bg-line"
      >
        <span
          style={{ width: `${lowestPercent}%` }}
          className={cx("block h-full origin-left animate-grow rounded-pill", barTone)}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-mono text-muted tabular-nums">
          {`${lowestPercent}% of the class`}
        </span>
        {teachAgain ? <TeachAgainTag /> : null}
      </div>
    </div>
  );
}

function TeachAgainTag() {
  return (
    <span className="inline-flex h-5.5 flex-none items-center gap-1.5 rounded-pill border border-missing px-2 font-mono text-mono-2xs font-medium tracking-status whitespace-nowrap text-ink uppercase before:size-1.5 before:rounded-full before:bg-missing">
      Teach again?
    </span>
  );
}
