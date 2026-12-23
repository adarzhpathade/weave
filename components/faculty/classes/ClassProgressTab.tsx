"use client";

import { useId, useState, type ComponentProps } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { ClassLowestTopic, ClassUnitProgress } from "@/components/faculty/types";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { Section } from "@/components/faculty/ui/Section";
import { clampPercent } from "@/components/subjects/format";
import type { ProgressStatusBand } from "@/lib/progress";
import { ClassBandBars } from "./ClassBandBars";
import { LeastCoveredTopic } from "./LeastCoveredTopic";

export type ClassProgressTabProps = {
  bands: Record<ProgressStatusBand, number>;
  lowestTopic: ClassLowestTopic | null;
  units: ClassUnitProgress[];
  studentCount: number;
};

/**
 * Progress tab on class detail: 4-column class status bands + least covered topic above
 * the full-width hairline unit accordion with topic coverage bars ("TEACH AGAIN?" under 30%).
 */
export function ClassProgressTab({
  bands,
  lowestTopic,
  units,
  studentCount,
}: ClassProgressTabProps) {
  const [openUnits, setOpenUnits] = useState<Set<string>>(() => new Set(units[0] ? [units[0].id] : []));

  function toggleUnit(unitId: string) {
    setOpenUnits((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) next.delete(unitId);
      else next.add(unitId);
      return next;
    });
  }

  return (
    <div className="grid gap-6">
      <Section title="Where the class stands" className="border-t-0 pt-0">
        <ClassBandBars bands={bands} studentCount={studentCount} layout="grid" />
      </Section>

      {lowestTopic !== null ? (
        <Section title="Least covered">
          <LeastCoveredTopic
            lowestTopic={lowestTopic}
            studentCount={studentCount}
            layout="wide"
          />
        </Section>
      ) : null}

      <Section title="Units" count={units.length}>
        {units.length === 0 ? (
          <EmptyState
            title="No syllabus units yet"
            body="Units and topics appear here once the department adds the syllabus for this subject."
          />
        ) : (
          <ul aria-label="Units" className="border-t border-line">
            {units.map((unit, index) => (
              <UnitAccordionRow
                key={unit.id}
                unit={unit}
                index={index}
                studentCount={studentCount}
                open={openUnits.has(unit.id)}
                onToggle={() => toggleUnit(unit.id)}
              />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

type UnitAccordionRowProps = {
  unit: ClassUnitProgress;
  index: number;
  studentCount: number;
  open: boolean;
  onToggle: () => void;
};

function UnitAccordionRow({ unit, index, studentCount, open, onToggle }: UnitAccordionRowProps) {
  const topicsId = useId();
  const unitPercent = clampPercent(unit.averagePercent);
  const unitBarTone = unitPercent > 75 ? "bg-lime" : "bg-ink";

  return (
    <li style={step(index)} className="animate-lift border-b border-line delay-list">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={topicsId}
        onClick={onToggle}
        className="group grid w-full gap-2.5 rounded-sm px-2 py-4 text-left transition-colors duration-fast hover:bg-surface focus-visible:bg-surface"
      >
        <span className="flex items-center gap-4">
          <span className="w-7 flex-none font-mono text-label tracking-label text-muted tabular-nums uppercase">
            {String(unit.order).padStart(2, "0")}
          </span>
          <span className="min-w-0 flex-1 text-row font-bold text-ink break-words">
            {unit.title}
          </span>
          <span
            aria-hidden="true"
            className="hidden h-2 w-44 flex-none overflow-hidden rounded-pill bg-line md:block md:w-56 xl:w-72"
          >
            <span
              style={{ width: `${unitPercent}%` }}
              className={cx("block h-full origin-left animate-grow rounded-pill", unitBarTone)}
            />
          </span>
          <span className="w-12 flex-none text-right font-display text-row font-extrabold text-ink tabular-nums">
            {`${unitPercent}%`}
          </span>
          <ChevronDownIcon
            className={cx(
              "size-4.5 flex-none text-muted transition-transform duration-base ease-out group-hover:text-ink",
              open && "rotate-180 text-ink",
            )}
          />
        </span>

        <span aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-pill bg-line md:hidden">
          <span
            style={{ width: `${unitPercent}%` }}
            className={cx("block h-full origin-left animate-grow rounded-pill", unitBarTone)}
          />
        </span>
      </button>

      <div id={topicsId} className={cx("rows-collapse", open && "rows-expand")}>
        <div inert={!open} className="min-h-0 overflow-hidden">
          {unit.topics.length === 0 ? (
            <p className="border-t border-line py-3 pr-2 pl-2 text-topic text-muted sm:pl-13">
              No topics in this unit yet.
            </p>
          ) : (
            <ul className="pb-2">
              {unit.topics.map((topic) => {
                const topicPercent = clampPercent(topic.coveredPercent);
                const teachAgain = studentCount > 0 && topicPercent < 30;
                const topicBarTone = teachAgain
                  ? "bg-missing"
                  : topicPercent > 75
                    ? "bg-lime"
                    : "bg-ink";

                return (
                  <li
                    key={topic.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5 pr-2 pl-2 sm:pl-13"
                  >
                    <span className="min-w-0 flex-1 text-topic font-semibold text-ink break-words">
                      {topic.title}
                    </span>
                    <div className="flex flex-none flex-wrap items-center gap-3">
                      {teachAgain ? (
                        <span className="inline-flex h-5.5 flex-none items-center gap-1.5 rounded-pill border border-missing px-2 font-mono text-mono-2xs font-medium tracking-status whitespace-nowrap text-ink uppercase before:size-1.5 before:rounded-full before:bg-missing">
                          Teach again?
                        </span>
                      ) : null}
                      <span
                        aria-hidden="true"
                        className="hidden h-1.5 w-28 flex-none overflow-hidden rounded-pill bg-line sm:block sm:w-32 xl:w-44"
                      >
                        <span
                          style={{ width: `${topicPercent}%` }}
                          className={cx("block h-full origin-left animate-grow rounded-pill", topicBarTone)}
                        />
                      </span>
                      <span className="w-32 flex-none text-right font-mono text-mono text-muted tabular-nums whitespace-nowrap">
                        {`${topicPercent}% of the class`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

function ChevronDownIcon({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <path
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m6 9.5 6 6 6-6"
      />
    </svg>
  );
}
