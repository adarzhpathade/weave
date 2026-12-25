"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { cx } from "@/components/assignments/classes";
import { CsvImportPanel } from "@/components/admin/csv/CsvImportPanel";
import { step } from "@/components/faculty/format";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Button } from "@/components/ui/button";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import type {
  AdminTeacherRow,
  AdminTeachersPageData,
} from "@/lib/db/queries/admin/teachers";
import { TeacherPanel, type TeacherPanelMode } from "./TeacherPanel";

export type TeachersScreenProps = {
  data: AdminTeachersPageData;
  initialOpenId: string | null;
  initialOpenNew: boolean;
  initialOpenImport: boolean;
};

const TABLE_COLUMNS = "grid-cols-1 lg:grid-cols-12";
const PANEL_ID = "teacher-panel";
const IMPORT_PANEL_ID = "teacher-import-panel";

function rowButtonId(teacherId: string): string {
  return `teacher-row-${teacherId}`;
}

export function TeachersScreen({
  data,
  initialOpenId,
  initialOpenNew,
  initialOpenImport,
}: TeachersScreenProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();

  const [query, setQuery] = useState("");
  const [openTeacherId, setOpenTeacherId] = useState<string | null>(() => {
    if (initialOpenNew || initialOpenImport || !initialOpenId) return null;
    return data.teachers.some((t) => t.id === initialOpenId) ? initialOpenId : null;
  });
  const [newOpen, setNewOpen] = useState(initialOpenNew);
  const [importOpen, setImportOpen] = useState(initialOpenImport);
  const [liveMessage, setLiveMessage] = useState<string | null>(null);

  const [prevOpenNew, setPrevOpenNew] = useState(initialOpenNew);
  if (initialOpenNew !== prevOpenNew) {
    setPrevOpenNew(initialOpenNew);
    if (initialOpenNew) {
      setOpenTeacherId(null);
      setImportOpen(false);
      setNewOpen(true);
    }
  }

  const [prevOpenImport, setPrevOpenImport] = useState(initialOpenImport);
  if (initialOpenImport !== prevOpenImport) {
    setPrevOpenImport(initialOpenImport);
    if (initialOpenImport) {
      setOpenTeacherId(null);
      setNewOpen(false);
      setImportOpen(true);
    }
  }

  useEffect(() => {
    if (!initialOpenNew && !initialOpenImport && !initialOpenId) return;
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
    if (url.searchParams.has("open")) {
      url.searchParams.delete("open");
      changed = true;
    }
    if (changed) {
      window.history.replaceState(null, "", url);
    }
  }, [initialOpenNew, initialOpenImport, initialOpenId]);

  const filteredTeachers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return data.teachers;
    return data.teachers.filter((teacher) => {
      if (teacher.name.toLowerCase().includes(needle)) return true;
      if (teacher.email.toLowerCase().includes(needle)) return true;
      return teacher.currentClasses.some(
        (c) =>
          c.subjectShort.toLowerCase().includes(needle) ||
          c.subjectName.toLowerCase().includes(needle) ||
          c.divisionName.toLowerCase().includes(needle),
      );
    });
  }, [data.teachers, query]);

  const editingTeacher =
    openTeacherId !== null
      ? (data.teachers.find((t) => t.id === openTeacherId) ?? null)
      : null;

  const panelMode: TeacherPanelMode = newOpen
    ? { kind: "new" }
    : editingTeacher
      ? { kind: "edit", teacher: editingTeacher }
      : { kind: "closed" };

  const searchId = useId();
  const addButtonId = useId();
  const importButtonId = useId();

  function handleToggleTeacher(teacher: AdminTeacherRow) {
    setNewOpen(false);
    setImportOpen(false);
    setOpenTeacherId((cur) => (cur === teacher.id ? null : teacher.id));
  }

  function handleSaved(message: string) {
    setLiveMessage(message);
    setNewOpen(false);
    setOpenTeacherId(null);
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
          label={`Faculty · ${data.teachers.length} ${data.teachers.length === 1 ? "teacher" : "teachers"}`}
          title="Teachers"
          actions={
            <>
              <Button
                id={importButtonId}
                variant="ghost"
                data-panel-trigger
                aria-expanded={importOpen}
                aria-controls={IMPORT_PANEL_ID}
                onClick={() => {
                  setNewOpen(false);
                  setOpenTeacherId(null);
                  setImportOpen((cur) => !cur);
                }}
              >
                Import CSV
              </Button>
              <Button
                id={addButtonId}
                variant="lime"
                data-panel-trigger
                aria-expanded={newOpen}
                aria-controls={PANEL_ID}
                onClick={() => {
                  setOpenTeacherId(null);
                  setImportOpen(false);
                  setNewOpen((cur) => !cur);
                }}
              >
                <PlusIcon className="size-4" />
                <span>Add teacher</span>
              </Button>
            </>
          }
        />

        {data.teachers.length > 0 ? (
          <div
            style={step(1)}
            className="stagger flex animate-fade-up items-center justify-between gap-3 border-y border-line py-3"
          >
            <span className="font-mono text-mono text-muted tabular-nums">
              {`${filteredTeachers.length} shown`}
            </span>

            <label
              htmlFor={searchId}
              className="flex h-9 w-full max-w-xs items-center gap-2 rounded-pill border border-line bg-surface px-3.5 text-small text-muted transition-colors duration-fast focus-within:border-ink"
            >
              <SearchIcon className="size-4 flex-none" />
              <span className="sr-only">Search teachers</span>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, email, or class…"
                autoComplete="off"
                className="h-full min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
              />
            </label>
          </div>
        ) : null}

        {data.teachers.length === 0 ? (
          <EmptyState
            title="No teachers yet."
            body="Add a teacher or import the teaching plan from CSV."
            action={
              <Button
                variant="lime"
                data-panel-trigger
                onClick={() => setNewOpen(true)}
              >
                <PlusIcon className="size-4" />
                <span>Add teacher</span>
              </Button>
            }
          />
        ) : filteredTeachers.length === 0 ? (
          <EmptyState
            title="No teachers match."
            body="Try another name, email, or class code."
            action={
              <Button variant="ghost" onClick={() => setQuery("")}>
                Clear search
              </Button>
            }
          />
        ) : (
          <div className="grid">
            <DataHead columns={TABLE_COLUMNS} hasArrow className="hidden lg:flex">
              <span className="lg:col-span-3">Name</span>
              <span className="lg:col-span-3">Email</span>
              <span className="lg:col-span-6">Classes</span>
            </DataHead>

            <div className="border-t border-line">
              {filteredTeachers.map((teacher, index) => {
                const isOpen = editingTeacher?.id === teacher.id;
                return (
                  <DataRow
                    key={teacher.id}
                    columns={TABLE_COLUMNS}
                    buttonId={rowButtonId(teacher.id)}
                    panelTrigger
                    ariaExpanded={isOpen}
                    ariaControls={PANEL_ID}
                    onClick={() => handleToggleTeacher(teacher)}
                    style={step(Math.min(index + 2, 10))}
                    className={cx("animate-lift delay-list", isOpen && "bg-surface")}
                  >
                    <span className="truncate text-row font-bold text-ink lg:col-span-3">
                      {teacher.name}
                    </span>

                    <span className="truncate text-small text-muted lg:col-span-3">{teacher.email}</span>

                    <div className="flex flex-wrap items-center gap-1.5 lg:col-span-6">
                      {teacher.currentClasses.length === 0 ? (
                        <span className="font-mono text-mono-xs text-muted">
                          {teacher.earlierClasses.length > 0
                            ? "Earlier semesters only"
                            : "No classes assigned"}
                        </span>
                      ) : (
                        teacher.currentClasses.map((cls) => (
                          <ClassTag
                            key={`${cls.subjectId}:${cls.divisionId}`}
                            colorIndex={cls.colorIndex}
                            short={cls.subjectShort}
                            division={cls.divisionName}
                          />
                        ))
                      )}
                    </div>
                  </DataRow>
                );
              })}
            </div>
          </div>
        )}
      </FacultyPage>

      <TeacherPanel
        id={PANEL_ID}
        mode={panelMode}
        divisions={data.divisions}
        returnFocusId={
          panelMode.kind === "edit"
            ? rowButtonId(panelMode.teacher.id)
            : panelMode.kind === "new"
              ? addButtonId
              : undefined
        }
        onClose={() => {
          setNewOpen(false);
          setOpenTeacherId(null);
        }}
        onSaved={handleSaved}
      />

      <CsvImportPanel
        id={IMPORT_PANEL_ID}
        kind="teachers"
        open={importOpen}
        returnFocusId={importButtonId}
        onClose={() => setImportOpen(false)}
        onImported={handleImported}
      />
    </>
  );
}
