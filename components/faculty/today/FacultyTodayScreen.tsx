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
 * Faculty Today dashboard (`/faculty`): compact header with quick-create actions,
 * two-column desktop grid (`grid-cols-faculty` at >=1280px, narrowed side at 1024px,
 * single-column stack below 768px), marking hero, upcoming week, classes and last announcement.
 */
export function FacultyTodayScreen({ facultyName, data }: FacultyTodayScreenProps) {
  const nowDate = toDate(data.now);
  const displayName = greetingName(facultyName) || facultyName;
  const hasClasses = data.classes.length > 0;

  return (
    <FacultyPage>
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

      {!hasClasses ? (
        <div className="grid min-w-0 gap-6">
          <h1
            style={step(1)}
            className="stagger animate-fade-up font-display text-greet font-extrabold tracking-display break-words text-ink"
          >
            <span className="text-muted">{greetingWord(nowDate)},</span>
            <br />
            <span>{displayName}</span>
          </h1>

          <div style={step(2)} className="stagger animate-fade-up">
            <EmptyState
              title="No classes assigned yet"
              body="You don't teach any classes yet. Ask the department to add you."
            />
          </div>
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-12 md:items-start md:gap-6 xl:grid-cols-faculty xl:gap-7">
          <div className="grid min-w-0 gap-6 md:col-span-7 lg:col-span-8 xl:col-auto">
            <h1
              style={step(1)}
              className="stagger animate-fade-up font-display text-greet font-extrabold tracking-display break-words text-ink"
            >
              <span className="text-muted">{greetingWord(nowDate)},</span>
              <br />
              <span>{displayName}</span>
            </h1>

            <TodayHero
              toMark={data.toMark}
              assignmentsToMark={data.assignmentsToMark}
              nextDue={data.upcoming[0] ?? null}
              now={data.now}
            />

            <UpcomingList items={data.upcoming} />
          </div>

          <aside className="grid min-w-0 gap-6 md:sticky md:top-8 md:col-span-5 md:border-l md:border-line md:pl-6 lg:col-span-4 xl:col-auto xl:pl-7">
            <ClassTiles classes={data.classes} />
            <LastAnnouncement announcement={data.lastAnnouncement} now={data.now} />
          </aside>
        </div>
      )}
    </FacultyPage>
  );
}
