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
import { FilterChips, type FilterChipOption } from "@/components/faculty/ui/FilterChips";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import { colorIndexFromToken, type ProgramSubjectKind } from "@/lib/admin/syllabusSchema";
import type {
  AdminSyllabusData,
  AdminSyllabusSubject,
} from "@/lib/db/queries/admin/syllabus";
import { SyllabusPanel, type SyllabusPanelMode } from "./SyllabusPanel";

export type SyllabusScreenProps = {
  data: AdminSyllabusData;
  initialOpenSubjectId: string | null;
  initialOpenImport: boolean;
};

type SemesterKey = "3" | "4" | "5" | "6" | "7" | "8";

const TABLE_COLUMNS = "grid-cols-1 lg:grid-cols-12";

const PANEL_ID = "syllabus-panel";
const IMPORT_PANEL_ID = "syllabus-import-panel";

function rowButtonId(subjectId: string): string {
  return `syllabus-row-${subjectId}`;
}

function formatKindLabel(kind: ProgramSubjectKind, electiveGroup: string | null): string {
  if (kind === "core") return "Core";
  const prefix = kind === "departmental_elective" ? "Dept. elective" : "Open elective";
  return electiveGroup ? `${prefix} · ${electiveGroup}` : prefix;
}

export function SyllabusScreen({
  data,
  initialOpenSubjectId,
  initialOpenImport,
}: SyllabusScreenProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();

  const initialSubject = initialOpenSubjectId
    ? data.subjects.find((s) => s.id === initialOpenSubjectId) ?? null
    : null;
  const initialPlacement = initialSubject?.placements[0];

  const [programId, setProgramId] = useState<string>(
    () => initialPlacement?.programId ?? data.programs[0]?.id ?? "",
  );
  const [semester, setSemester] = useState<SemesterKey>(() =>
    initialPlacement ? (String(initialPlacement.semester) as SemesterKey) : "5",
  );
  const [openSubjectId, setOpenSubjectId] = useState<string | null>(() =>
    initialOpenImport ? null : initialSubject?.id ?? null,
  );
  const [newOpen, setNewOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(initialOpenImport);
  const [liveMessage, setLiveMessage] = useState<string | null>(null);

  const [prevOpenImport, setPrevOpenImport] = useState(initialOpenImport);
  if (initialOpenImport !== prevOpenImport) {
    setPrevOpenImport(initialOpenImport);
    if (initialOpenImport) {
      setOpenSubjectId(null);
      setNewOpen(false);
      setImportOpen(true);
    }
  }

  useEffect(() => {
    if (!initialOpenImport && !initialOpenSubjectId) return;
    const url = new URL(window.location.href);
    let changed = false;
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
  }, [initialOpenImport, initialOpenSubjectId]);

  const programOptions = useMemo<readonly FilterChipOption<string>[]>(
    () => data.programs.map((p) => ({ id: p.id, label: p.code })),
    [data.programs],
  );

  const semesterNumber = Number.parseInt(semester, 10);

  const semesterOptions = useMemo<readonly FilterChipOption<SemesterKey>[]>(() => {
    const counts = new Map<number, number>();
    for (const subj of data.subjects) {
      for (const p of subj.placements) {
        if (p.programId === programId) {
          counts.set(p.semester, (counts.get(p.semester) ?? 0) + 1);
        }
      }
    }
    return (["3", "4", "5", "6", "7", "8"] as const).map((s) => ({
      id: s,
      label: `Sem ${s}`,
      count: counts.get(Number(s)) ?? 0,
    }));
  }, [data.subjects, programId]);

  const rows = useMemo(() => {
    const matched: {
      subject: AdminSyllabusSubject;
      order: number;
      kind: ProgramSubjectKind;
      electiveGroup: string | null;
      topicCount: number;
    }[] = [];

    for (const subj of data.subjects) {
      const placement = subj.placements.find(
        (p) => p.programId === programId && p.semester === semesterNumber,
      );
      if (!placement) continue;
      const topicCount = subj.units.reduce((sum, u) => sum + u.topics.length, 0);
      matched.push({
        subject: subj,
        order: placement.order,
        kind: placement.kind,
        electiveGroup: placement.electiveGroup,
        topicCount,
      });
    }

    matched.sort((a, b) => a.order - b.order || a.subject.code.localeCompare(b.subject.code));
    return matched;
  }, [data.subjects, programId, semesterNumber]);

  const editingSubject =
    openSubjectId !== null
      ? data.subjects.find((s) => s.id === openSubjectId) ?? null
      : null;

  const panelMode: SyllabusPanelMode = newOpen
    ? { kind: "new", defaultProgramId: programId, defaultSemester: semesterNumber }
    : editingSubject
      ? { kind: "edit", subject: editingSubject }
      : { kind: "closed" };

  const addButtonId = useId();
  const importButtonId = useId();

  function handleChanged(message: string) {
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
          label={`Curriculum · ${data.subjects.length} ${data.subjects.length === 1 ? "subject" : "subjects"}`}
          title="Syllabus"
          actions={
            <>
              <Button
                id={importButtonId}
                variant="ghost"
                data-panel-trigger
                aria-expanded={importOpen}
                aria-controls={IMPORT_PANEL_ID}
                onClick={() => {
                  setOpenSubjectId(null);
                  setNewOpen(false);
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
                  setOpenSubjectId(null);
                  setImportOpen(false);
                  setNewOpen((cur) => !cur);
                }}
              >
                <PlusIcon className="size-4" />
                <span>Add subject</span>
              </Button>
            </>
          }
        />

        <div
          style={step(1)}
          className="stagger flex animate-fade-up flex-col gap-3 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <FilterChips
            label="Filter by program"
            options={programOptions}
            value={programId}
            onChange={(nextProg) => setProgramId(nextProg)}
          />

          <FilterChips
            label="Filter by semester"
            options={semesterOptions}
            value={semester}
            onChange={(nextSem) => setSemester(nextSem)}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title={`No subjects in Semester ${semester}.`}
            body="Add a subject or import a syllabus CSV."
            action={
              <Button
                variant="lime"
                data-panel-trigger
                onClick={() => {
                  setOpenSubjectId(null);
                  setImportOpen(false);
                  setNewOpen(true);
                }}
              >
                <PlusIcon className="size-4" />
                <span>Add subject</span>
              </Button>
            }
          />
        ) : (
          <div className="grid">
            <DataHead columns={TABLE_COLUMNS} hasArrow className="hidden lg:flex">
              <span className="lg:col-span-1">Order</span>
              <span className="lg:col-span-3">Code</span>
              <span className="lg:col-span-4">Subject</span>
              <span className="lg:col-span-2">Kind</span>
              <span className="text-right lg:col-span-2">Units &amp; topics</span>
            </DataHead>

            <div className="border-t border-line">
              {rows.map((item, index) => {
                const { subject } = item;
                const isOpen = editingSubject?.id === subject.id;
                const sharedCount = subject.placements.length;
                return (
                  <DataRow
                    key={subject.id}
                    columns={TABLE_COLUMNS}
                    buttonId={rowButtonId(subject.id)}
                    panelTrigger
                    ariaExpanded={isOpen}
                    ariaControls={PANEL_ID}
                    onClick={() => {
                      setNewOpen(false);
                      setImportOpen(false);
                      setOpenSubjectId((cur) => (cur === subject.id ? null : subject.id));
                    }}
                    style={step(Math.min(index + 2, 10))}
                    className={cx("animate-lift delay-list", isOpen && "bg-surface")}
                  >
                    <span className="font-mono text-mono text-muted tabular-nums lg:col-span-1">
                      {String(item.order).padStart(2, "0")}
                    </span>

                    <div className="flex items-center gap-2 lg:col-span-3">
                      <ClassTag
                        colorIndex={colorIndexFromToken(subject.colorToken)}
                        short={subject.shortName}
                      />
                      <span className="truncate font-mono text-mono text-muted">
                        {subject.code}
                      </span>
                    </div>

                    <div className="grid min-w-0 gap-0.5 lg:col-span-4">
                      <span className="truncate text-row font-bold text-ink">{subject.name}</span>
                      {sharedCount > 1 ? (
                        <span className="font-mono text-mono-xs text-muted">
                          {`Shared (${subject.placements.map((p) => p.programCode).join(" + ")})`}
                        </span>
                      ) : null}
                    </div>

                    <span className="truncate text-small text-muted lg:col-span-2">
                      {formatKindLabel(item.kind, item.electiveGroup)}
                    </span>

                    <span className="font-mono text-mono text-ink tabular-nums lg:col-span-2 lg:text-right">
                      {`${subject.units.length} units · ${item.topicCount} topics`}
                    </span>
                  </DataRow>
                );
              })}
            </div>
          </div>
        )}
      </FacultyPage>

      <SyllabusPanel
        id={PANEL_ID}
        mode={panelMode}
        programs={data.programs}
        returnFocusId={
          panelMode.kind === "edit"
            ? rowButtonId(panelMode.subject.id)
            : panelMode.kind === "new"
              ? addButtonId
              : undefined
        }
        onClose={() => {
          setNewOpen(false);
          setOpenSubjectId(null);
        }}
        onChanged={handleChanged}
      />

      <CsvImportPanel
        id={IMPORT_PANEL_ID}
        kind="syllabus"
        open={importOpen}
        returnFocusId={importButtonId}
        onClose={() => setImportOpen(false)}
        onImported={handleChanged}
      />
    </>
  );
}
