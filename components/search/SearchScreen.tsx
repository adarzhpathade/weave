"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { StatusChip } from "@/components/assignments/StatusChip";
import { dueText, step } from "@/components/faculty/format";
import { SubjectDot } from "@/components/faculty/ui/ClassTag";
import {
  formatStudentMaterialDate,
  formatStudentMaterialMeta,
} from "@/components/materials/helpers";
import { CloseIcon } from "@/components/notes/icons";
import { formatNoteAge } from "@/components/notes/time";
import { Button } from "@/components/ui/button";
import { ArrowIcon, SearchIcon } from "@/components/ui/icons";
import { SearchResultsSkeleton } from "./SearchSkeleton";
import {
  SEARCH_QUERY_MAX_LENGTH,
  SEARCH_QUERY_MIN_LENGTH,
  type SearchAssignmentResult,
  type SearchMaterialResult,
  type SearchNoteResult,
  type SearchPageData,
  type SearchTopicResult,
} from "./types";

const SEARCH_DEBOUNCE_MS = 250;

const ROW_LINK_CLASS =
  "group flex min-h-15 w-full items-center gap-3 rounded-sm px-2 py-3 text-ink transition-colors duration-fast hover:bg-surface focus-visible:bg-surface sm:px-3";

const ROW_ARROW_CLASS =
  "size-4 flex-none text-muted opacity-45 transition duration-fast ease-out group-hover:translate-x-0.5 group-hover:text-ink group-hover:opacity-100 group-focus-visible:text-ink group-focus-visible:opacity-100";

const MATERIAL_ARROW_CLASS =
  "size-4 flex-none -rotate-45 text-muted opacity-45 transition duration-fast ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink group-hover:opacity-100 group-focus-visible:text-ink group-focus-visible:opacity-100";

export type SearchScreenProps = {
  initialQuery: string;
  data: SearchPageData;
  now: string;
};

function normalizeClientQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, SEARCH_QUERY_MAX_LENGTH).trim();
}

/**
 * Student Search screen (`/search?q=`):
 * one autofocused debounced search input updating `?q=` via `router.replace`,
 * with hairline-divided results grouped by Topics, Notes, Assignments and Materials.
 */
