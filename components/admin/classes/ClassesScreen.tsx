"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import type { AdminClassesPageData, AdminClassRow } from "@/lib/db/queries/admin/classes";
import { ClassPanel, type ClassPanelMode } from "./ClassPanel";

export type ClassesScreenProps = {
  data: AdminClassesPageData;
};

const TABLE_COLUMNS = "grid-cols-1 lg:grid-cols-12";
const PANEL_ID = "admin-class-panel";

function rowButtonId(divisionId: string): string {
  return `admin-class-row-${divisionId}`;
}

export function ClassesScreen({ data }: ClassesScreenProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();

  const [openClassId, setOpenClassId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [liveMessage, setLiveMessage] = useState<string | null>(null);

  const editingClass =
    openClassId !== null
      ? (data.classes.find((c) => c.id === openClassId) ?? null)
      : null;

  const panelMode: ClassPanelMode = newOpen
    ? { kind: "new" }
    : editingClass
      ? { kind: "edit", cls: editingClass }
      : { kind: "closed" };

  const addButtonId = useId();

  function handleToggleClass(cls: AdminClassRow) {
    setNewOpen(false);
    setOpenClassId((cur) => (cur === cls.id ? null : cls.id));
  }

  function handleSaved(message: string) {
    setLiveMessage(message);
    setNewOpen(false);
    setOpenClassId(null);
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
          label={`Divisions · ${data.classes.length} ${data.classes.length === 1 ? "class" : "classes"}`}
          title="Classes"
          actions={
            <Button
              id={addButtonId}
              variant="lime"
              data-panel-trigger
              aria-expanded={newOpen}
              aria-controls={PANEL_ID}
              onClick={() => {
                setOpenClassId(null);
                setNewOpen((cur) => !cur);
              }}
            >
              <PlusIcon className="size-4" />
              <span>Add class</span>
            </Button>
          }
        />

        {data.classes.length === 0 ? (
          <EmptyState
            title="No classes yet."
            body="Add a division for a program and admission year."
            action={
              <Button variant="lime" data-panel-trigger onClick={() => setNewOpen(true)}>
                <PlusIcon className="size-4" />
                <span>Add class</span>
              </Button>
            }
          />
        ) : (
          <div className="grid">
            <DataHead columns={TABLE_COLUMNS} hasArrow className="hidden lg:flex">
              <span className="lg:col-span-1">Program</span>
              <span className="lg:col-span-3">Division</span>
              <span className="lg:col-span-2">Admitted</span>
              <span className="lg:col-span-2">Semester</span>
              <span className="text-right lg:col-span-2">Students</span>
              <span className="text-right lg:col-span-2">Teachers</span>
            </DataHead>

            <div className="border-t border-line">
              {data.classes.map((cls, index) => {
                const isOpen = editingClass?.id === cls.id;
                return (
                  <DataRow
                    key={cls.id}
                    columns={TABLE_COLUMNS}
                    buttonId={rowButtonId(cls.id)}
                    panelTrigger
                    ariaExpanded={isOpen}
                    ariaControls={PANEL_ID}
                    onClick={() => handleToggleClass(cls)}
                    style={step(Math.min(index + 1, 10))}
                    className={cx("animate-lift delay-list", isOpen && "bg-surface")}
                  >
                    <span className="font-mono text-mono font-bold text-muted uppercase lg:col-span-1">
                      {cls.programCode}
                    </span>

                    <span className="truncate text-row font-bold text-ink lg:col-span-3">{cls.name}</span>

                    <span className="font-mono text-mono text-muted tabular-nums lg:col-span-2">
                      {cls.admissionYear}
                    </span>

                    <span className="font-mono text-mono font-bold text-ink tabular-nums lg:col-span-2">
                      {`Sem ${cls.currentSemester}`}
                    </span>

                    <span className="font-mono text-mono text-ink tabular-nums lg:col-span-2 lg:text-right">
                      {`${cls.studentCount} students`}
                    </span>

                    <span className="font-mono text-mono text-muted tabular-nums lg:col-span-2 lg:text-right">
                      {`${cls.teacherCount} teachers`}
                    </span>
                  </DataRow>
                );
              })}
            </div>
          </div>
        )}
      </FacultyPage>

      <ClassPanel
        id={PANEL_ID}
        mode={panelMode}
        programs={data.programs}
        returnFocusId={
          panelMode.kind === "edit"
            ? rowButtonId(panelMode.cls.id)
            : panelMode.kind === "new"
              ? addButtonId
              : undefined
        }
        onClose={() => {
          setNewOpen(false);
          setOpenClassId(null);
        }}
        onSaved={handleSaved}
      />
    </>
  );
}
