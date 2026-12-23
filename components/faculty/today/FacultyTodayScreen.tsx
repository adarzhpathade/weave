import Link from "next/link";
import { greetingName, step } from "@/components/faculty/format";
import type { FacultyTodayData } from "@/components/faculty/types";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { formatToday, greetingWord, toDate } from "@/components/nav/time";
import { PlusIcon } from "@/components/ui/icons";
import { TodayHero } from "./TodayHero";
import { TodayWorkspace } from "./TodayWorkspace";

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
 * Faculty Today dashboard (`/faculty`): full-width layout with header + quick-create links,
 * greeting, dark marking hero, "Your classes" tiles, and a 2/3 + 1/3 row of
 * "Due this week" and "Last announcement" whose rows open side panels from the right.
 */
export function FacultyTodayScreen({ facultyName, data }: FacultyTodayScreenProps) {
  const nowDate = toDate(data.now);
  const displayName = greetingName(facultyName) || facultyName;
  const hasClasses = data.classes.length > 0;

  const headerAndGreeting = (
    <>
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

      <h1
        style={step(1)}
        className="stagger animate-fade-up font-display text-greet font-extrabold tracking-display break-words text-ink"
      >
        <span className="text-muted">{greetingWord(nowDate)},</span>
        <br />
        <span>{displayName}</span>
      </h1>
    </>
  );

  if (!hasClasses) {
    return (
      <FacultyPage>
        {headerAndGreeting}
        <div style={step(2)} className="stagger animate-fade-up">
          <EmptyState
            title="No classes assigned yet"
            body="You don't teach any classes yet. Ask the department to add you."
          />
        </div>
      </FacultyPage>
    );
  }

  return (
    <TodayWorkspace
      now={data.now}
      classes={data.classes}
      upcoming={data.upcoming}
      lastAnnouncement={data.lastAnnouncement}
    >
      {headerAndGreeting}
      <TodayHero
        toMark={data.toMark}
        assignmentsToMark={data.assignmentsToMark}
        nextDue={data.upcoming[0] ?? null}
        now={data.now}
      />
    </TodayWorkspace>
  );
}
