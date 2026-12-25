"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyClassCard } from "@/components/faculty/types";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";
import { ArrowIcon } from "@/components/ui/icons";
import { ClassPanel } from "./ClassPanel";
import { classesHeaderLabel, summarizeClasses } from "./helpers";

export type ClassesScreenProps = {
  classes: FacultyClassCard[];
};

const PANEL_ID = "class-panel";

function classCardKey(cls: Pick<FacultyClassCard, "subjectId" | "divisionId">): string {
  return `${cls.subjectId}:${cls.divisionId}`;
}

function classCardButtonId(subjectId: string, divisionId: string): string {
  return `class-card-${subjectId}-${divisionId}`;
}

/**
 * `/faculty/classes` — full-width summary strip + 4-column pastel class cards.
 * Clicking a card opens `ClassPanel` from the right; the card's arrow links straight to the class page.
 */
export function ClassesScreen({ classes }: ClassesScreenProps) {
  const summary = classes.length > 0 ? summarizeClasses(classes) : null;

  const [openKey, setOpenKey] = useState<string | null>(null);
  const openClass = classes.find((cls) => classCardKey(cls) === openKey) ?? null;
  if (openKey !== null && openClass === null) {
    setOpenKey(null);
  }

  // Keeps the last selected class on screen while the panel slides out.
  const [shownClass, setShownClass] = useState<FacultyClassCard | null>(openClass);
  if (openClass !== null && openClass !== shownClass) {
    setShownClass(openClass);
  }

  const closePanel = useCallback(() => setOpenKey(null), []);

  return (
    <>
      <FacultyPage>
        <PageHead label={classesHeaderLabel(classes)} title="Your" muted="classes" />

        {summary ? (
          <dl
            style={step(1)}
            aria-label="Classes summary"
            className="stagger grid animate-fade-up grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-4 sm:grid-cols-3 sm:gap-0"
          >
            <div className="min-w-0 sm:pr-6">
              <dt className="font-mono text-label tracking-label text-muted uppercase">
                Papers to mark
              </dt>
              <dd className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="font-display text-count font-extrabold tracking-display text-ink tabular-nums">
                  {summary.papersToMark}
                </span>
                {summary.papersToMark === 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-hint font-bold text-ink before:size-2 before:rounded-full before:bg-lime">
                    All marked
                  </span>
                ) : null}
              </dd>
            </div>

            <div className="min-w-0 border-l border-line pl-4 sm:px-6">
              <dt className="font-mono text-label tracking-label text-muted uppercase">
                Students
              </dt>
              <dd className="mt-1 font-display text-count font-extrabold tracking-display text-ink tabular-nums">
                {summary.studentsTotal}
              </dd>
            </div>

            <div className="col-span-2 min-w-0 border-t border-line pt-3 sm:col-span-1 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
              <dt className="font-mono text-label tracking-label text-muted uppercase">
                Open assignments
              </dt>
              <dd className="mt-1 font-display text-count font-extrabold tracking-display text-ink tabular-nums">
                {summary.openAssignments}
              </dd>
            </div>
          </dl>
        ) : null}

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
            {classes.map((cls, index) => {
              const key = classCardKey(cls);
              const isOpen = key === openKey;
              return (
                <ClassFolderCard
                  key={key}
                  cls={cls}
                  index={index}
                  open={isOpen}
                  onToggle={() => setOpenKey((current) => (current === key ? null : key))}
                />
              );
            })}
          </ul>
        )}
      </FacultyPage>

      <ClassPanel
        id={PANEL_ID}
        open={openClass !== null}
        cls={shownClass}
        returnFocusId={
          shownClass ? classCardButtonId(shownClass.subjectId, shownClass.divisionId) : undefined
        }
        onClose={closePanel}
      />
    </>
  );
}

function ClassFolderCard({
  cls,
  index,
  open,
  onToggle,
}: {
  cls: FacultyClassCard;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const percent = clampPercent(cls.averagePercent);
  const band = statusBand(percent);
  const classHref = `/faculty/classes/${cls.subjectId}/${cls.divisionId}`;

  return (
    <li style={step(index)} className="min-w-0 animate-lift delay-list">
      <div
        className={cx(
          "group relative flex h-full min-h-96 min-w-0 flex-col justify-between gap-6 rounded-scard p-6 text-on-sub transition-transform duration-base ease-spring hover:-translate-y-2 hover:shadow-float focus-within:-translate-y-2 focus-within:shadow-float md:min-h-110 xl:p-5 2xl:p-6",
          subjectBg(cls.colorIndex),
          open && "-translate-y-2 shadow-float ring-2 ring-ink",
        )}
      >
        <Link
          href={classHref}
          data-panel-trigger
          aria-label={`Open ${cls.subjectName}, ${cls.divisionName}`}
          className="absolute top-5 right-5 z-10 grid size-11 place-items-center rounded-full bg-night text-on-night transition-transform duration-base ease-spring hover:scale-105 focus-visible:scale-105 active:scale-95 lg:size-10"
        >
          <ArrowIcon className="size-4.5" />
        </Link>

        <div className="grid gap-2 pr-12">
          <span className="truncate font-mono text-mono font-medium tracking-status uppercase opacity-70">
            {`${cls.subjectCode} · ${cls.subjectShort}`}
          </span>
          <h2 className="font-display text-card-name font-extrabold tracking-row break-words">
            <button
              type="button"
              id={classCardButtonId(cls.subjectId, cls.divisionId)}
              data-panel-trigger
              aria-expanded={open}
              aria-controls={PANEL_ID}
              aria-label={`${cls.subjectName}, ${cls.divisionName} summary`}
              onClick={onToggle}
              className="rounded-xs text-left after:absolute after:inset-0 after:z-1 after:rounded-scard"
            >
              {cls.subjectName}
            </button>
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
      </div>
    </li>
  );
}
