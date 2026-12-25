"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { AssignmentState, FacultyAssignmentRow } from "@/components/faculty/types";
import { SubjectDot } from "@/components/faculty/ui/ClassTag";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { FilterChips, type FilterChipOption } from "@/components/faculty/ui/FilterChips";
import { MarkBar } from "@/components/faculty/ui/MarkBar";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { subjectBg } from "@/components/subjects/format";
import { Button } from "@/components/ui/button";
import { ArrowIcon, PlusIcon, SearchIcon } from "@/components/ui/icons";
import { AssignmentPanel } from "./AssignmentPanel";
import { ClassTags } from "./ClassTags";
import { formatTableDue } from "./dates";

export type AssignmentStateFilter = "all" | AssignmentState;

export type AssignmentsListScreenProps = {
  now: string;
  semester: number;
  hasClasses: boolean;
  items: FacultyAssignmentRow[];
  initialState: AssignmentStateFilter;
  initialSubject: string | null;
  initialQuery: string;
};

type SubjectFilterOption = {
  id: string;
  short: string;
  name: string;
  colorIndex: number;
};

type AssignmentGroup = {
  state: AssignmentState;
  title: string;
  rows: FacultyAssignmentRow[];
};

const TABLE_COLUMNS = "grid-cols-1 lg:flex lg:items-center lg:gap-x-4";

const COL_CLASS = "min-w-0 lg:w-36 lg:flex-none 2xl:w-60";
const COL_TITLE = "min-w-0 lg:flex-1";
const COL_DUE = "min-w-0 lg:w-40 lg:flex-none 2xl:w-44";
const COL_MARKED = "min-w-0 lg:w-40 lg:flex-none 2xl:w-48";
const COL_ACTION = "lg:w-32 lg:flex-none";

const LIST_PATH = "/faculty/assignments";
const PANEL_ID = "assignment-panel";

function rowButtonId(assignmentId: string): string {
  return `assignment-row-${assignmentId}`;
}

const INK_LINK_BUTTON =
  "inline-flex h-button items-center justify-center gap-2 rounded-pill stroke-field border-transparent bg-ink px-5.5 text-button font-bold text-app whitespace-nowrap select-none transition duration-fast ease-out active:scale-95";

function matchesQuery(row: FacultyAssignmentRow, needle: string): boolean {
  if (!needle) return true;
  const fields = [
    row.title,
    row.unitLabel ?? "",
    row.subjectName,
    row.subjectShort,
    row.subjectCode,
    ...row.divisions.map((d) => d.name),
  ];
  return fields.some((value) => value.toLocaleLowerCase().includes(needle));
}