export function SearchScreen({ initialQuery, data, now }: SearchScreenProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchId = useId();

  const [value, setValue] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [committedQuery, setCommittedQuery] = useState(initialQuery);
  const [pendingSent, setPendingSent] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [pendingTargetLength, setPendingTargetLength] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync only when external navigation (e.g. Back/Forward) changes `initialQuery`,
  // without clobbering characters typed while an earlier `router.replace` is in flight.
  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    const idx = pendingSent.lastIndexOf(initialQuery);
    if (idx !== -1) {
      setPendingSent(pendingSent.slice(idx + 1));
    } else {
      setPendingSent([]);
      setCommittedQuery(initialQuery);
      setValue(initialQuery);
    }
  }

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  function commitQuery(rawNext: string) {
    const nextQ = normalizeClientQuery(rawNext);
    if (nextQ === committedQuery) {
      return;
    }
    setCommittedQuery(nextQ);
    setPendingSent((prev) => [...prev.slice(-19), nextQ]);
    setPendingTargetLength(nextQ.length);
    const href = nextQ ? `${pathname}?q=${encodeURIComponent(nextQ)}` : pathname;
    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  }

  function handleChange(nextValue: string) {
    const clamped = nextValue.slice(0, SEARCH_QUERY_MAX_LENGTH);
    setValue(clamped);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      commitQuery(clamped);
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    commitQuery(value);
  }

  function handleClear() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setValue("");
    commitQuery("");
    inputRef.current?.focus({ preventScroll: true });
  }

  const nowDate = new Date(now);
  const totalResults =
    data.topics.length +
    data.notes.length +
    data.assignments.length +
    data.materials.length;
  const showLoading = isPending && pendingTargetLength >= SEARCH_QUERY_MIN_LENGTH;
  const trimmedInput = value.trim();

  const eyebrow = showLoading
    ? "Searching…"
    : !data.isIdle
      ? `${data.divisionCode} · Sem ${data.semester} · ${totalResults} ${totalResults === 1 ? "match" : "matches"}`
      : `${data.divisionCode} · Sem ${data.semester}`;

  return (
    <main className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12">
      <header style={step(0)} className="stagger grid animate-fade-up gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-label tracking-label text-muted uppercase">
            {eyebrow}
          </span>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
          <h1 className="font-display text-screen-title font-black tracking-display text-ink">
            Search
          </h1>

          <form
            role="search"
            onSubmit={handleSubmit}
            className="w-full md:max-w-md md:flex-1"
          >
            <label
              htmlFor={searchId}
              className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-pill border border-line bg-surface pr-1.5 pl-4 text-small text-muted transition-colors duration-fast focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-accent"
            >
              <SearchIcon className="size-4 flex-none" />
              <span className="sr-only">
                Search topics, notes, assignments and materials
              </span>
              <input
                ref={inputRef}
                id={searchId}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={SEARCH_QUERY_MAX_LENGTH}
                value={value}
                onChange={(event) => handleChange(event.target.value)}
                placeholder="Topics, notes, assignments, PDFs…"
                className="h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
              />
              {value.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear search"
                  className="grid size-8 flex-none place-items-center rounded-full text-muted transition-colors duration-fast hover:bg-line hover:text-ink"
                >
                  <CloseIcon className="size-3.5" />
                </button>
              ) : null}
            </label>
          </form>
        </div>
      </header>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {showLoading
          ? "Searching"
          : data.isIdle
            ? "Enter at least 2 characters to search."
            : totalResults === 0
              ? `No results for ${data.query}.`
              : `${totalResults} ${totalResults === 1 ? "result" : "results"} for ${data.query}.`}
      </div>

      {showLoading ? (
        <SearchResultsSkeleton />
      ) : data.isIdle ? (
        <div
          style={step(1)}
          className="stagger grid animate-fade-up justify-items-start gap-2 border-t border-line py-8"
        >
          <p className="text-section font-extrabold text-ink">
            {trimmedInput.length === 1 ? "Keep typing." : "Search everything."}
          </p>
          <p className="max-w-lg text-small text-muted">
            {trimmedInput.length === 1
              ? "Type at least 2 characters to search topics, notes, assignments and materials."
              : "Find syllabus topics, your private notes, assignments and shared PDFs in one place."}
          </p>
        </div>
      ) : totalResults === 0 ? (
        <div
          role="status"
          style={step(1)}
          className="stagger grid animate-fade-up justify-items-start gap-2 border-t border-line py-8"
        >
          <p className="text-section font-extrabold text-ink">Nothing matches.</p>
          <p className="max-w-lg text-small text-muted">
            {`No topics, notes, assignments or materials match “${data.query}”.`}
          </p>
          <Button variant="ghost" onClick={handleClear} className="mt-1">
            Clear search
          </Button>
        </div>
      ) : (
        <div style={step(1)} className="stagger flex min-w-0 animate-fade-up flex-col gap-7">
          {data.topics.length > 0 ? (
            <ResultGroup id="search-topics" title="Topics" count={data.topics.length}>
              {data.topics.map((item, idx) => (
                <TopicResultRow key={item.id} item={item} index={idx} />
              ))}
            </ResultGroup>
          ) : null}

          {data.notes.length > 0 ? (
            <ResultGroup id="search-notes" title="Notes" count={data.notes.length}>
              {data.notes.map((item, idx) => (
                <NoteResultRow key={item.id} item={item} now={nowDate} index={idx} />
              ))}
            </ResultGroup>
          ) : null}

          {data.assignments.length > 0 ? (
            <ResultGroup
              id="search-assignments"
              title="Assignments"
              count={data.assignments.length}
            >
              {data.assignments.map((item, idx) => (
                <AssignmentResultRow key={item.id} item={item} now={nowDate} index={idx} />
              ))}
            </ResultGroup>
          ) : null}

          {data.materials.length > 0 ? (
            <ResultGroup id="search-materials" title="Materials" count={data.materials.length}>
              {data.materials.map((item, idx) => (
                <MaterialResultRow key={item.id} item={item} index={idx} />
              ))}
            </ResultGroup>
          ) : null}
        </div>
      )}
    </main>
  );
}

function ResultGroup({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col">
      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2.5">
        <h2
          id={id}
          className="font-display text-title font-black tracking-title text-ink"
        >
          {title}
        </h2>
        <span className="font-mono text-mono-xs tracking-status text-muted uppercase tabular-nums">
          {count === 1 ? "1 match" : `${count} matches`}
        </span>
      </div>
      <ul className="grid grid-cols-1">{children}</ul>
    </section>
  );
}

