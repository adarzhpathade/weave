"use client";

import Link from "next/link";
import { useId, useMemo, useState, type CSSProperties } from "react";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import { CloseIcon } from "./icons";
import { LinkChip, linkKey, subjectBg } from "./LinkChip";
import { cx, ghostButtonSm, inkButtonSm } from "./styles";
import { formatNoteAge } from "./time";
import type { NoteListItem, NotesPageData } from "./types";

type Filter = "all" | "linked" | "free";
type SubjectOption = { code: string; colorIndex: number; count: number };
type CardSize = "wide" | "tall" | "normal";

const CARD_CHIPS: Record<CardSize, number> = {
  wide: 4,
  tall: 3,
  normal: 2,
};

function step(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}

function matches(item: NoteListItem, query: string): boolean {
  if (!query) return true;
  return `${item.title}\n${item.excerpt}`.toLocaleLowerCase().includes(query);
}

function noteSubjectCodes(item: NoteListItem): string[] {
  const codes = new Set<string>();
  for (const link of item.links) {
    if (link.kind !== "topic") continue;
    const code = link.label.split(" · ")[0]?.trim();
    if (code) codes.add(code);
  }
  return Array.from(codes);
}

function cardSizeFor(item: NoteListItem, index: number, allowLead: boolean): CardSize {
  if (allowLead && index === 0) return "wide";
  const hasRichContent = item.excerpt.trim().length >= 90 || item.links.length >= 2;
  if (!hasRichContent) return "normal";
  if (index % 7 === 3) return "wide";
  if (index % 5 === 2) return "tall";
  return "normal";
}

