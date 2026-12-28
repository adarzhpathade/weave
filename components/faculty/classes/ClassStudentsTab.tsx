"use client";

import { useId, useMemo, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { studentsText } from "@/components/faculty/format";
import type { ClassRosterRow } from "@/components/faculty/types";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { Section } from "@/components/faculty/ui/Section";
import { Button } from "@/components/ui/button";
import { ArrowIcon, SearchIcon } from "@/components/ui/icons";
import { filterRoster } from "./helpers";

export type ClassStudentsTabProps = {
  roster: ClassRosterRow[];
  openStudentId: string | null;
  panelId: string;
  onSelectStudent: (studentId: string | null) => void;
};

export function classStudentRowButtonId(studentId: string): string {
  return `class-student-row-${studentId}`;
}

/**
 * Students tab on class detail: assignment-only roster (never syllabus progress),
 * with name/enrollment search, "Missing work" toggle and rows opening `StudentWorkPanel`.
 */
export function ClassStudentsTab({
  roster,
  openStudentId,
  panelId,
  onSelectStudent,
}: ClassStudentsTabProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [missingOnly, setMissingOnly] = useState(false);

  const missingCount = useMemo(
    () => roster.reduce((acc, student) => acc + (student.notSubmitted > 0 ? 1 : 0), 0),
    [roster],
  );

  const visible = useMemo(
    () => filterRoster(roster, query, missingOnly),
    [roster, query, missingOnly],
  );

  const trimmed = query.trim();
  const isFiltered = trimmed.length > 0 || missingOnly;

  function syncOpenWithFilter(nextQuery: string, nextMissing: boolean) {
    if (openStudentId === null) return;
    const nextVisible = filterRoster(roster, nextQuery, nextMissing);
    if (!nextVisible.some((student) => student.studentId === openStudentId)) {
      onSelectStudent(null);
    }
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    syncOpenWithFilter(nextQuery, missingOnly);
  }

  function handleToggleMissingOnly() {
    const nextMissing = !missingOnly;
    setMissingOnly(nextMissing);
    syncOpenWithFilter(query, nextMissing);
  }

  function handleClearFilters() {
    setQuery("");
    setMissingOnly(false);
  }

  return (
    <Section title="Students">
      {roster.length === 0 ? (
        <EmptyState title="No students in this class yet." />
      ) : (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
              <label
                htmlFor={searchId}
                className="flex h-11 w-full min-w-0 max-w-sm flex-1 items-center gap-2.5 rounded-pill border border-line bg-surface px-3.5 text-small text-muted focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-accent sm:w-auto sm:min-w-56 lg:h-10"
              >
                <SearchIcon className="size-4 flex-none" />
                <span className="sr-only">Search students by name or enrollment number</span>
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  placeholder="Search by name or enrollment no."
                  autoComplete="off"
                  enterKeyHint="search"
                  className="h-full min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
                />
              </label>

              <button
                type="button"
                aria-pressed={missingOnly}
                onClick={handleToggleMissingOnly}
                className={cx(
                  "inline-flex h-11 flex-none items-center gap-2 rounded-pill border pr-2.5 pl-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast active:scale-96 lg:h-10",
                  missingOnly
                    ? "border-ink bg-surface text-ink"
                    : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
                )}
              >
                {missingOnly ? <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" /> : null}
                <span>Missing work</span>
                <span className="rounded-pill bg-line px-1.75 py-0.5 font-mono text-mono text-ink tabular-nums">
                  {missingCount}
                </span>
              </button>
            </div>

            <p
              aria-live="polite"
              className="font-mono text-label tracking-label text-muted tabular-nums uppercase"
            >
              {isFiltered
                ? `${visible.length} of ${studentsText(roster.length)}`
                : studentsText(roster.length)}
            </p>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No matching students"
              body={
                trimmed && missingOnly
                  ? `No students with missing work match “${trimmed}”.`
                  : missingOnly
                    ? "No students have missing work right now."
                    : `No students match “${trimmed}”.`
              }
              action={
                <Button variant="ghost" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div>
              <DataHead columns="lg:grid-cols-12" className="hidden lg:flex">
                <span className="lg:col-span-2">Enrollment no.</span>
                <span className="lg:col-span-4">Name</span>
                <div className="grid grid-cols-4 gap-x-3 text-right lg:col-span-6 lg:pr-7">
                  <span>Submitted</span>
                  <span>Late</span>
                  <span>Not submitted</span>
                  <span>Not marked</span>
                </div>
              </DataHead>

              <div className="border-t border-line lg:border-t-0">
                {visible.map((student) => {
                  const open = student.studentId === openStudentId;
                  return (
                    <DataRow
                      key={student.studentId}
                      columns="grid-cols-1 lg:grid-cols-12"
                      className={cx(
                        "group relative scroll-my-28 focus-within:bg-surface",
                        open && "bg-surface",
                      )}
                    >
                      <span className="font-mono text-small font-medium text-muted tabular-nums lg:col-span-2">
                        {student.enrollmentNo}
                      </span>

                      <div className="min-w-0 lg:col-span-4">
                        <button
                          type="button"
                          id={classStudentRowButtonId(student.studentId)}
                          data-panel-trigger
                          aria-expanded={open}
                          aria-controls={panelId}
                          onClick={() => onSelectStudent(open ? null : student.studentId)}
                          className="max-w-full scroll-my-28 rounded-xs text-left text-row font-bold break-words text-ink after:absolute after:inset-0 after:z-1 after:rounded-sm"
                        >
                          {student.fullName}
                        </button>
                      </div>

                      <div className="flex items-center gap-3 lg:col-span-6">
                        <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 lg:gap-x-3">
                          <RosterCountCell label="Submitted" value={student.submitted} />
                          <RosterCountCell label="Late" value={student.late} />
                          <RosterCountCell label="Not submitted" value={student.notSubmitted} />
                          <RosterCountCell label="Not marked" value={student.unmarked} />
                        </div>
                        <ArrowIcon className="hidden size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-focus-within:translate-x-1 group-focus-within:text-ink group-focus-within:opacity-100 group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100 lg:block" />
                      </div>
                    </DataRow>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

function RosterCountCell({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid gap-0.5 lg:block lg:text-right">
      <span className="font-mono text-mono-2xs tracking-label text-muted uppercase lg:hidden">
        {label}
      </span>
      <span
        className={cx(
          "font-display text-row tabular-nums",
          value === 0 ? "font-semibold text-muted" : "font-extrabold text-ink",
        )}
      >
        {value}
      </span>
    </div>
  );
}