function TopicResultRow({ item, index }: { item: SearchTopicResult; index: number }) {
  return (
    <li style={step(Math.min(index, 8))} className="animate-lift border-b border-line delay-list">
      <Link href={item.href} className={ROW_LINK_CLASS}>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 lg:flex lg:items-center lg:gap-x-4">
          <span className="flex items-center gap-2 truncate font-mono text-mono-xs text-muted lg:w-44 lg:flex-none">
            <SubjectDot colorIndex={item.colorIndex} className="size-2" />
            <span className="truncate">{`${item.subjectShort} · Unit ${item.unitOrder}`}</span>
          </span>
          <span className="min-w-0 text-row font-bold break-words text-ink lg:flex-1">
            {item.title}
          </span>
          <span className="truncate text-hint text-muted lg:w-56 lg:flex-none lg:text-right">
            {item.unitTitle}
          </span>
        </div>
        <ArrowIcon className={ROW_ARROW_CLASS} />
      </Link>
    </li>
  );
}

function NoteResultRow({
  item,
  now,
  index,
}: {
  item: SearchNoteResult;
  now: Date;
  index: number;
}) {
  return (
    <li style={step(Math.min(index, 8))} className="animate-lift border-b border-line delay-list">
      <Link href={item.href} className={ROW_LINK_CLASS}>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 lg:flex lg:items-center lg:gap-x-4">
          <span className="truncate font-mono text-mono-xs text-muted lg:w-44 lg:flex-none">
            {formatNoteAge(new Date(item.updatedAt), now)}
          </span>
          <span className="min-w-0 text-row font-bold break-words text-ink lg:flex-1">
            {item.title.trim() || "Untitled"}
          </span>
          {item.excerpt ? (
            <span className="line-clamp-1 text-hint text-muted lg:w-72 lg:flex-none lg:text-right">
              {item.excerpt}
            </span>
          ) : null}
        </div>
        <ArrowIcon className={ROW_ARROW_CLASS} />
      </Link>
    </li>
  );
}

function AssignmentResultRow({
  item,
  now,
  index,
}: {
  item: SearchAssignmentResult;
  now: Date;
  index: number;
}) {
  const overdue = item.status === "pending" && Date.parse(item.dueAt) <= now.getTime();
  const chipKind = overdue ? "overdue" : item.status;

  return (
    <li style={step(Math.min(index, 8))} className="animate-lift border-b border-line delay-list">
      <Link href={item.href} className={ROW_LINK_CLASS}>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 lg:flex lg:items-center lg:gap-x-4">
          <span className="flex items-center gap-2 truncate font-mono text-mono-xs text-muted lg:w-44 lg:flex-none">
            <SubjectDot colorIndex={item.colorIndex} className="size-2" />
            <span className="truncate">{`${item.subjectCode} · ${item.subjectShort}`}</span>
          </span>
          <span className="min-w-0 text-row font-bold break-words text-ink lg:flex-1">
            {item.title}
          </span>
          <div className="flex flex-wrap items-center gap-2 lg:flex-none lg:justify-end">
            <span className="text-hint text-muted">{dueText(item.dueAt, now)}</span>
            <StatusChip kind={chipKind} />
          </div>
        </div>
        <ArrowIcon className={ROW_ARROW_CLASS} />
      </Link>
    </li>
  );
}

function MaterialResultRow({ item, index }: { item: SearchMaterialResult; index: number }) {
  const unitText = item.unitLabel ?? "Whole subject";
  const teacherText = item.teacherName ?? "Faculty";
  const pagesOrSize = formatStudentMaterialMeta(item.pageCount, item.sizeBytes);
  const dateText = formatStudentMaterialDate(item.createdAt);

  return (
    <li style={step(Math.min(index, 8))} className="animate-lift border-b border-line delay-list">
      <a href={item.href} target="_blank" rel="noopener" className={ROW_LINK_CLASS}>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1 lg:flex lg:items-center lg:gap-x-4">
          <span className="flex items-center gap-2 truncate font-mono text-mono-xs text-muted lg:w-44 lg:flex-none">
            <SubjectDot colorIndex={item.colorIndex} className="size-2" />
            <span className="truncate">{`${item.subjectShort} · ${unitText}`}</span>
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
        <ArrowIcon className={MATERIAL_ARROW_CLASS} />
      </a>
    </li>
  );
}
