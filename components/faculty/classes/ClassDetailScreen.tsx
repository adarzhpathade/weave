"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyClassDetail } from "@/components/faculty/types";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SegmentedToggle } from "@/components/faculty/ui/SegmentedToggle";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";
import { BackIcon } from "@/components/subjects/icons";
import { PlusIcon } from "@/components/ui/icons";
import { ClassAssignmentsTab } from "./ClassAssignmentsTab";
import { ClassDetailSide } from "./ClassDetailSide";
import { ClassProgressTab } from "./ClassProgressTab";
import { ClassStudentsTab } from "./ClassStudentsTab";
import { CLASS_TAB_OPTIONS, type ClassTab, findLowestTopic, newAssignmentHref } from "./helpers";

export type ClassDetailScreenProps = {
  detail: FacultyClassDetail;
  initialTab: ClassTab;
};

/**
 * `/faculty/classes/[subjectId]/[divisionId]` — full-width pastel hero band,
 * segmented Progress / Assignments / Students toggle synced with `?tab=`, full-width tab body,
 * and persistent class progress summary + least-covered topic in the `FacultyPage` sidebar.
 */
export function ClassDetailScreen({ detail, initialTab }: ClassDetailScreenProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<ClassTab>(initialTab);

  // Sync tab state when navigation updates `?tab=`.
  const [lastInitialTab, setLastInitialTab] = useState(initialTab);
  if (initialTab !== lastInitialTab) {
    setLastInitialTab(initialTab);
    setTab(initialTab);
  }

  const handleTabChange = useCallback(
    (next: ClassTab) => {
      if (next === tab) return;
      setTab(next);
      router.replace(`${pathname}?tab=${next}`, { scroll: false });
    },
    [pathname, router, tab],
  );

  const averagePercent = clampPercent(detail.averagePercent);
  const band = statusBand(averagePercent);
  const createHref = newAssignmentHref(detail.subjectId, detail.divisionId);
  const lowestTopic = findLowestTopic(detail.units, detail.studentCount);

  return (
    <FacultyPage
      side={
        <ClassDetailSide
          bands={detail.bands}
          studentCount={detail.studentCount}
          lowestTopic={lowestTopic}
        />
      }
      sideLabel="Class progress summary"
    >
      <header
        style={step(0)}
        className={cx(
          "stagger grid animate-fade-up gap-4 rounded-hero px-5 py-5 text-on-sub md:px-6",
          subjectBg(detail.colorIndex),
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/faculty/classes"
              aria-label="Back to classes"
              className="grid size-10 flex-none place-items-center rounded-full border border-line bg-surface text-ink transition duration-fast ease-out hover:border-ink active:scale-90"
            >
              <BackIcon className="size-5" />
            </Link>
            <span className="truncate font-mono text-label tracking-label uppercase opacity-75">
              {`${detail.subjectCode} · ${detail.subjectShort}`}
            </span>
          </div>

          <Link
            href={createHref}
            className="inline-flex h-10 flex-none items-center gap-2 rounded-pill bg-night px-4.5 text-small font-bold text-on-night transition duration-fast ease-out hover:opacity-90 active:scale-95"
          >
            <PlusIcon className="size-4" />
            <span>New assignment</span>
          </Link>
        </div>

        <h1 className="font-display text-hero-title font-black tracking-display break-words">
          {detail.subjectName} <span className="opacity-60">{detail.divisionName}</span>
        </h1>

        <dl className="grid grid-cols-2 gap-y-3 border-t border-current pt-3 sm:grid-cols-4">
          <div className="min-w-0 pr-4">
            <dt className="font-mono text-mono tracking-label uppercase opacity-70">Class average</dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-stat font-extrabold tracking-snug tabular-nums">
                {`${averagePercent}%`}
              </span>
              <span className="font-mono text-mono tracking-status uppercase opacity-75">{band}</span>
            </dd>
          </div>

          <div className="min-w-0 border-l border-current pr-4 pl-4">
            <dt className="font-mono text-mono tracking-label uppercase opacity-70">Students</dt>
            <dd className="mt-1 text-stat font-extrabold tracking-snug tabular-nums">
              {detail.studentCount}
            </dd>
          </div>

          <div className="min-w-0 pr-4 sm:border-l sm:border-current sm:pl-4">
            <dt className="font-mono text-mono tracking-label uppercase opacity-70">Open</dt>
            <dd className="mt-1 text-stat font-extrabold tracking-snug tabular-nums">
              {detail.openAssignments}
            </dd>
          </div>

          <div className="min-w-0 border-l border-current pl-4">
            <dt className="font-mono text-mono tracking-label uppercase opacity-70">To mark</dt>
            <dd className="mt-1 text-stat font-extrabold tracking-snug tabular-nums">
              {detail.papersToMark}
            </dd>
          </div>
        </dl>
      </header>

      <div style={step(1)} className="stagger flex animate-fade-up items-center justify-between gap-3">
        <SegmentedToggle
          label="Class section"
          options={CLASS_TAB_OPTIONS}
          value={tab}
          onChange={handleTabChange}
        />
      </div>

      {tab === "progress" ? (
        <ClassProgressTab
          key={`${detail.subjectId}-${detail.divisionId}`}
          units={detail.units}
          studentCount={detail.studentCount}
        />
      ) : tab === "assignments" ? (
        <ClassAssignmentsTab
          subjectId={detail.subjectId}
          divisionId={detail.divisionId}
          now={detail.now}
          assignments={detail.assignments}
        />
      ) : (
        <ClassStudentsTab roster={detail.roster} />
      )}
    </FacultyPage>
  );
}
