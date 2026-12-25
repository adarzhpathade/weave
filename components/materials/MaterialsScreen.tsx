"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import { SubjectDot } from "@/components/faculty/ui/ClassTag";
import { subjectBg } from "@/components/subjects/format";
import { Button } from "@/components/ui/button";
import { ArrowIcon, SearchIcon } from "@/components/ui/icons";
import {
  formatStudentMaterialDate,
  formatStudentMaterialMeta,
  groupMaterialsBySubject,
  matchesStudentMaterialQuery,
} from "./helpers";
import type { MaterialRow, MaterialsPageData } from "./types";

export type MaterialsScreenProps = {
  data: MaterialsPageData;
  initialSubject?: string | null;
};

/**
 * Student Materials screen (`/materials`):
 * full-width header and subject/search filters matching `/notes`,
 * with hairline rows grouped by subject that open each PDF in a new tab.
 */
export function MaterialsScreen({ data, initialSubject = null }: MaterialsScreenProps) {
  const [subjectId, setSubjectId] = useState<string | null>(() =>
    initialSubject && data.subjects.some((s) => s.id === initialSubject) ? initialSubject : null,
  );
  const [query, setQuery] = useState("");
  const searchId = useId();

  const needle = query.trim().toLocaleLowerCase();

  const queryMatches = useMemo(
    () => data.items.filter((item) => matchesStudentMaterialQuery(item, needle)),
    [data.items, needle],
  );

  const subjectCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of queryMatches) {
      counts.set(item.subjectId, (counts.get(item.subjectId) ?? 0) + 1);
    }
    return counts;
  }, [queryMatches]);

  const visibleItems = useMemo(() => {
    if (!subjectId) return queryMatches;
    return queryMatches.filter((item) => item.subjectId === subjectId);
  }, [queryMatches, subjectId]);

  const groups = useMemo(
    () => groupMaterialsBySubject(visibleItems, data.subjects),
    [visibleItems, data.subjects],
  );

  function resetFilters() {
    setSubjectId(null);
    setQuery("");
  }

  return (
    <main className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12">
      <header style={step(0)} className="stagger grid animate-fade-up gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-label tracking-label text-muted uppercase">
            {`Materials · ${data.items.length}`}
          </span>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
          <h1 className="font-display text-screen-title font-black tracking-display">
            Materials
          </h1>

          {data.items.length > 0 ? (
            <label
              htmlFor={searchId}
              className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-pill border border-line bg-surface px-4 text-small text-muted transition-colors duration-fast focus-within:border-ink md:w-auto md:max-w-sm md:flex-1"
            >
              <SearchIcon className="size-4 flex-none" />
              <span className="sr-only">Search materials</span>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title, unit or teacher…"
                autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
              />
            </label>
          ) : null}
        </div>
      </header>

      {data.items.length === 0 ? (
        <div
          style={step(1)}
          className="stagger grid animate-fade-up justify-items-start gap-2 border-t border-line py-8"
        >
          <p className="text-section font-extrabold text-ink">No materials yet.</p>
          <p className="max-w-lg text-small text-muted">
            PDFs your teachers share appear here.
          </p>
        </div>
      ) : (
        <>
          {data.subjects.length > 0 ? (
            <div
              style={step(1)}
              className="stagger flex animate-fade-up flex-wrap items-center gap-1.5 border-y border-line py-3"
              role="group"
              aria-label="Filter materials by subject"
            >
              <button
                type="button"
                aria-pressed={subjectId === null}
                onClick={() => setSubjectId(null)}
                className={cx(
                  "inline-flex h-8.5 flex-none items-center gap-1.75 rounded-pill border pr-2 pl-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast active:scale-96",
                  subjectId === null
                    ? "border-ink bg-surface text-ink before:size-1.5 before:rounded-full before:bg-ink"
                    : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
                )}
              >
                <span>All</span>
                <span className="rounded-pill bg-line px-1.75 py-0.5 font-mono text-mono text-ink tabular-nums">
                  {queryMatches.length}
                </span>
              </button>

              {data.subjects.map((subject) => {
                const pressed = subjectId === subject.id;
                const count = subjectCounts.get(subject.id) ?? 0;
                return (
                  <button
                    key={subject.id}
                    type="button"
                    aria-pressed={pressed}
                    title={subject.name}
                    onClick={() =>
                      setSubjectId((current) => (current === subject.id ? null : subject.id))
                    }
                    className={cx(
                      "inline-flex h-8.5 flex-none items-center gap-1.5 rounded-pill border px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-96",
                      pressed
                        ? `border-transparent text-on-sub ${subjectBg(subject.colorIndex)}`
                        : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
                    )}
                  >
                    {!pressed ? (
                      <SubjectDot colorIndex={subject.colorIndex} className="size-2" />
                    ) : null}
                    <span>{subject.shortName}</span>
                    <span className="font-mono text-mono-2xs tabular-nums opacity-65">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {groups.length === 0 ? (
            <div
              role="status"
              className="grid justify-items-start gap-2 border-t border-line py-8"
            >
              <p className="text-section font-extrabold text-ink">No materials match.</p>
              <p className="max-w-lg text-small text-muted">
                {query.trim()
                  ? `Nothing in your materials matches “${query.trim()}”.`
                  : "No materials shared for this subject yet."}
              </p>
              <Button variant="ghost" onClick={resetFilters} className="mt-1">
                Show all materials
              </Button>
            </div>
          ) : (
            <div style={step(2)} className="stagger flex min-w-0 animate-fade-up flex-col gap-7">
              {groups.map((group) => {
                const headingId = `materials-subject-${group.id}`;
                return (
                  <section
                    key={group.id}
                    aria-labelledby={headingId}
                    className="flex min-w-0 flex-col"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SubjectDot colorIndex={group.colorIndex} />
                        <h2
                          id={headingId}
                          className="font-display text-title font-black tracking-title break-words text-ink"
                        >
                          {group.name}
                        </h2>
                        <span className="font-mono text-mono-xs text-muted uppercase">
                          {group.shortName}
                        </span>
                      </div>

                      <Link
                        href={`/tutor?subject=${encodeURIComponent(group.id)}`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-pill px-2.5 text-hint font-bold text-muted transition-colors duration-fast hover:text-ink focus-visible:text-ink"
                      >
                        <span>Ask the tutor</span>
                        <ArrowIcon className="size-3.5 flex-none" />
                      </Link>
                    </div>

                    <ul className="grid grid-cols-1">
                      {group.items.map((item, idx) => (
                        <StudentMaterialRow key={item.id} item={item} index={idx} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}

function StudentMaterialRow({ item, index }: { item: MaterialRow; index: number }) {
  const unitText = item.unitLabel ?? "Whole subject";
  const teacherText = item.teacherName ?? "Faculty";
  const pagesOrSize = formatStudentMaterialMeta(item.pageCount, item.sizeBytes);
  const dateText = formatStudentMaterialDate(item.createdAt);

  return (
    <li
      style={step(Math.min(index, 8))}
      className="animate-lift border-b border-line delay-list"
    >
      <a
        href={item.href}
        target="_blank"
        rel="noopener"
        className="group flex min-h-15 w-full items-center gap-3 rounded-sm px-2 py-3 text-ink transition-colors duration-fast hover:bg-surface focus-visible:bg-surface sm:px-3"
      >
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 lg:flex lg:items-center lg:gap-x-4">
          <span className="truncate font-mono text-mono-xs text-muted lg:w-44 lg:flex-none lg:text-hint lg:font-sans">
            {unitText}
          </span>

          <span className="min-w-0 text-row font-bold break-words text-ink lg:flex-1">
            {item.title}
          </span>

          <span className="text-hint text-muted lg:hidden">
            {`${teacherText} · ${pagesOrSize} · ${dateText}`}
          </span>

          <span className="hidden truncate text-hint text-muted lg:block lg:w-40 lg:flex-none">
            {teacherText}
          </span>

          <span className="hidden font-mono text-mono text-muted tabular-nums lg:block lg:w-24 lg:flex-none lg:text-right">
            {pagesOrSize}
          </span>

          <time
            dateTime={item.createdAt}
            className="hidden font-mono text-mono text-muted tabular-nums lg:block lg:w-20 lg:flex-none lg:text-right"
          >
            {dateText}
          </time>
        </div>

        <span className="sr-only"> (opens PDF in a new tab)</span>
        <ArrowIcon className="size-4 flex-none -rotate-45 text-muted opacity-45 transition duration-fast ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink group-hover:opacity-100 group-focus-visible:text-ink group-focus-visible:opacity-100" />
      </a>
    </li>
  );
}
