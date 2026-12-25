"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useState, type CSSProperties } from "react";
import { useOnlineStatus } from "@/components/pwa/useOnlineStatus";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import { OFFLINE_DRAFT_SESSION_KEY } from "@/lib/offline/cache";
import { listOfflineNotes, type OfflineNoteEntry } from "@/lib/offline/idb";
import { NOTE_CONFLICT_EVENT, NOTE_QUEUE_ERROR_EVENT, NOTE_SYNCED_EVENT } from "@/lib/offline/sync";
import { CloseIcon } from "./icons";
import { LinkChip, linkKey, subjectBg } from "./LinkChip";
import { cx, ghostButtonSm, inkButtonSm } from "./styles";
import { formatNoteAge } from "./time";
import type { NoteListItem, NotesPageData } from "./types";

type Filter = "all" | "linked" | "free";
type ViewMode = "wall" | "subjects";
type SubjectOption = { code: string; colorIndex: number; count: number };
type SubjectGroup = { key: string; label: string; colorIndex: number | null; items: NoteListItem[] };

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

function primarySubject(item: NoteListItem): { code: string; colorIndex: number } | null {
  for (const link of item.links) {
    if (link.kind !== "topic") continue;
    const code = link.label.split(" · ")[0]?.trim();
    if (code) return { code, colorIndex: link.colorIndex };
  }
  return null;
}

function groupBySubject(items: NoteListItem[]): SubjectGroup[] {
  const map = new Map<string, SubjectGroup>();
  const free: NoteListItem[] = [];

  for (const item of items) {
    const subj = primarySubject(item);
    if (!subj) {
      free.push(item);
      continue;
    }
    const existing = map.get(subj.code);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(subj.code, {
        key: subj.code,
        label: subj.code,
        colorIndex: subj.colorIndex,
        items: [item],
      });
    }
  }

  const groups = Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  if (free.length > 0) {
    groups.push({ key: "__free__", label: "Free notes", colorIndex: null, items: free });
  }
  return groups;
}

