"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { HomeData, HomeDueNext, HomeLastNote, HomeProgressSummary, HomeWeekItem } from "@/lib/db/queries";
import { useShell } from "@/components/nav/AppShell";
import {
  calendarDaysBetween,
  formatDayNumber,
  formatEdited,
  formatToday,
  formatWeekday,
  greetingWord,
  toDate,
} from "@/components/nav/time";
import { statusBand, subjectBg } from "@/components/subjects/format";
import { ArrowIcon, BellIcon, PlusIcon } from "@/components/ui/icons";
import { Countdown } from "./Countdown";

const WEEK_ITEMS_LIMIT = 4;

function step(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}

function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.charAt(0) ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.charAt(0) ?? "") : "";
  return `${first}${last}`.toUpperCase() || "?";
}

export function HomeScreen({ home, now }: { home: HomeData; now: string }) {
  const serverNow = new Date(now);
  const { student, unreadCount, notificationsOpen, openNotifications } = useShell();

  return (
    <main className="@container mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen">
      <div style={step(0)} className="stagger flex animate-fade-up items-center justify-between gap-2.5">
        <span className="font-mono text-label tracking-label text-muted uppercase">
          {`${formatToday(serverNow)} · ${home.student.divisionCode}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openNotifications}
            aria-haspopup="dialog"
            aria-expanded={notificationsOpen}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} new` : "Notifications"}
            className="relative grid size-11 place-items-center rounded-full border border-line bg-surface text-ink transition-transform duration-fast ease-out active:scale-92 lg:size-10"
          >
            <BellIcon className="size-4.75" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-0.75 -right-0.75 grid h-4.5 min-w-4.5 place-items-center rounded-pill border-2 border-app bg-accent px-1.25 text-mono-2xs font-extrabold text-on-accent"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </button>
          <Link
            href="/profile"
            aria-label={`Profile, ${student.fullName}`}
            className="grid size-11 flex-none place-items-center rounded-full bg-sub-1 text-small font-extrabold text-on-sub transition-transform duration-fast ease-out active:scale-92 lg:size-10"
          >
            {initials(student.fullName)}
          </Link>
        </div>
      </div>

      <h1
        style={step(1)}
        className="stagger mt-0.5 mb-1 animate-fade-up font-display text-greet font-extrabold tracking-display"
      >
        <span className="text-muted">{greetingWord(serverNow)},</span>
        <br />
        {home.student.firstName}
      </h1>

      <DueNextCard due={home.dueNext} serverNow={serverNow} />

      <ProgressCard semester={home.student.semester} progress={home.progress} />

      <WeekCard items={home.thisWeek} />

      <KeepWritingCard note={home.lastNote} serverNow={serverNow} />
    </main>
  );
}

function DueNextCard({ due, serverNow }: { due: HomeDueNext | null; serverNow: Date }) {
  return (
    <section
      style={step(2)}
      aria-label="Due next"
      className="stagger animate-fade-up rounded-md border border-night-line bg-night p-5 text-on-night shadow-float"
    >
      {due ? (
        <Link
          href={`/assignments?open=${due.id}`}
          className="group grid gap-3.5 rounded-xs transition-transform duration-fast ease-out active:scale-98"
        >
          <div className="flex items-center justify-between gap-2.5">
            <h2 className="flex items-center gap-2 font-mono text-label tracking-label text-on-night/70 uppercase before:size-2 before:flex-none before:rounded-full before:bg-lime">
              {`Due next · ${due.subjectShort}`}
            </h2>
            <DueChip due={due} serverNow={serverNow} />
          </div>
          <p className="text-title font-extrabold tracking-title break-words text-on-night">{due.title}</p>
          <div className="flex items-end justify-between gap-3 border-t border-night-line pt-3.5">
            <Countdown target={toDate(due.dueAt)} serverNow={serverNow} />
            <span className="inline-flex h-9 flex-none items-center gap-1.5 rounded-pill bg-lime px-3.5 text-hint font-extrabold text-on-lime transition-transform duration-fast ease-out group-hover:translate-x-0.5">
              Open
              <ArrowIcon className="size-3.5" />
            </span>
          </div>
        </Link>
      ) : (
        <Link
          href="/assignments"
          className="group grid gap-3.5 rounded-xs transition-transform duration-fast ease-out active:scale-98"
        >
          <div className="flex items-center justify-between gap-2.5">
            <h2 className="flex items-center gap-2 font-mono text-label tracking-label text-on-night/70 uppercase before:size-2 before:flex-none before:rounded-full before:bg-lime">
              Due next
            </h2>
          </div>
          <div className="grid gap-1">
            <p className="text-title font-extrabold tracking-title text-on-night">All caught up</p>
            <p className="text-small text-on-night/65">Nothing due right now. Enjoy the quiet.</p>
          </div>
          <div className="flex justify-end border-t border-night-line pt-3.5">
            <span className="inline-flex h-9 flex-none items-center gap-1.5 rounded-pill bg-lime px-3.5 text-hint font-extrabold text-on-lime transition-transform duration-fast ease-out group-hover:translate-x-0.5">
              Assignments
              <ArrowIcon className="size-3.5" />
            </span>
          </div>
        </Link>
      )}
    </section>
  );
}

