"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { UnsavedConfirmDialog } from "@/components/admin/ui/UnsavedConfirmDialog";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  advanceDivisionSemester,
  createDivision,
  updateDivisionName,
} from "@/lib/actions/adminClasses";
import { createDivisionSchema, updateDivisionNameSchema } from "@/lib/admin/classesSchema";
import type { AdminClassProgramOption, AdminClassRow } from "@/lib/db/queries/admin/classes";

export type ClassPanelMode =
  | { kind: "closed" }
  | { kind: "new" }
  | { kind: "edit"; cls: AdminClassRow };

export type ClassPanelProps = {
  id: string;
  mode: ClassPanelMode;
  programs: readonly AdminClassProgramOption[];
  returnFocusId?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
};

const SELECT_CLASS =
  "h-field w-full rounded-sm stroke-field border-line bg-app px-4 text-body text-ink transition-colors duration-fast outline-none focus:border-ink aria-invalid:border-missing";

export function ClassPanel({
  id,
  mode,
  programs,
  returnFocusId,
  onClose,
  onSaved,
}: ClassPanelProps) {
  const open = mode.kind !== "closed";
  const editingClass = mode.kind === "edit" ? mode.cls : null;

  const initialProgramId = editingClass?.programId ?? programs[0]?.id ?? "";
  const initialName = editingClass?.name ?? "";
  const initialYear = String(editingClass?.admissionYear ?? new Date().getFullYear());
  const initialSemester = String(editingClass?.currentSemester ?? 3);

  const contentKey =
    mode.kind === "closed"
      ? "closed"
      : mode.kind === "new"
        ? "new"
        : `edit:${mode.cls.id}:${mode.cls.name}:${mode.cls.currentSemester}`;

  const [programId, setProgramId] = useState(initialProgramId);
  const [name, setName] = useState(initialName);
  const [admissionYear, setAdmissionYear] = useState(initialYear);
  const [currentSemester, setCurrentSemester] = useState(initialSemester);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmMoveOpen, setConfirmMoveOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);

  const [prevKey, setPrevKey] = useState(contentKey);
  if (contentKey !== prevKey) {
    setPrevKey(contentKey);
    setProgramId(initialProgramId);
    setName(initialName);
    setAdmissionYear(initialYear);
    setCurrentSemester(initialSemester);
    setError(null);
    setConfirmDiscard(false);
    setConfirmMoveOpen(false);
    setMoveError(null);
  }

  const formId = useId();
  const baseId = useId();
  const progIds = fieldIds(`${baseId}-prog`);
  const nameIds = fieldIds(`${baseId}-name`);
  const yearIds = fieldIds(`${baseId}-year`);
  const semIds = fieldIds(`${baseId}-sem`);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    nameInputRef.current?.focus({ preventScroll: true });
  }, [open, contentKey]);

  const isDirty = editingClass
    ? name.trim() !== initialName
    : open &&
      (name.trim() !== "" ||
        programId !== initialProgramId ||
        admissionYear !== initialYear ||
        currentSemester !== initialSemester);

  function requestClose() {
    if (saving || moving) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || moving) return;

    setError(null);

    if (editingClass) {
      const parsed = updateDivisionNameSchema.safeParse({ id: editingClass.id, name });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Enter a valid class name.");
        return;
      }
      setSaving(true);
      try {
        const res = await updateDivisionName(parsed.data);
        if (!res.ok) {
          setError(res.error.message);
          return;
        }
        onSaved("Class renamed.");
      } catch {
        setError("Couldn't rename the class right now.");
      } finally {
        setSaving(false);
      }
      return;
    }

    const parsed = createDivisionSchema.safeParse({
      programId,
      name,
      admissionYear,
      currentSemester,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the class details.");
      return;
    }

    setSaving(true);
    try {
      const res = await createDivision(parsed.data);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      onSaved("Class added.");
    } catch {
      setError("Couldn't add the class right now.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmMove() {
    if (!editingClass || moving || saving || editingClass.currentSemester >= 8) return;

    setMoving(true);
    setMoveError(null);

    try {
      const res = await advanceDivisionSemester({
        id: editingClass.id,
        expectedSemester: editingClass.currentSemester,
      });
      if (!res.ok) {
        setMoveError(res.error.message);
        return;
      }
      setConfirmMoveOpen(false);
      onSaved(`${editingClass.name} moved to semester ${res.data.newSemester}.`);
    } catch {
      setMoveError("Couldn't move this class right now. Check your connection and try again.");
    } finally {
      setMoving(false);
    }
  }

  const canAdvance = Boolean(editingClass && editingClass.currentSemester < 8);
  const nextSemester = editingClass ? editingClass.currentSemester + 1 : null;

  return (
    <>
      <SidePanel
        id={id}
        open={open}
        onClose={requestClose}
        label={editingClass ? "Edit class" : "Add class"}
        title={
          editingClass ? `${editingClass.name} (${editingClass.admissionYear})` : "Add class"
        }
        eyebrow={
          editingClass ? (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {`${editingClass.programCode} · Semester ${editingClass.currentSemester}`}
            </span>
          ) : (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              New class
            </span>
          )
        }
        contentKey={contentKey}
        returnFocusId={returnFocusId}
        footer={
          open ? (
            <div className="flex w-full items-center justify-end gap-2">
              <Button type="submit" form={formId} variant="lime" disabled={saving || moving}>
                {saving ? (
                  <>
                    <SpinnerIcon className="size-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : editingClass ? (
                  "Save name"
                ) : (
                  "Add class"
                )}
              </Button>
            </div>
          ) : undefined
        }
      >
        {open ? (
          <div className="grid gap-6">
            <form id={formId} noValidate onSubmit={handleSubmit} className="grid gap-4">
              {editingClass ? (
                <dl className="grid grid-cols-3 gap-3 rounded-sm border border-line bg-app px-3.5 py-2.5">
                  <div>
                    <dt className="font-mono text-mono-xs text-muted uppercase">Program</dt>
                    <dd className="mt-0.5 text-small font-bold text-ink">
                      {editingClass.programCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-mono-xs text-muted uppercase">Students</dt>
                    <dd className="mt-0.5 text-small font-bold tabular-nums text-ink">
                      {editingClass.studentCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-mono-xs text-muted uppercase">Teachers</dt>
                    <dd className="mt-0.5 text-small font-bold tabular-nums text-ink">
                      {editingClass.teacherCount}
                    </dd>
                  </div>
                </dl>
              ) : (
                <Field label="Program" htmlFor={progIds.inputId} required>
                  <select
                    id={progIds.inputId}
                    value={programId}
                    disabled={saving}
                    onChange={(event) => {
                      setProgramId(event.target.value);
                      setError(null);
                    }}
                    className={SELECT_CLASS}
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {`${p.code} · ${p.name}`}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <Field label="Division name" htmlFor={nameIds.inputId} required>
                <Input
                  ref={nameInputRef}
                  id={nameIds.inputId}
                  value={name}
                  readOnly={saving}
                  placeholder="CSIT-2"
                  onChange={(event) => {
                    setName(event.target.value);
                    setError(null);
                  }}
                />
              </Field>

              {!editingClass ? (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Admission year" htmlFor={yearIds.inputId} required>
                    <Input
                      id={yearIds.inputId}
                      type="number"
                      min={2000}
                      max={2100}
                      value={admissionYear}
                      readOnly={saving}
                      onChange={(event) => {
                        setAdmissionYear(event.target.value);
                        setError(null);
                      }}
                    />
                  </Field>

                  <Field label="Current semester" htmlFor={semIds.inputId} required>
                    <select
                      id={semIds.inputId}
                      value={currentSemester}
                      disabled={saving}
                      onChange={(event) => {
                        setCurrentSemester(event.target.value);
                        setError(null);
                      }}
                      className={SELECT_CLASS}
                    >
                      {[3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>
                          {`Semester ${sem}`}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
                >
                  {error}
                </p>
              ) : null}
            </form>

            {editingClass ? (
              <div className="grid gap-3 border-t border-line pt-4">
                <div className="grid gap-1">
                  <h3 className="text-row font-bold text-ink">Semester transition</h3>
                  <p className="text-small text-muted">
                    {canAdvance
                      ? `Currently in semester ${editingClass.currentSemester}. Move the class when the new term begins.`
                      : "Semester 8 is the final semester in Weave and cannot move further."}
                  </p>
                </div>

                {canAdvance && nextSemester ? (
                  <Button
                    type="button"
                    variant="ink"
                    disabled={saving || moving}
                    onClick={() => {
                      setMoveError(null);
                      setConfirmMoveOpen(true);
                    }}
                    className="justify-self-start"
                  >
                    {`Move to semester ${nextSemester}`}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </SidePanel>

      <UnsavedConfirmDialog
        open={confirmDiscard}
        onDiscard={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        onKeepEditing={() => setConfirmDiscard(false)}
      />

      <ConfirmDialog
        open={confirmMoveOpen}
        title={
          editingClass && nextSemester
            ? `Move ${editingClass.name} to semester ${nextSemester}?`
            : "Move to next semester?"
        }
        body={
          <ul className="grid list-disc gap-1.5 pl-4 text-small text-muted">
            <li>Students see the new semester&apos;s subjects, and older semesters stay open.</li>
            <li>Teachers lose access to the old semester&apos;s classes in their lists.</li>
            <li>New teachers must be assigned for the new semester&apos;s subjects.</li>
            <li>Existing student notes and assignment marks stay intact.</li>
          </ul>
        }
        confirmLabel={nextSemester ? `Move to semester ${nextSemester}` : "Move semester"}
        tone="ink"
        busy={moving}
        error={moveError}
        onConfirm={handleConfirmMove}
        onCancel={() => {
          if (moving) return;
          setConfirmMoveOpen(false);
          setMoveError(null);
        }}
      />
    </>
  );
}
