"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { cx } from "@/components/assignments/classes";
import { CsvImportPanel } from "@/components/admin/csv/CsvImportPanel";
import { step } from "@/components/faculty/format";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { FilterChips, type FilterChipOption } from "@/components/faculty/ui/FilterChips";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Button } from "@/components/ui/button";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import type { AdminStudentRow, AdminStudentsPageData } from "@/lib/db/queries/admin/students";
import { StudentPanel, type StudentPanelMode } from "./StudentPanel";

export type StudentStatusFilter = "all" | "active" | "inactive";

export type StudentsScreenProps = {
  data: AdminStudentsPageData;
  initialQuery: string;
  initialDivisionId: string;
  initialStatus: StudentStatusFilter;
  initialOpenNew: boolean;
  initialOpenImport: boolean;
  initialNewDivisionId: string | null;
};

const TABLE_COLUMNS = "grid-cols-1 lg:grid-cols-12";

const PANEL_ID = "student-panel";
const IMPORT_PANEL_ID = "student-import-panel";

function rowButtonId(studentId: string): string {
  return `student-row-${studentId}`;
}

function buildStudentsUrl(
  pathname: string,
  params: { q: string; divisionId: string; status: StudentStatusFilter; page: number },
): string {
  const sp = new URLSearchParams();
  const q = params.q.trim();
  if (q) sp.set("q", q);
  if (params.divisionId) sp.set("division", params.divisionId);
  if (params.status !== "all") sp.set("status", params.status);
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export function StudentsScreen({
  data,
  initialQuery,
  initialDivisionId,
  initialStatus,
  initialOpenNew,
  initialOpenImport,
  initialNewDivisionId,
}: StudentsScreenProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startRefresh] = useTransition();

  const [query, setQuery] = useState(initialQuery);
  const [divisionId, setDivisionId] = useState(initialDivisionId);
  const [statusFilter, setStatusFilter] = useState<StudentStatusFilter>(initialStatus);

  const [lastInitial, setLastInitial] = useState({
    q: initialQuery,
    divisionId: initialDivisionId,
    status: initialStatus,
  });
  if (
    initialQuery !== lastInitial.q ||
    initialDivisionId !== lastInitial.divisionId ||
    initialStatus !== lastInitial.status
  ) {
    setLastInitial({ q: initialQuery, divisionId: initialDivisionId, status: initialStatus });
    setQuery(initialQuery);
    setDivisionId(initialDivisionId);
    setStatusFilter(initialStatus);
  }

  const [panelMode, setPanelMode] = useState<StudentPanelMode>(() =>
    initialOpenNew
      ? { kind: "new", defaultDivisionId: initialNewDivisionId }
      : { kind: "closed" },
  );
  const [importOpen, setImportOpen] = useState(initialOpenImport);
  const [liveMessage, setLiveMessage] = useState<string | null>(null);

  const [prevOpenNew, setPrevOpenNew] = useState(initialOpenNew);
  if (initialOpenNew !== prevOpenNew) {
    setPrevOpenNew(initialOpenNew);
    if (initialOpenNew) {
      setImportOpen(false);
      setPanelMode({ kind: "new", defaultDivisionId: initialNewDivisionId });
    }
  }

  const [prevOpenImport, setPrevOpenImport] = useState(initialOpenImport);
  if (initialOpenImport !== prevOpenImport) {
    setPrevOpenImport(initialOpenImport);
    if (initialOpenImport) {
      setPanelMode({ kind: "closed" });
      setImportOpen(true);
    }
  }

  // Strip ?new=1 / ?import=1 from the URL after opening so a refresh doesn't re-open it.
  useEffect(() => {
    if (!initialOpenNew && !initialOpenImport) return;
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has("new")) {
      url.searchParams.delete("new");
      changed = true;
    }
    if (url.searchParams.has("import")) {
      url.searchParams.delete("import");
      changed = true;
    }
    if (changed) {
      window.history.replaceState(null, "", url);
    }
  }, [initialOpenNew, initialOpenImport]);

  const queryTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (queryTimerRef.current !== null) {
        window.clearTimeout(queryTimerRef.current);
      }
    };
  }, []);

  const navigateParams = useCallback(
    (next: { q: string; divisionId: string; status: StudentStatusFilter; page: number }) => {
      router.replace(buildStudentsUrl(pathname, next), { scroll: false });
    },
    [pathname, router],
  );

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (queryTimerRef.current !== null) {
      window.clearTimeout(queryTimerRef.current);
    }
    queryTimerRef.current = window.setTimeout(() => {
      queryTimerRef.current = null;
      navigateParams({ q: nextQuery, divisionId, status: statusFilter, page: 1 });
    }, 250);
  }

  function handleDivisionChange(nextDivisionId: string) {
    setDivisionId(nextDivisionId);
    navigateParams({ q: query, divisionId: nextDivisionId, status: statusFilter, page: 1 });
  }

  function handleStatusChange(nextStatus: StudentStatusFilter) {
    setStatusFilter(nextStatus);
    navigateParams({ q: query, divisionId, status: nextStatus, page: 1 });
  }

  function handlePageChange(nextPage: number) {
    navigateParams({ q: query, divisionId, status: statusFilter, page: nextPage });
  }

  function handleClearFilters() {
    if (queryTimerRef.current !== null) {
      window.clearTimeout(queryTimerRef.current);
      queryTimerRef.current = null;
    }
    setQuery("");
    setDivisionId("");
    setStatusFilter("all");
    navigateParams({ q: "", divisionId: "", status: "all", page: 1 });
  }

  const statusOptions = useMemo<readonly FilterChipOption<StudentStatusFilter>[]>(
    () => [
      { id: "all", label: "All" },
      { id: "active", label: "Active" },
      { id: "inactive", label: "Inactive" },
    ],
    [],
  );

  const searchId = useId();
  const divisionFilterId = useId();
  const addButtonId = useId();
  const importButtonId = useId();

  const editingId = panelMode.kind === "edit" ? panelMode.student.id : null;
  const hasFilters = query.trim() !== "" || divisionId !== "" || statusFilter !== "all";

  function handleOpenEdit(student: AdminStudentRow) {
    setImportOpen(false);
    setPanelMode((current) =>
      current.kind === "edit" && current.student.id === student.id
        ? { kind: "closed" }
        : { kind: "edit", student },
    );
  }

  function handleSaved(message: string) {
    setLiveMessage(message);
    setPanelMode({ kind: "closed" });
    startRefresh(() => {
      router.refresh();
    });
  }

  function handleImported(message: string) {
    setLiveMessage(message);
    startRefresh(() => {
      router.refresh();
    });
  }

  return (
    <>
      <FacultyPage>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {liveMessage}
        </div>

        <PageHead
          label={`Department list · ${data.total} ${data.total === 1 ? "student" : "students"}`}
          title="Students"
          actions={
            <>
              <Button
                id={importButtonId}
                variant="ghost"
                data-panel-trigger
                aria-expanded={importOpen}
                aria-controls={IMPORT_PANEL_ID}
                onClick={() => {
                  setPanelMode({ kind: "closed" });
                  setImportOpen((cur) => !cur);
                }}
              >
                Import CSV
              </Button>
              <Button
                id={addButtonId}
                variant="lime"
                data-panel-trigger
                aria-expanded={panelMode.kind === "new"}
                aria-controls={PANEL_ID}
                onClick={() => {
                  setImportOpen(false);
                  setPanelMode((cur) =>
                    cur.kind === "new"
                      ? { kind: "closed" }
                      : { kind: "new", defaultDivisionId: divisionId || null },
                  );
                }}
              >
                <PlusIcon className="size-4" />
                <span>Add student</span>
              </Button>
            </>
          }
        />

        <div
          style={step(1)}
          className="stagger flex animate-fade-up flex-col gap-3 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <FilterChips
            label="Filter students by status"
            options={statusOptions}
            value={statusFilter}
            onChange={handleStatusChange}
          />

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <label htmlFor={divisionFilterId} className="sr-only">
              Filter by class
            </label>
            <select
              id={divisionFilterId}
              value={divisionId}
              onChange={(event) => handleDivisionChange(event.target.value)}
              className="h-9 rounded-pill border border-line bg-surface px-3.5 text-small font-semibold text-ink outline-none focus:border-ink"
            >
              <option value="">All classes</option>
              {data.divisions.map((div) => (
                <option key={div.id} value={div.id}>
                  {`${div.name} (${div.admissionYear}) · Sem ${div.currentSemester}`}
                </option>
              ))}
            </select>

            <label
              htmlFor={searchId}
              className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-pill border border-line bg-surface px-3.5 text-small text-muted transition-colors duration-fast focus-within:border-ink sm:w-64 sm:flex-none"
            >
              <SearchIcon className="size-4 flex-none" />
              <span className="sr-only">Search students</span>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => handleQueryChange(event.target.value)}
                placeholder="Name, email, or enrolment…"
                autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
              />
            </label>
          </div>
        </div>

        {data.rows.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No students match." : "No students yet."}
            body={
              hasFilters
                ? "Try another search or clear the filters."
                : "Add a student or import the department list from CSV."
            }
            action={
              hasFilters ? (
                <Button variant="ghost" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button
                  variant="lime"
                  data-panel-trigger
                  onClick={() => setPanelMode({ kind: "new", defaultDivisionId: null })}
                >
                  <PlusIcon className="size-4" />
                  <span>Add student</span>
                </Button>
              )
            }
          />
        ) : (
          <div className="grid gap-4">
            <DataHead columns={TABLE_COLUMNS} hasArrow className="hidden lg:flex">
              <span className="lg:col-span-3">Name</span>
              <span className="lg:col-span-2">Enrolment</span>
              <span className="lg:col-span-3">Email</span>
              <span className="lg:col-span-2">Class</span>
              <span className="text-right lg:col-span-2">Status</span>
            </DataHead>

            <div className="border-t border-line">
              {data.rows.map((student, index) => {
                const isOpen = editingId === student.id;
                return (
                  <DataRow
                    key={student.id}
                    columns={TABLE_COLUMNS}
                    buttonId={rowButtonId(student.id)}
                    panelTrigger
                    ariaExpanded={isOpen}
                    ariaControls={PANEL_ID}
                    onClick={() => handleOpenEdit(student)}
                    style={step(Math.min(index + 2, 10))}
                    className={cx("animate-lift delay-list", isOpen && "bg-surface")}
                  >
                    <div className="grid min-w-0 gap-0.5 lg:col-span-3">
                      <span className="truncate text-row font-bold text-ink">
                        {student.fullName}
                      </span>
                      <span className="font-mono text-mono-xs text-muted">
                        {student.signedIn ? "Signed in" : "Not signed in"}
                      </span>
                    </div>

                    <span className="truncate font-mono text-mono text-ink tabular-nums lg:col-span-2">
                      {student.enrollmentNo}
                    </span>

                    <span className="truncate text-small text-muted lg:col-span-3">{student.email}</span>

                    <span className="truncate font-mono text-mono text-ink lg:col-span-2">
                      {`${student.divisionName} · Sem ${student.semester}`}
                    </span>

                    <div className="flex items-center lg:col-span-2 lg:justify-end">
                      <span
                        className={cx(
                          "inline-flex items-center gap-1.5 font-mono text-mono tracking-status uppercase",
                          student.status === "active"
                            ? "text-ink before:size-2 before:rounded-full before:bg-lime"
                            : "text-muted before:size-2 before:rounded-full before:bg-missing",
                        )}
                      >
                        {student.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </DataRow>
                );
              })}
            </div>

            {data.totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="font-mono text-mono text-muted tabular-nums">
                  {`Page ${data.page} of ${data.totalPages} · ${data.total} students`}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    disabled={data.page <= 1}
                    onClick={() => handlePageChange(data.page - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={data.page >= data.totalPages}
                    onClick={() => handlePageChange(data.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </FacultyPage>

      <StudentPanel
        id={PANEL_ID}
        mode={panelMode}
        divisions={data.divisions}
        returnFocusId={
          panelMode.kind === "edit"
            ? rowButtonId(panelMode.student.id)
            : panelMode.kind === "new"
              ? addButtonId
              : undefined
        }
        onClose={() => setPanelMode({ kind: "closed" })}
        onSaved={handleSaved}
      />

      <CsvImportPanel
        id={IMPORT_PANEL_ID}
        kind="students"
        open={importOpen}
        returnFocusId={importButtonId}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />
    </>
  );
}