// Status chip next to "Due next": amber for today/tomorrow (kit .status.late), dark-outlined otherwise.
function DueChip({ due, serverNow }: { due: HomeDueNext; serverNow: Date }) {
  const dueAt = toDate(due.dueAt);
  const days = calendarDaysBetween(serverNow, dueAt);
  const base =
    "inline-flex h-6.5 items-center rounded-pill px-2.75 font-mono text-mono font-medium tracking-status whitespace-nowrap uppercase";
  if (days <= 0) return <span className={`${base} bg-late text-on-status`}>Today</span>;
  if (days === 1) return <span className={`${base} bg-late text-on-status`}>Tomorrow</span>;
  return <span className={`${base} border border-night-line text-on-night`}>{`Due ${formatWeekday(dueAt)}`}</span>;
}

function ProgressCard({ semester, progress }: { semester: number; progress: HomeProgressSummary }) {
  return (
    <section style={step(3)} className="stagger grid animate-fade-up gap-3.5 rounded-md border border-line bg-surface p-4.5">
      <div className="flex items-center justify-between gap-2.5">
        <h2 className="font-mono text-label tracking-label text-muted uppercase">{`Semester ${semester} progress`}</h2>
        <Link href="/subjects" className="-mr-2 inline-flex min-h-11 items-center gap-1 px-2 text-hint font-bold text-ink lg:mr-0 lg:min-h-0 lg:px-0">
          Subjects
          <ArrowIcon className="size-3.5" />
        </Link>
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <b className="font-display text-stat font-extrabold tracking-title tabular-nums">
            {`${progress.semesterPercent}%`}
          </b>
          <span className="font-mono text-mono tracking-status text-muted uppercase">
            {statusBand(progress.semesterPercent)}
          </span>
        </div>
        <span className="text-hint font-semibold text-muted tabular-nums">
          {`${progress.coveredTopics} of ${progress.totalTopics} topics`}
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-pill bg-line" aria-hidden="true">
        <div
          className="h-full origin-left animate-grow rounded-pill bg-ink"
          style={{ width: `${progress.semesterPercent}%` }}
        />
      </div>

      {progress.subjects.length > 0 ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {progress.subjects.map((subject) => (
            <Link
              key={subject.id}
              href={`/subjects/${subject.id}`}
              aria-label={`${subject.name}: ${subject.percent}%, ${statusBand(subject.percent)}`}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-sm px-3 py-2.5 text-on-sub transition-transform duration-fast ease-out active:scale-96 lg:min-h-0 ${subjectBg(subject.colorIndex)}`}
            >
              <span className="truncate text-small font-extrabold">{subject.shortName}</span>
              <span className="font-mono text-hint font-extrabold tabular-nums">{`${subject.percent}%`}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-small text-muted">No subjects in this semester yet.</p>
      )}
    </section>
  );
}

function WeekCard({ items }: { items: HomeWeekItem[] }) {
  const visible = items.slice(0, WEEK_ITEMS_LIMIT);
  return (
    <section style={step(4)} className="stagger grid animate-fade-up gap-3 rounded-md border border-line bg-surface p-4.5">
      <div className="flex items-center justify-between gap-2.5">
        <h2 className="font-mono text-label tracking-label text-muted uppercase">Also this week</h2>
        <Link href="/assignments" className="-mr-2 inline-flex min-h-11 items-center gap-1 px-2 text-hint font-bold text-ink lg:mr-0 lg:min-h-0 lg:px-0">
          See all
          <ArrowIcon className="size-3.5" />
        </Link>
      </div>

      {visible.length === 0 ? (
        <p className="text-small text-muted">Nothing else due in the next 7 days.</p>
      ) : (
        <ul className="grid divide-y divide-line">
          {visible.map((item) => {
            const date = toDate(item.dueAt);
            return (
              <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link
                  href={`/assignments?open=${item.id}`}
                  className="group flex min-h-11 items-center gap-3 lg:min-h-0"
                >
                  <span className="grid w-11 flex-none place-items-center rounded-sm border border-line bg-app py-1.5">
                    <small className="font-mono text-mono-2xs tracking-label text-muted uppercase">
                      {formatWeekday(date)}
                    </small>
                    <b className="font-display text-row leading-none font-black">{formatDayNumber(date)}</b>
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="font-mono text-mono-2xs tracking-label text-muted uppercase">
                      {item.subjectShort}
                    </span>
                    <span className="line-clamp-2 text-small leading-snug font-bold break-words text-ink">{item.title}</span>
                  </span>
                  <ArrowIcon className="size-4 flex-none text-muted transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function KeepWritingCard({ note, serverNow }: { note: HomeLastNote | null; serverNow: Date }) {
  return (
    <section style={step(5)} className="stagger grid animate-fade-up gap-3 rounded-md border border-line bg-surface p-4.5">
      <div className="flex items-center justify-between gap-2.5">
        <h2 className="font-mono text-label tracking-label text-muted uppercase">Keep writing</h2>
        <Link
          href="/notes/new"
          className="inline-flex min-h-11 items-center gap-1 rounded-pill border border-line bg-app px-3.5 text-hint font-bold text-ink transition-transform duration-fast ease-out active:scale-95 lg:min-h-0 lg:px-2.5 lg:py-1"
        >
          <PlusIcon className="size-3.5" />
          New
        </Link>
      </div>
      <KeepWriting note={note} serverNow={serverNow} />
    </section>
  );
}

function KeepWriting({ note, serverNow }: { note: HomeLastNote | null; serverNow: Date }) {
  if (!note) {
    return (
      <RowLink
        href="/notes/new"
        title="Start your first note"
        meta="Write under any topic. It counts toward your progress."
        icon={<PlusIcon className="size-5" />}
      />
    );
  }
  const where = [note.subjectShort, note.unitOrder !== null ? `Unit ${note.unitOrder}` : null].filter(Boolean);
  const meta = [...where, formatEdited(toDate(note.updatedAt), serverNow)].join(" · ");
  return (
    <RowLink
      href={`/notes/${note.id}`}
      title={note.title || "Untitled note"}
      meta={meta}
      icon={<ArrowIcon className="size-5" />}
    />
  );
}

function RowLink({ href, title, meta, icon }: { href: string; title: string; meta: string; icon: ReactNode }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-sm">
      <span className="grid min-w-0 flex-1 gap-0.5">
        <b className="truncate text-row font-extrabold">{title}</b>
        <span className="text-hint text-muted">{meta}</span>
      </span>
      <span
        aria-hidden="true"
        className="grid size-10 flex-none place-items-center rounded-full bg-ink text-app transition-transform duration-fast ease-out group-active:scale-90"
      >
        {icon}
      </span>
    </Link>
  );
}
