"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { AssignmentPanel } from "@/components/faculty/assignments/AssignmentPanel";
import { ExportCsvButton } from "@/components/faculty/export/ExportCsvButton";
import { step } from "@/components/faculty/format";
import type {
  ClassRosterRow,
  FacultyAssignmentRow,
  FacultyClassDetail,
} from "@/components/faculty/types";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SegmentedToggle } from "@/components/faculty/ui/SegmentedToggle";
import { clampPercent, statusBand, subjectBg } from "@/components/subjects/format";
import { BackIcon } from "@/components/subjects/icons";
import { PlusIcon } from "@/components/ui/icons";
import { ClassAssignmentsTab, classAssignmentRowButtonId } from "./ClassAssignmentsTab";
import { ClassProgressTab } from "./ClassProgressTab";
import { ClassStudentsTab, classStudentRowButtonId } from "./ClassStudentsTab";
import { CLASS_TAB_OPTIONS, type ClassTab, newAssignmentHref } from "./helpers";
import { StudentWorkPanel } from "./StudentWorkPanel";

export type ClassDetailScreenProps = {
  detail: FacultyClassDetail;
  initialTab: ClassTab;
};

const ASSIGNMENT_PANEL_ID = "class-assignment-panel";
const STUDENT_PANEL_ID = "class-student-panel";

/**
 * `/faculty/classes/[subjectId]/[divisionId]` — full-width pastel hero band,
 * segmented Progress / Assignments / Students toggle synced with `?tab=`, full-width tab body,
 * and slide-out panels for assignment details and student past-assignment work.
 */
export function ClassDetailScreen({ detail, initialTab }: ClassDetailScreenProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<ClassTab>(initialTab);
  const [openAssignmentId, setOpenAssignmentId] = useState<string | null>(null);
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);

  // Sync tab state when navigation updates `?tab=`, closing any open panel.
  const [lastInitialTab, setLastInitialTab] = useState(initialTab);
  if (initialTab !== lastInitialTab) {
    setLastInitialTab(initialTab);
    setTab(initialTab);
    setOpenAssignmentId(null);
    setOpenStudentId(null);
  }

  const openAssignment =
    tab === "assignments"
      ? (detail.assignments.find((row) => row.id === openAssignmentId) ?? null)
      : null;
  if (openAssignmentId !== null && openAssignment === null) {
    setOpenAssignmentId(null);
  }

  // Keeps the last assignment's details on screen while the panel slides out.
  const [shownAssignment, setShownAssignment] = useState<FacultyAssignmentRow | null>(openAssignment);
  if (openAssignment !== null && openAssignment !== shownAssignment) {
    setShownAssignment(openAssignment);
  }

  const openStudent =
    tab === "students"
      ? (detail.roster.find((row) => row.studentId === openStudentId) ?? null)
      : null;
  if (openStudentId !== null && openStudent === null) {
    setOpenStudentId(null);
  }

  // Keeps the last student's details on screen while the panel slides out.
  const [shownStudent, setShownStudent] = useState<ClassRosterRow | null>(openStudent);
  if (openStudent !== null && openStudent !== shownStudent) {
    setShownStudent(openStudent);
  }

  const handleTabChange = useCallback(
    (next: ClassTab) => {
      if (next === tab) return;
      setTab(next);
      setOpenAssignmentId(null);
      setOpenStudentId(null);
      router.replace(`${pathname}?tab=${next}`, { scroll: false });
    },
    [pathname, router, tab],
  );

  const closeAssignmentPanel = useCallback(() => setOpenAssignmentId(null), []);
  const closeStudentPanel = useCallback(() => setOpenStudentId(null), []);

  const averagePercent = clampPercent(detail.averagePercent);
  const band = statusBand(averagePercent);
  const createHref = newAssignmentHref(detail.subjectId, detail.divisionId);

  return (
    <>
      <FacultyPage>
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
                className="grid size-11 flex-none place-items-center rounded-full border border-line bg-surface text-ink transition duration-fast ease-out hover:border-ink active:scale-90 lg:size-10"
              >
                <BackIcon className="size-5" />
              </Link>
              <span className="truncate font-mono text-label tracking-label uppercase opacity-75">
                {`${detail.subjectCode} · ${detail.subjectShort}`}
              </span>
            </div>

            <Link
              href={createHref}
              className="inline-flex h-11 flex-none items-center gap-2 rounded-pill bg-night px-4.5 text-small font-bold text-on-night transition duration-fast ease-out hover:opacity-90 active:scale-95 lg:h-10"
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

        <div style={step(1)} className="stagger flex animate-fade-up flex-wrap items-center justify-between gap-3">
          <SegmentedToggle
            label="Class section"
            options={CLASS_TAB_OPTIONS}
            value={tab}
            onChange={handleTabChange}
          />
          <ExportCsvButton
            target={{ kind: "class", subjectId: detail.subjectId, divisionId: detail.divisionId }}
            label="Download marks"
          />
        </div>

        {tab === "progress" ? (
          <ClassProgressTab
            key={`${detail.subjectId}-${detail.divisionId}`}
            bands={detail.bands}
            lowestTopic={detail.lowestTopic}
            units={detail.units}
            studentCount={detail.studentCount}
          />
        ) : tab === "assignments" ? (
          <ClassAssignmentsTab
            subjectId={detail.subjectId}
            divisionId={detail.divisionId}
            now={detail.now}
            assignments={detail.assignments}
            openAssignmentId={openAssignment?.id ?? null}
            panelId={ASSIGNMENT_PANEL_ID}
            onSelectAssignment={setOpenAssignmentId}
          />
        ) : (
          <ClassStudentsTab
            roster={detail.roster}
            openStudentId={openStudent?.studentId ?? null}
            panelId={STUDENT_PANEL_ID}
            onSelectStudent={setOpenStudentId}
          />
        )}
      </FacultyPage>

      <AssignmentPanel
        id={ASSIGNMENT_PANEL_ID}
        open={openAssignment !== null}
        row={shownAssignment}
        now={detail.now}
        returnFocusId={
          shownAssignment ? classAssignmentRowButtonId(shownAssignment.id) : undefined
        }
        onClose={closeAssignmentPanel}
      />

      <StudentWorkPanel
        id={STUDENT_PANEL_ID}
        open={openStudent !== null}
        student={shownStudent}
        now={detail.now}
        returnFocusId={
          shownStudent ? classStudentRowButtonId(shownStudent.studentId) : undefined
        }
        onClose={closeStudentPanel}
      />
    </>
  );
}
