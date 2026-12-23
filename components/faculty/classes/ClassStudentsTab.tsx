"use client";

import { useId, useMemo, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { studentsText } from "@/components/faculty/format";
import type { ClassRosterRow } from "@/components/faculty/types";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { Section } from "@/components/faculty/ui/Section";
import { Button } from "@/components/ui/button";
import { SearchIcon } from "@/components/ui/icons";
import { filterRoster } from "./helpers";

export type ClassStudentsTabProps = {
  roster: ClassRosterRow[];
};

/**
 * Students tab on class detail: assignment-only roster (never syllabus progress),
 * with name/enrollment search, "Missing work" toggle and non-clickable hairline rows.
 */
export function ClassStudentsTab({ roster }: ClassStudentsTabProps) {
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
                className="flex h-10 min-w-56 max-w-sm flex-1 items-center gap-2.5 rounded-pill border border-line bg-surface px-3.5 text-small text-muted focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-accent"
              >
                <SearchIcon className="size-4 flex-none" />
                <span className="sr-only">Search students by name or enrollment number</span>
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by name or enrollment no."
                  autoComplete="off"
                  enterKeyHint="search"
                  className="h-full min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
                />
              </label>

              <button
                type="button"
                aria-pressed={missingOnly}
                onClick={() => setMissingOnly((prev) => !prev)}
                className={cx(
                  "inline-flex h-10 flex-none items-center gap-2 rounded-pill border pr-2.5 pl-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast active:scale-96",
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
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQuery("");
                    setMissingOnly(false);
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div>
              <DataHead columns="lg:grid-cols-12" className="hidden lg:flex">
                <span className="lg:col-span-2">Enrollment no.</span>
                <span className="lg:col-span-4">Name</span>
                <div className="grid grid-cols-4 gap-x-3 text-right lg:col-span-6">
                  <span>Submitted</span>
                  <span>Late</span>
                  <span>Not submitted</span>
                  <span>Not marked</span>
                </div>
              </DataHead>

              <div className="border-t border-line lg:border-t-0">
                {visible.map((student) => (
                  <DataRow key={student.studentId} columns="grid-cols-1 lg:grid-cols-12">
                    <span className="font-mono text-small font-medium text-muted tabular-nums lg:col-span-2">
                      {student.enrollmentNo}
                    </span>
                    <span className="min-w-0 text-row font-bold text-ink break-words lg:col-span-4">
                      {student.fullName}
                    </span>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 lg:col-span-6 lg:gap-x-3">
                      <RosterCountCell label="Submitted" value={student.submitted} />
                      <RosterCountCell label="Late" value={student.late} />
                      <RosterCountCell label="Not submitted" value={student.notSubmitted} />
                      <RosterCountCell label="Not marked" value={student.unmarked} />
                    </div>
                  </DataRow>
                ))}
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