// Responsive full-width "Your notes" screen: true Masonry wall + By subject view.
export function NotesScreen({ data, studentId }: { data: NotesPageData; studentId?: string }) {
  const online = useOnlineStatus();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [subjectCode, setSubjectCode] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("wall");
  const [offlineEntries, setOfflineEntries] = useState<OfflineNoteEntry[]>([]);
  const searchId = useId();
  const now = new Date(data.now);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    const load = () => {
      void listOfflineNotes(studentId).then((entries) => {
        if (active) setOfflineEntries(entries);
      });
    };
    load();
    window.addEventListener(NOTE_SYNCED_EVENT, load);
    window.addEventListener(NOTE_CONFLICT_EVENT, load);
    window.addEventListener(NOTE_QUEUE_ERROR_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(NOTE_SYNCED_EVENT, load);
      window.removeEventListener(NOTE_CONFLICT_EVENT, load);
      window.removeEventListener(NOTE_QUEUE_ERROR_EVENT, load);
    };
  }, [studentId]);

  const offlineById = useMemo(
    () => new Map(offlineEntries.map((entry) => [entry.noteId, entry])),
    [offlineEntries],
  );

  const mergedItems = useMemo(() => {
    const existingIds = new Set(data.items.map((item) => item.id));
    const localNewItems: Array<
      NoteListItem & { localOnly?: boolean; isLocalNew?: boolean; syncError?: string | null }
    > = offlineEntries
      .filter((entry) => entry.isNew && !existingIds.has(entry.noteId))
      .map((entry) => ({
        id: entry.noteId,
        title: entry.title,
        excerpt: entry.contentMd.slice(0, 140),
        preview: entry.contentMd
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 3)
          .map((text) => ({ kind: "text" as const, text })),
        updatedAt: new Date(entry.queuedAt).toISOString(),
        links: [],
        localOnly: true,
        isLocalNew: true,
        syncError: entry.lastError,
      }));

    const existingMerged = data.items.map((item) => {
      const local = offlineById.get(item.id);
      if (!local) return item;
      return {
        ...item,
        title: local.title,
        excerpt: local.contentMd.slice(0, 140),
        updatedAt: new Date(local.queuedAt).toISOString(),
        localOnly: true,
        syncError: local.lastError,
      };
    });

    return [...localNewItems, ...existingMerged];
  }, [data.items, offlineById, offlineEntries]);

  const newHref = data.filterTopic ? `/notes/new?topic=${encodeURIComponent(data.filterTopic.id)}` : "/notes/new";

  const { counts, subjects } = useMemo(() => {
    let linked = 0;
    const subjectMap = new Map<string, SubjectOption>();

    for (const item of mergedItems) {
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
      counts: { all: mergedItems.length, linked, free: mergedItems.length - linked },
      subjects: Array.from(subjectMap.values()).sort((a, b) => a.code.localeCompare(b.code)),
    };
  }, [mergedItems]);

  const needle = online ? query.trim().toLocaleLowerCase() : "";
  const visible = mergedItems.filter((item) => {
    if (filter === "linked" && item.links.length === 0) return false;
    if (filter === "free" && item.links.length > 0) return false;
    if (subjectCode && !noteSubjectCodes(item).includes(subjectCode)) return false;
    return matches(item, needle);
  });

  const subjectGroups = useMemo(
    () => (view === "subjects" ? groupBySubject(visible) : []),
    [view, visible],
  );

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
            <div className="flex flex-1 flex-col gap-1 md:max-w-md md:items-end">
              <div className="flex w-full items-center gap-2.5 md:justify-end">
                <label
                  htmlFor={searchId}
                  className={cx(
                    "flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-pill border border-line bg-surface px-4 text-small text-muted transition-colors duration-fast focus-within:border-ink",
                    !online && "opacity-60",
                  )}
                >
                  <SearchIcon className="size-4 flex-none" />
                  <span className="sr-only">Search your notes</span>
                  <input
                    id={searchId}
                    type="search"
                    disabled={!online}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={online ? "Search title or notes…" : "Search unavailable offline"}
                    autoComplete="off"
                    className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted disabled:cursor-not-allowed"
                  />
                </label>
                <div className="hidden md:block">
                  <NewNoteLink href={newHref} />
                </div>
              </div>
              {!online ? (
                <p className="text-hint text-muted">Search is online-only.</p>
              ) : null}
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
            className="stagger flex animate-fade-up flex-col gap-2.5 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Filter notes" className="contents">
                <FilterChip label="All" count={counts.all} pressed={filter === "all"} onClick={() => setFilter("all")} />
                <FilterChip label="Linked" count={counts.linked} pressed={filter === "linked"} onClick={() => setFilter("linked")} />
                <FilterChip label="Free" count={counts.free} pressed={filter === "free"} onClick={() => setFilter("free")} />
              </div>
              {data.filterTopic ? <TopicFilterChip label={data.filterTopic.label} /> : null}
              {subjects.length > 0 ? (
                <div role="group" aria-label="Filter by subject" className="flex flex-wrap items-center gap-1.5 lg:ml-1.5 lg:border-l lg:border-line lg:pl-3">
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

            <div role="group" aria-label="Notes layout" className="inline-flex self-start rounded-pill border border-line bg-surface p-0.75 lg:self-auto">
              <button
                type="button"
                aria-pressed={view === "wall"}
                onClick={() => setView("wall")}
                className={cx(
                  "min-h-11 rounded-pill px-3.5 text-toggle font-bold transition-colors duration-fast lg:min-h-0 lg:h-7.5 lg:px-3",
                  view === "wall" ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
                )}
              >
                Wall
              </button>
              <button
                type="button"
                aria-pressed={view === "subjects"}
                onClick={() => setView("subjects")}
                className={cx(
                  "min-h-11 rounded-pill px-3.5 text-toggle font-bold transition-colors duration-fast lg:min-h-0 lg:h-7.5 lg:px-3",
                  view === "subjects" ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
                )}
              >
                By subject
              </button>
            </div>
          </div>

          {visible.length === 0 ? (
            <NoMatches query={query.trim()} onClear={resetFilters} />
          ) : view === "wall" ? (
            <div style={step(2)} className="stagger animate-fade-up">
              <MasonryList items={visible} now={now} />
            </div>
          ) : (
            <div style={step(2)} className="stagger flex min-w-0 animate-fade-up flex-col gap-7">
              {subjectGroups.map((group) => (
                <section key={group.key} className="flex min-w-0 flex-col gap-3.5">
                  <div className="flex items-center justify-between border-b border-line pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={cx(
                          "size-2.5 flex-none rounded-full",
                          group.colorIndex !== null ? subjectBg(group.colorIndex) : "border border-muted",
                        )}
                      />
                      <h2 className="font-display text-title font-black tracking-title text-ink">{group.label}</h2>
                    </div>
                    <span className="font-mono text-mono-xs tracking-status text-muted uppercase">
                      {group.items.length === 1 ? "1 note" : `${group.items.length} notes`}
                    </span>
                  </div>
                  <MasonryList items={group.items} now={now} />
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

function MasonryList({ items, now }: { items: NoteListItem[]; now: Date }) {
  return (
    <ul className="w-full columns-1 gap-4 md:columns-2 lg:columns-3 xl:columns-4">
      {items.map((item, i) => (
        <li key={item.id} className="mb-4 break-inside-avoid">
          <NoteCard item={item} index={i} now={now} />
        </li>
      ))}
    </ul>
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
        "inline-flex min-h-11 items-center gap-1.75 rounded-pill border pr-2.5 pl-3.5 text-small font-semibold transition-colors duration-fast lg:min-h-0 lg:h-8.5 lg:pr-2",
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
        "inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-3.5 text-hint font-bold transition-colors duration-fast active:scale-96 lg:min-h-0 lg:h-8.5 lg:px-3",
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
      className="inline-flex min-h-11 max-w-full items-center gap-1.75 rounded-pill border border-ink bg-surface pr-2 pl-3.5 text-small font-semibold text-ink lg:min-h-0 lg:h-8.5 lg:pr-1.5"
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

// Neutral minimal surface note card hugging its structured content (no empty voids, no hover lift).
function NoteCard({
  item,
  index,
  now,
}: {
  item: NoteListItem & { localOnly?: boolean; isLocalNew?: boolean; syncError?: string | null };
  index: number;
  now: Date;
}) {
  const maxLines = index % 3 === 0 ? 5 : 3;
  const lines = item.preview.slice(0, maxLines);
  const maxChips = index % 3 === 0 ? 3 : 2;
  const chips = item.links.slice(0, maxChips);
  const extra = item.links.length - chips.length;

  return (
    <Link
      href={item.isLocalNew ? "/notes/new" : `/notes/${item.id}`}
      onClick={() => {
        if (item.isLocalNew && typeof window !== "undefined") {
          try {
            window.sessionStorage.setItem(OFFLINE_DRAFT_SESSION_KEY, item.id);
          } catch {
            // ignore storage errors
          }
        }
      }}
      className="flex min-w-0 flex-col gap-2.5 rounded-md border border-line bg-surface px-4.5 py-4 transition-colors duration-fast hover:border-ink active:scale-99"
    >
      <span className="flex items-center justify-between gap-2 font-mono text-mono-xs tracking-status text-muted uppercase">
        {item.syncError ? (
          <span className="inline-flex items-center gap-1.5 font-bold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing">
            Couldn&apos;t sync
          </span>
        ) : (
          <span>{item.localOnly ? "Saved on this device" : formatNoteAge(new Date(item.updatedAt), now)}</span>
        )}
        <span>{linksMeta(item.links.length)}</span>
      </span>

      <b className="text-card-title leading-snug font-extrabold tracking-row break-words text-ink">
        {item.title.trim() || "Untitled"}
      </b>

      {item.syncError ? (
        <p className="text-hint break-words text-muted">{item.syncError}</p>
      ) : null}

      {lines.length > 0 ? (
        <div className="grid gap-1.5">
          {lines.map((line, i) => {
            if (line.kind === "heading") {
              return (
                <p key={i} className="pt-0.5 text-hint font-extrabold tracking-snug text-ink/85">
                  {line.text}
                </p>
              );
            }
            if (line.kind === "bullet") {
              return (
                <p key={i} className="flex items-start gap-2 text-excerpt leading-snug text-muted">
                  <span aria-hidden="true" className="mt-1.5 size-1 flex-none rounded-full bg-muted/70" />
                  <span className="line-clamp-2">{line.text}</span>
                </p>
              );
            }
            return (
              <p key={i} className="line-clamp-3 text-excerpt leading-relaxed text-muted">
                {line.text}
              </p>
            );
          })}
        </div>
      ) : (
        <p className="text-hint text-muted/70 italic">Empty draft — tap to write</p>
      )}

      {chips.length > 0 ? (
        <span className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 pt-1">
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

// Loading state for /notes (route loading.tsx). Same full-width masonry frame as NotesScreen.
export function NotesSkeleton() {
  const cards = [
    { lines: 4 },
    { lines: 2 },
    { lines: 5 },
    { lines: 3 },
    { lines: 4 },
    { lines: 2 },
    { lines: 3 },
    { lines: 5 },
  ];

  return (
    <main
      aria-busy="true"
      aria-label="Loading your notes"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12"
    >
      <div className="grid gap-4">
        <div className="flex items-center justify-between">
          <span className="skel h-3 w-28 rounded-sm" />
          <span className="skel h-11 w-28 rounded-pill md:hidden" />
        </div>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <span className="skel h-12 w-56 rounded-sm" />
          <div className="flex items-center gap-2.5 md:w-96">
            <span className="skel h-11 flex-1 rounded-pill" />
            <span className="skel hidden h-11 w-28 rounded-pill md:block lg:h-9" />
          </div>
        </div>
      </div>
      <div className="flex justify-between gap-2 border-y border-line py-3">
        <div className="flex gap-1.5">
          <span className="skel h-11 w-18 rounded-pill lg:h-8.5" />
          <span className="skel h-11 w-22 rounded-pill lg:h-8.5" />
          <span className="skel h-11 w-18 rounded-pill lg:h-8.5" />
        </div>
        <span className="skel h-11 w-36 rounded-pill lg:h-9" />
      </div>
      <div className="columns-1 gap-4 md:columns-2 lg:columns-3 xl:columns-4">
        {cards.map((card, i) => (
          <div key={i} className="mb-4 grid break-inside-avoid gap-2.5 rounded-md border border-line bg-surface px-4.5 py-4">
            <span className="skel h-2.5 w-24 rounded-sm" />
            <span className="skel h-4 w-3/4 rounded-sm" />
            {Array.from({ length: card.lines }, (_, l) => (
              <span key={l} className={cx("skel h-3 rounded-sm", l === card.lines - 1 ? "w-3/5" : "w-full")} />
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}
