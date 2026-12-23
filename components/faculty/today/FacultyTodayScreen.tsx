import Link from "next/link";
import { greetingName, step } from "@/components/faculty/format";
import type { FacultyTodayData } from "@/components/faculty/types";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { formatToday, greetingWord, toDate } from "@/components/nav/time";
import { PlusIcon } from "@/components/ui/icons";
import { ClassTiles } from "./ClassTiles";
import { LastAnnouncement } from "./LastAnnouncement";
import { TodayHero } from "./TodayHero";
import { UpcomingList } from "./UpcomingList";

export type FacultyTodayScreenProps = {
  facultyName: string;
  data: FacultyTodayData;
};

function semesterLabel(data: FacultyTodayData): string {
  const semesters = Array.from(new Set(data.classes.map((cls) => cls.semester))).sort((a, b) => a - b);
  if (semesters.length === 0) return "Semester 5";
  if (semesters.length === 1) return `Semester ${semesters[0]}`;
  return `Semesters ${semesters.join(", ")}`;
}

/**
 * Faculty Today dashboard (`/faculty`): full-width main content (compact header with
 * quick-create actions, greeting, dark marking hero, "Due this week" list) paired with
 * `ClassTiles` and `LastAnnouncement` in the `FacultyPage` sidebar.
 */
export function FacultyTodayScreen({ facultyName, data }: FacultyTodayScreenProps) {
  const nowDate = toDate(data.now);
  const displayName = greetingName(facultyName) || facultyName;
  const hasClasses = data.classes.length > 0;

  const sideContent = hasClasses ? (
    <div className="grid min-w-0 gap-6">
      <ClassTiles classes={data.classes} />
      <LastAnnouncement announcement={data.lastAnnouncement} now={data.now} />
    </div>
  ) : undefined;

  return (
    <FacultyPage side={sideContent} sideLabel="Classes and announcements">
      <header
        style={step(0)}
        className="stagger flex animate-fade-up flex-wrap items-center justify-between gap-3"
      >
        <span className="truncate font-mono text-label tracking-label text-muted uppercase">
          {`${formatToday(nowDate)} · ${semesterLabel(data)}`}
        </span>

        {hasClasses ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/faculty/announcements?new=1"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-pill stroke-field border-line bg-transparent px-4.5 text-small font-bold whitespace-nowrap text-ink transition-[transform,border-color,background-color] duration-fast ease-out select-none hover:border-ink hover:bg-surface active:scale-95"
            >
              New announcement
            </Link>
            <Link
              href="/faculty/assignments/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-pill bg-ink px-4.5 text-small font-bold whitespace-nowrap text-app transition-[transform,opacity] duration-fast ease-out select-none hover:opacity-90 active:scale-95"
            >
              <PlusIcon className="size-4" />
              <span>New assignment</span>
            </Link>
          </div>
        ) : null}
      </header>

      <div className="grid min-w-0 gap-6">
        <h1
          style={step(1)}
          className="stagger animate-fade-up font-display text-greet font-extrabold tracking-display break-words text-ink"
        >
          <span className="text-muted">{greetingWord(nowDate)},</span>
          <br />
          <span>{displayName}</span>
        </h1>

        {!hasClasses ? (
          <div style={step(2)} className="stagger animate-fade-up">
            <EmptyState
              title="No classes assigned yet"
              body="You don't teach any classes yet. Ask the department to add you."
            />
          </div>
        ) : (
          <>
            <TodayHero
              toMark={data.toMark}
              assignmentsToMark={data.assignmentsToMark}
              nextDue={data.upcoming[0] ?? null}
              now={data.now}
            />

            <UpcomingList items={data.upcoming} />
          </>
        )}
      </div>
    </FacultyPage>
  );
}