function buildFilterUrl(
  pathname: string,
  state: AssignmentStateFilter,
  subject: string | null,
  query: string,
): string {
  const params = new URLSearchParams();
  if (state !== "all") params.set("state", state);
  if (subject) params.set("subject", subject);
  const trimmed = query.trim();
  if (trimmed) params.set("q", trimmed);
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

function groupAssignments(rows: readonly FacultyAssignmentRow[]): AssignmentGroup[] {
  const toMark: FacultyAssignmentRow[] = [];
  const open: FacultyAssignmentRow[] = [];
  const done: FacultyAssignmentRow[] = [];

  for (const row of rows) {
    if (row.state === "to_mark") toMark.push(row);
    else if (row.state === "open") open.push(row);
    else done.push(row);
  }

  // To mark: oldest due first; Open: soonest due first; Done: newest due first.
  toMark.sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  open.sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  done.sort((a, b) => Date.parse(b.dueAt) - Date.parse(a.dueAt));

  const groups: AssignmentGroup[] = [];
  if (toMark.length > 0) groups.push({ state: "to_mark", title: "To mark", rows: toMark });
  if (open.length > 0) groups.push({ state: "open", title: "Open", rows: open });
  if (done.length > 0) groups.push({ state: "done", title: "Done", rows: done });
  return groups;
}

/**
 * `/faculty/assignments` — filterable, grouped hairline table of assignments across all taught classes.
 * Filters (`state`, `subject`, `q`) stay synchronized with the URL without scrolling.
 */
export function AssignmentsListScreen({
  now,
  semester,
  hasClasses,
  items,
  initialState,
  initialSubject,
  initialQuery,
}: AssignmentsListScreenProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchId = useId();

  const [stateFilter, setStateFilter] = useState<AssignmentStateFilter>(initialState);
  const [subjectFilter, setSubjectFilter] = useState<string | null>(initialSubject);
  const [query, setQuery] = useState<string>(initialQuery);

  // Sync URL-driven props on browser back/forward without triggering an effect cascade.
  const [lastInitial, setLastInitial] = useState({
    state: initialState,
    subject: initialSubject,
    q: initialQuery,
  });
  if (
    initialState !== lastInitial.state ||
    initialSubject !== lastInitial.subject ||
    initialQuery !== lastInitial.q
  ) {
    setLastInitial({ state: initialState, subject: initialSubject, q: initialQuery });
    setStateFilter(initialState);
    setSubjectFilter(initialSubject);
    setQuery(initialQuery);
  }

  const queryTimerRef = useRef<number | null>(null);

  const replaceUrl = useCallback(
    (nextState: AssignmentStateFilter, nextSubject: string | null, nextQuery: string) => {
      const target = buildFilterUrl(pathname, nextState, nextSubject, nextQuery);
      router.replace(target, { scroll: false });
    },
    [pathname, router],
  );

  useEffect(() => {
    return () => {
      if (queryTimerRef.current !== null) {
        window.clearTimeout(queryTimerRef.current);
      }
    };
  }, []);

  const subjectOptions = useMemo<SubjectFilterOption[]>(() => {
    const map = new Map<string, SubjectFilterOption>();
    for (const item of items) {
      if (!map.has(item.subjectId)) {
        map.set(item.subjectId, {
          id: item.subjectId,
          short: item.subjectShort,
          name: item.subjectName,
          colorIndex: item.colorIndex,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => a.colorIndex - b.colorIndex || a.short.localeCompare(b.short),
    );
  }, [items]);

  const needle = query.trim().toLocaleLowerCase();

  // Filter by subject and search first so status counts reflect the matching set.
  const scopedItems = useMemo(
    () =>
      items.filter((row) => {
        if (subjectFilter && row.subjectId !== subjectFilter) return false;
        return matchesQuery(row, needle);
      }),
    [items, subjectFilter, needle],
  );

  const stateCounts = useMemo(() => {
    let toMark = 0;
    let open = 0;
    let done = 0;
    for (const row of scopedItems) {
      if (row.state === "to_mark") toMark += 1;
      else if (row.state === "open") open += 1;
      else done += 1;
    }
    return { all: scopedItems.length, to_mark: toMark, open, done };
  }, [scopedItems]);

  const filterOptions = useMemo<readonly FilterChipOption<AssignmentStateFilter>[]>(
    () => [
      { id: "all", label: "All", count: stateCounts.all },
      { id: "to_mark", label: "To mark", count: stateCounts.to_mark },
      { id: "open", label: "Open", count: stateCounts.open },
      { id: "done", label: "Done", count: stateCounts.done },
    ],
    [stateCounts],
  );

  const visibleItems = useMemo(() => {
    if (stateFilter === "all") return scopedItems;
    return scopedItems.filter((row) => row.state === stateFilter);
  }, [scopedItems, stateFilter]);

  const groups = useMemo(() => groupAssignments(visibleItems), [visibleItems]);
  /** Rows in on-screen order (grouped and sorted). */
  const orderedRows = useMemo(() => groups.flatMap((group) => group.rows), [groups]);

  // The open row is local state mirrored to `?open=<id>`, so reload and Back bring the panel back.
  const searchParams = useSearchParams();
  const [openId, setOpenId] = useState<string | null>(() => searchParams.get("open"));
  const openRow = orderedRows.find((row) => row.id === openId) ?? null;
  // An unknown id, or a row that was filtered away, closes the panel for good.
  if (openId !== null && openRow === null) setOpenId(null);

  // Keeps the last row's details on screen while the panel slides out.
  const [shownRow, setShownRow] = useState<FacultyAssignmentRow | null>(openRow);
  if (openRow !== null && openRow !== shownRow) setShownRow(openRow);

  // Also re-runs after a filter change, whose `router.replace` rebuilds the query without `open`.
  // Filters come from state: the address bar can still hold the old ones while that replace is pending.
  useEffect(() => {
    const current = new URL(window.location.href);
    if (current.pathname !== LIST_PATH || current.searchParams.get("open") === openId) return;
    const url = new URL(buildFilterUrl(LIST_PATH, stateFilter, subjectFilter, query), current);
    if (openId !== null) url.searchParams.set("open", openId);
    window.history.replaceState(null, "", url);
  }, [openId, searchParams, stateFilter, subjectFilter, query]);

  const closePanel = useCallback(() => setOpenId(null), []);

  // Up / Down step through the visible rows while the panel is open.
  useEffect(() => {
    if (openId === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.closest("[inert]")) return;
      const onRow = target.hasAttribute("data-assignment-row");
      if (!onRow && target.id !== PANEL_ID && !target.hasAttribute("data-panel-nav")) return;

      const index = orderedRows.findIndex((row) => row.id === openId);
      const next = orderedRows[index + (event.key === "ArrowDown" ? 1 : -1)];
      event.preventDefault();
      if (index < 0 || !next) return;
      setOpenId(next.id);
      const button = document.getElementById(rowButtonId(next.id));
      if (onRow) button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openId, orderedRows]);

  function handleStateChange(next: AssignmentStateFilter) {
    if (queryTimerRef.current !== null) {
      window.clearTimeout(queryTimerRef.current);
      queryTimerRef.current = null;
    }
    setStateFilter(next);
    replaceUrl(next, subjectFilter, query);
  }

  function handleSubjectToggle(subjectId: string) {
    if (queryTimerRef.current !== null) {
      window.clearTimeout(queryTimerRef.current);
      queryTimerRef.current = null;
    }
    const nextSubject = subjectFilter === subjectId ? null : subjectId;
    setSubjectFilter(nextSubject);
    replaceUrl(stateFilter, nextSubject, query);
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (queryTimerRef.current !== null) {
      window.clearTimeout(queryTimerRef.current);
    }
    queryTimerRef.current = window.setTimeout(() => {
      queryTimerRef.current = null;
      replaceUrl(stateFilter, subjectFilter, nextQuery);
    }, 200);
  }

  function handleClearFilters() {
    if (queryTimerRef.current !== null) {
      window.clearTimeout(queryTimerRef.current);
      queryTimerRef.current = null;
    }
    setStateFilter("all");
    setSubjectFilter(null);
    setQuery("");
    replaceUrl("all", null, "");
  }

  const newHref = subjectFilter
    ? `/faculty/assignments/new?subject=${encodeURIComponent(subjectFilter)}`
    : "/faculty/assignments/new";

  return (
    <>
    <FacultyPage>
      <PageHead
        label={`Semester ${semester}`}
        title="Assignments"
        actions={
          hasClasses ? (
            <Link href={newHref} className={INK_LINK_BUTTON}>
              <PlusIcon className="size-4" />
              <span>New assignment</span>
            </Link>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="No assignments yet."
          body={
            hasClasses
              ? "Post an assignment so students see the deadline and submit on paper in class."
              : "You don't teach any classes yet. Ask the department to add you."
          }
          action={
            hasClasses ? (
              <Link href="/faculty/assignments/new" className={INK_LINK_BUTTON}>
                <PlusIcon className="size-4" />
                <span>New assignment</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <div
            style={step(1)}
            className="stagger flex animate-fade-up flex-col gap-3 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between"
          >
            <FilterChips
              label="Filter assignments by status"
              options={filterOptions}
              value={stateFilter}
              onChange={handleStateChange}
            />

            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {subjectOptions.length > 0 ? (
                <div role="group" aria-label="Filter by subject" className="flex flex-wrap items-center gap-1.5">
                  {subjectOptions.map((subject) => {
                    const pressed = subjectFilter === subject.id;
                    return (
                      <button
                        key={subject.id}
                        type="button"
                        aria-pressed={pressed}
                        title={subject.name}
                        onClick={() => handleSubjectToggle(subject.id)}
                        className={cx(
                          "inline-flex min-h-11 flex-none items-center gap-1.5 rounded-pill border px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-96 lg:h-8.5 lg:min-h-0",
                          pressed
                            ? `border-transparent text-on-sub ${subjectBg(subject.colorIndex)}`
                            : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
                        )}
                      >
                        {!pressed ? <SubjectDot colorIndex={subject.colorIndex} className="size-2" /> : null}
                        <span>{subject.short}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <label
                htmlFor={searchId}
                className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-pill border border-line bg-surface px-3.5 text-small text-muted transition-colors duration-fast focus-within:border-ink sm:w-56 sm:flex-none lg:h-9 lg:w-64"
              >
                <SearchIcon className="size-4 flex-none" />
                <span className="sr-only">Search assignments</span>
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  placeholder="Search assignments…"
                  autoComplete="off"
                  className="h-full min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
                />
              </label>
            </div>
          </div>

          {groups.length === 0 ? (
            <EmptyState
              title="Nothing matches these filters."
              body="Try clearing the search or choosing another status or class."
              action={
                <Button variant="ghost" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="grid gap-7">
              <DataHead columns={TABLE_COLUMNS} className="hidden lg:flex">
                <span className={COL_CLASS}>Class</span>
                <span className={COL_TITLE}>Assignment</span>
                <span className={COL_DUE}>Due</span>
                <span className={COL_MARKED}>Marked</span>
                <span className={cx("text-right", COL_ACTION)}>Action</span>
              </DataHead>

              {groups.map((group, groupIndex) => {
                const headingId = `assignments-group-${group.state}`;
                const groupOffset =
                  2 +
                  groups
                    .slice(0, groupIndex)
                    .reduce((sum, prev) => sum + prev.rows.length, 0);
                return (
                  <section key={group.state} aria-labelledby={headingId} className="grid gap-2">
                    <div className="flex items-baseline gap-2.5 px-3">
                      <h2 id={headingId} className="text-row font-bold text-ink">
                        {group.title}
                      </h2>
                      <span className="font-mono text-label tracking-label text-muted tabular-nums uppercase">
                        {group.rows.length}
                      </span>
                    </div>

                    <div className="border-t border-line">
                      {group.rows.map((row, rowPosition) => (
                        <AssignmentTableRow
                          key={row.id}
                          row={row}
                          now={now}
                          index={Math.min(groupOffset + rowPosition, 10)}
                          open={row.id === openId}
                          onToggle={() => setOpenId((current) => (current === row.id ? null : row.id))}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </FacultyPage>

      <AssignmentPanel
        id={PANEL_ID}
        open={openRow !== null}
        row={shownRow}
        now={now}
        returnFocusId={shownRow ? rowButtonId(shownRow.id) : undefined}
        onClose={closePanel}
      />
    </>
  );
}

function AssignmentTableRow({
  row,
  now,
  index,
  open,
  onToggle,
}: {
  row: FacultyAssignmentRow;
  now: string;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const due = formatTableDue(row.dueAt, now);
  const markingHref = `/faculty/assignments/${row.id}`;
  const editHref = `/faculty/assignments/${row.id}/edit`;

  return (
    <DataRow
      columns={TABLE_COLUMNS}
      style={step(index)}
      className={cx(
        "group relative scroll-my-28 animate-lift delay-list focus-within:bg-surface",
        open && "bg-surface",
      )}
    >
      <div className={COL_CLASS}>
        <ClassTags
          colorIndex={row.colorIndex}
          subjectShort={row.subjectShort}
          divisions={row.divisions}
        />
      </div>

      <div className={cx("grid gap-0.5", COL_TITLE)}>
        <button
          type="button"
          id={rowButtonId(row.id)}
          data-panel-trigger
          data-assignment-row
          aria-expanded={open}
          aria-controls={PANEL_ID}
          onClick={onToggle}
          className="max-w-prose scroll-my-28 justify-self-start rounded-xs text-left text-row font-bold text-ink after:absolute after:inset-0 after:z-1 after:rounded-sm"
        >
          <span className="line-clamp-2 break-words">{row.title}</span>
        </button>
        <span className="truncate text-hint text-muted">
          {row.unitLabel ?? "Whole subject"}
        </span>
      </div>

      <div className={cx("grid gap-0.5", COL_DUE)}>
        <span className="truncate text-small font-semibold text-ink tabular-nums">
          {due.primary}
        </span>
        {due.secondary ? (
          <span className="truncate font-mono text-mono-xs text-muted">{due.secondary}</span>
        ) : null}
      </div>

      <div className={cx("flex items-center gap-2.5", COL_MARKED)}>
        <MarkBar
          submitted={row.submitted}
          late={row.late}
          notSubmitted={row.notSubmitted}
          total={row.studentCount}
          className="min-w-16 max-w-36 flex-1"
        />
        <span className="font-mono text-hint font-bold whitespace-nowrap text-ink tabular-nums">
          {`${row.marked} / ${row.studentCount}`}
        </span>
      </div>

      <div className={cx("flex items-center justify-end gap-2.5", COL_ACTION)}>
        {row.canEdit ? (
          <Link
            href={editHref}
            data-panel-trigger
            aria-label={`Edit ${row.title}`}
            className="relative z-10 inline-flex min-h-11 items-center rounded-pill px-2.5 text-hint font-bold text-muted transition duration-fast hover:bg-app hover:text-ink focus-visible:text-ink lg:h-8 lg:min-h-0 pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
          >
            Edit
          </Link>
        ) : null}

        {row.state === "to_mark" ? (
          <Link
            href={markingHref}
            data-panel-trigger
            aria-label={`Mark ${row.title}`}
            className="relative z-10 inline-flex min-h-11 flex-none items-center rounded-pill bg-lime px-3.5 text-hint font-extrabold text-on-lime transition-transform duration-fast ease-out group-hover:translate-x-0.5 active:scale-95 lg:h-8 lg:min-h-0"
          >
            Mark
          </Link>
        ) : (
          <ArrowIcon className="size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-focus-within:translate-x-1 group-focus-within:text-ink group-focus-within:opacity-100 group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100" />
        )}
      </div>
    </DataRow>
  );
}