// Responsive full-width "Your notes" screen with variable-sized note cards.
export function NotesScreen({ data }: { data: NotesPageData }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [subjectCode, setSubjectCode] = useState<string | null>(null);
  const searchId = useId();
  const now = new Date(data.now);

  const newHref = data.filterTopic ? `/notes/new?topic=${encodeURIComponent(data.filterTopic.id)}` : "/notes/new";

  const { counts, subjects } = useMemo(() => {
    let linked = 0;
    const subjectMap = new Map<string, SubjectOption>();

    for (const item of data.items) {
      if (item.links.length > 0) linked += 1;
      const seenInNote = new Set<string>();
      for (const link of item.links) {
        if (link.kind !== "topic") continue;
        const code = link.label.split(" · ")[0]?.trim();
        if (!code || seenInNote.has(code)) continue;
        seenInNote.add(code);
        const existing = subjectMap.get(code);
        if (existing) existing.count += 1;
        else subjectMap.set(code, { code, colorIndex: link.colorIndex, count: 1 });
      }
    }

    return {
      counts: { all: data.items.length, linked, free: data.items.length - linked },
      subjects: Array.from(subjectMap.values()).sort((a, b) => a.code.localeCompare(b.code)),
    };
  }, [data.items]);

  const needle = query.trim().toLocaleLowerCase();
  const visible = data.items.filter((item) => {
    if (filter === "linked" && item.links.length === 0) return false;
    if (filter === "free" && item.links.length > 0) return false;
    if (subjectCode && !noteSubjectCodes(item).includes(subjectCode)) return false;
    return matches(item, needle);
  });

  const isDefaultView = filter === "all" && !subjectCode && !needle && !data.filterTopic;
  const allowLead = isDefaultView && visible.length > 1;

  function resetFilters() {
    setQuery("");
    setFilter("all");
    setSubjectCode(null);
  }

  return (
    <main className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12">
      <header style={step(0)} className="stagger grid animate-fade-up gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-label tracking-label text-muted uppercase">
            <span>{`My notes · ${counts.all}`}</span>
            {counts.all > 0 ? (
              <span className="hidden opacity-60 sm:inline">{`· ${counts.linked} linked · ${counts.free} free`}</span>
            ) : null}
          </div>
          <div className="md:hidden">
            <NewNoteLink href={newHref} />
          </div>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
          <h1 className="font-display text-screen-title font-black tracking-display">Your notes</h1>

          {counts.all > 0 ? (
            <div className="flex flex-1 items-center gap-2.5 md:max-w-md md:justify-end">
              <label
                htmlFor={searchId}
                className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-pill border border-line bg-surface px-4 text-small text-muted transition-colors duration-fast focus-within:border-ink"
              >
                <SearchIcon className="size-4 flex-none" />
                <span className="sr-only">Search your notes</span>
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title or notes…"
                  autoComplete="off"
                  className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
                />
              </label>
              <div className="hidden md:block">
                <NewNoteLink href={newHref} />
              </div>
            </div>
          ) : (
            <div className="hidden md:block">
              <NewNoteLink href={newHref} />
            </div>
          )}
        </div>
      </header>

      {counts.all === 0 ? (
        <EmptyNotes href={newHref} filterTopic={data.filterTopic} />
      ) : (
        <>
          <div
            style={step(1)}
            className="stagger flex animate-fade-up flex-col gap-2.5 border-y border-line py-3 md:flex-row md:items-center md:justify-between"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Filter notes" className="contents">
                <FilterChip label="All" count={counts.all} pressed={filter === "all"} onClick={() => setFilter("all")} />
                <FilterChip label="Linked" count={counts.linked} pressed={filter === "linked"} onClick={() => setFilter("linked")} />
                <FilterChip label="Free" count={counts.free} pressed={filter === "free"} onClick={() => setFilter("free")} />
              </div>
              {data.filterTopic ? <TopicFilterChip label={data.filterTopic.label} /> : null}
            </div>

            {subjects.length > 0 ? (
              <div role="group" aria-label="Filter by subject" className="flex flex-wrap items-center gap-1.5">
                {subjects.map((subject) => (
                  <SubjectFilterChip
                    key={subject.code}
                    subject={subject}
                    pressed={subjectCode === subject.code}
                    onClick={() => setSubjectCode((cur) => (cur === subject.code ? null : subject.code))}
                  />
                ))}
              </div>
            ) : null}
          </div>

          {visible.length === 0 ? (
            <NoMatches query={query.trim()} onClear={resetFilters} />
          ) : (
            <ul className="grid grid-flow-dense grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visible.map((item, i) => {
                const size = cardSizeFor(item, i, allowLead);
                const spanClass =
                  size === "wide" ? "md:col-span-2" : size === "tall" ? "md:row-span-2" : "";
                return (
                  <li
                    key={item.id}
                    style={step(Math.min(2 + i, 8))}
                    className={cx("stagger animate-fade-up", spanClass)}
                  >
                    <NoteCard item={item} size={size} now={now} />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </main>
  );
}

function NewNoteLink({ href }: { href: string }) {
  return (
    <Link href={href} className={inkButtonSm}>
      <PlusIcon className="size-4" />
      New note
    </Link>
  );
}

function FilterChip({ label, count, pressed, onClick }: { label: string; count: number; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        "inline-flex h-8.5 items-center gap-1.75 rounded-pill border pr-2 pl-3.5 text-small font-semibold transition-colors duration-fast",
        pressed
          ? "border-ink bg-surface text-ink before:size-1.5 before:rounded-full before:bg-ink"
          : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
      )}
    >
      {label}
      <span className="rounded-pill bg-line px-1.75 py-0.5 font-mono text-mono text-ink">{count}</span>
    </button>
  );
}

function SubjectFilterChip({
  subject,
  pressed,
  onClick,
}: {
  subject: SubjectOption;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        "inline-flex h-8.5 items-center gap-1.5 rounded-pill border px-3 text-hint font-bold transition-colors duration-fast active:scale-96",
        pressed
          ? `border-transparent text-on-sub ${subjectBg(subject.colorIndex)}`
          : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
      )}
    >
      {!pressed ? <span aria-hidden="true" className={`size-2 rounded-full ${subjectBg(subject.colorIndex)}`} /> : null}
      <span>{subject.code}</span>
      <span className="font-mono text-mono-2xs opacity-65">{subject.count}</span>
    </button>
  );
}

function TopicFilterChip({ label }: { label: string }) {
  return (
    <Link
      href="/notes"
      aria-label={`Topic: ${label}. Clear topic filter`}
      className="inline-flex h-8.5 max-w-full items-center gap-1.75 rounded-pill border border-ink bg-surface pr-1.5 pl-3.5 text-small font-semibold text-ink"
    >
      <span className="truncate">{`Topic: ${label}`}</span>
      <span aria-hidden="true" className="grid size-6 flex-none place-items-center rounded-full bg-line">
        <CloseIcon className="size-3" />
      </span>
    </Link>
  );
}

function linksMeta(count: number): string {
  if (count === 0) return "Free note";
  return count === 1 ? "1 link" : `${count} links`;
}

// Clean surface note card with variable bento sizes and grounded border hover (no lift).
function NoteCard({ item, size, now }: { item: NoteListItem; size: CardSize; now: Date }) {
  const chips = item.links.slice(0, CARD_CHIPS[size]);
  const extra = item.links.length - chips.length;

  return (
    <Link
      href={`/notes/${item.id}`}
      className={cx(
        "flex h-full flex-col gap-2.5 rounded-md border border-line bg-surface transition-colors duration-fast hover:border-ink active:scale-99",
        size === "wide" ? "p-5 md:p-6" : "px-4.5 py-4",
      )}
    >
      <span className="flex items-center justify-between gap-2 font-mono text-mono-xs tracking-status text-muted uppercase">
        <span>{formatNoteAge(new Date(item.updatedAt), now)}</span>
        <span>{linksMeta(item.links.length)}</span>
      </span>

      <b
        className={cx(
          "font-extrabold tracking-row text-ink",
          size === "wide" ? "font-display text-due tracking-title" : size === "tall" ? "text-lead font-extrabold" : "text-card-title",
        )}
      >
        {item.title.trim() || "Untitled"}
      </b>

      {item.excerpt.trim() ? (
        <p
          className={cx(
            "text-excerpt leading-relaxed text-muted",
            size === "wide" ? "line-clamp-3" : size === "tall" ? "line-clamp-6" : "line-clamp-2",
          )}
        >
          {item.excerpt}
        </p>
      ) : null}

      {chips.length > 0 ? (
        <span className="mt-auto flex min-w-0 max-w-full flex-wrap items-center gap-1.5 pt-1.5">
          {chips.map((link) => (
            <LinkChip key={linkKey(link)} link={link} />
          ))}
          {extra > 0 ? <span className="font-mono text-mono-2xs font-bold text-muted">{`+${extra}`}</span> : null}
        </span>
      ) : null}
    </Link>
  );
}

function EmptyNotes({ href, filterTopic }: { href: string; filterTopic: NotesPageData["filterTopic"] }) {
  return (
    <div style={step(2)} className="stagger grid animate-fade-up justify-items-center gap-2 px-2 py-8 text-center">
      {filterTopic ? (
        <div className="justify-self-start">
          <TopicFilterChip label={filterTopic.label} />
        </div>
      ) : null}
      <span className="mt-4 grid size-18 place-items-center rounded-full stroke-field border-dashed border-muted text-muted">
        <PlusIcon className="size-7" />
      </span>
      <b className="text-lead font-bold">No notes yet.</b>
      <p className="max-w-88 text-small text-muted">Write your first one.</p>
      <div className="mt-2">
        <NewNoteLink href={href} />
      </div>
    </div>
  );
}

function NoMatches({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div role="status" className="grid justify-items-center gap-2 px-2 py-8 text-center">
      <span className="grid size-18 place-items-center rounded-full stroke-field border-dashed border-muted text-muted">
        <SearchIcon className="size-7" />
      </span>
      <b className="text-lead font-bold">No notes match.</b>
      <p className="max-w-88 text-small text-muted">
        {query ? `Nothing in your notes mentions “${query}”.` : "No notes match the active filters."}
      </p>
      <button type="button" onClick={onClear} className={`${ghostButtonSm} mt-2`}>
        Show all notes
      </button>
    </div>
  );
}

// Loading state for /notes (route loading.tsx). Same full-width variable grid as NotesScreen.
export function NotesSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading your notes"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12"
    >
      <div className="grid gap-4">
        <div className="flex items-center justify-between">
          <span className="skel h-3 w-28 rounded-sm" />
          <span className="skel h-9 w-28 rounded-pill md:hidden" />
        </div>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <span className="skel h-12 w-56 rounded-sm" />
          <div className="flex items-center gap-2.5 md:w-96">
            <span className="skel h-11 flex-1 rounded-pill" />
            <span className="skel hidden h-9 w-28 rounded-pill md:block" />
          </div>
        </div>
      </div>
      <div className="flex gap-1.5 border-y border-line py-3">
        <span className="skel h-8.5 w-18 rounded-pill" />
        <span className="skel h-8.5 w-22 rounded-pill" />
        <span className="skel h-8.5 w-18 rounded-pill" />
      </div>
      <div className="grid grid-flow-dense grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <div className="grid gap-3 rounded-md border border-line bg-surface p-5 md:col-span-2">
          <span className="skel h-2.5 w-28 rounded-sm" />
          <span className="skel h-6 w-2/3 rounded-sm" />
          <span className="skel h-3.5 w-full rounded-sm" />
          <span className="skel h-3.5 w-4/5 rounded-sm" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="grid gap-2.5 rounded-md border border-line bg-surface p-4.5">
            <span className="skel h-2.5 w-24 rounded-sm" />
            <span className="skel h-4 w-3/5 rounded-sm" />
            <span className="skel h-3 w-full rounded-sm" />
            <span className="skel h-3 w-4/5 rounded-sm" />
          </div>
        ))}
      </div>
    </main>
  );
}
