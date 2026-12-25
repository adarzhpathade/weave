"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { cx } from "@/components/assignments/classes";
import { UnsavedConfirmDialog } from "@/components/admin/ui/UnsavedConfirmDialog";
import { SubjectDot } from "@/components/faculty/ui/ClassTag";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  createTeacher,
  removeAllTeacherClasses,
  updateTeacher,
} from "@/lib/actions/adminTeachers";
import { createTeacherSchema } from "@/lib/admin/teachersSchema";
import type {
  AdminTeacherDivisionGroup,
  AdminTeacherRow,
} from "@/lib/db/queries/admin/teachers";

export type TeacherPanelMode =
  | { kind: "closed" }
  | { kind: "new" }
  | { kind: "edit"; teacher: AdminTeacherRow };

export type TeacherPanelProps = {
  id: string;
  mode: TeacherPanelMode;
  divisions: readonly AdminTeacherDivisionGroup[];
  returnFocusId?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
};

type FormErrors = {
  name?: string | null;
  email?: string | null;
  submit?: string | null;
};

function pairKey(divisionId: string, subjectId: string): string {
  return `${divisionId}::${subjectId}`;
}

export function TeacherPanel({
  id,
  mode,
  divisions,
  returnFocusId,
  onClose,
  onSaved,
}: TeacherPanelProps) {
  const open = mode.kind !== "closed";
  const editingTeacher = mode.kind === "edit" ? mode.teacher : null;

  const initialName = editingTeacher?.name ?? "";
  const initialEmail = editingTeacher?.email ?? "";
  const initialPairKeys = useMemo(
    () =>
      editingTeacher
        ? editingTeacher.currentClasses.map((c) => pairKey(c.divisionId, c.subjectId)).sort()
        : [],
    [editingTeacher],
  );

  const contentKey =
    mode.kind === "closed"
      ? "closed"
      : mode.kind === "new"
        ? "new"
        : `edit:${mode.teacher.id}:${mode.teacher.name}:${mode.teacher.email}:${initialPairKeys.join(",")}`;

  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [selectedKeys, setSelectedKeys] = useState<string[]>(initialPairKeys);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const [prevContentKey, setPrevContentKey] = useState(contentKey);
  if (contentKey !== prevContentKey) {
    setPrevContentKey(contentKey);
    setName(initialName);
    setEmail(initialEmail);
    setSelectedKeys(initialPairKeys);
    setErrors({});
    setConfirmDiscard(false);
    setConfirmRemoveOpen(false);
    setRemoveError(null);
  }

  const formId = useId();
  const baseId = useId();
  const nameIds = fieldIds(`${baseId}-name`);
  const emailIds = fieldIds(`${baseId}-email`);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    nameInputRef.current?.focus({ preventScroll: true });
  }, [open, contentKey]);

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const sortedSelectedKey = useMemo(() => [...selectedKeys].sort().join(","), [selectedKeys]);
  const initialSelectedKey = initialPairKeys.join(",");

  const isDirty =
    open &&
    (name.trim() !== initialName ||
      email.trim().toLowerCase() !== initialEmail ||
      sortedSelectedKey !== initialSelectedKey);

  function requestClose() {
    if (saving || removing) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function togglePair(divisionId: string, subjectId: string) {
    const key = pairKey(divisionId, subjectId);
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
    setErrors((prev) => ({ ...prev, submit: null }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || removing) return;

    const classes = selectedKeys.map((key) => {
      const [divisionId = "", subjectId = ""] = key.split("::");
      return { divisionId, subjectId };
    });

    const parsed = createTeacherSchema.safeParse({ name, email, classes });
    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" && !nextErrors.name) nextErrors.name = issue.message;
        else if (key === "email" && !nextErrors.email) nextErrors.email = issue.message;
        else if (!nextErrors.submit) nextErrors.submit = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const result = editingTeacher
        ? await updateTeacher({
            id: editingTeacher.id,
            ...parsed.data,
          })
        : await createTeacher(parsed.data);

      if (!result.ok) {
        const { code, message } = result.error;
        if (code === "EMAIL_TAKEN" || code === "ROLE_CONFLICT") {
          setErrors({ email: message });
        } else {
          setErrors({ submit: message });
        }
        return;
      }

      onSaved(editingTeacher ? "Teacher updated." : "Teacher added.");
    } catch {
      setErrors({ submit: "Couldn't save right now. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveAllClasses() {
    if (!editingTeacher || removing || saving) return;

    setRemoving(true);
    setRemoveError(null);

    try {
      const result = await removeAllTeacherClasses(editingTeacher.id);
      if (!result.ok) {
        setRemoveError(result.error.message);
        return;
      }
      setConfirmRemoveOpen(false);
      onSaved("All current classes removed.");
    } catch {
      setRemoveError("Couldn't remove classes right now. Check your connection and try again.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <SidePanel
        id={id}
        open={open}
        onClose={requestClose}
        label={editingTeacher ? "Edit teacher" : "Add teacher"}
        title={editingTeacher ? editingTeacher.name : "Add teacher"}
        eyebrow={
          editingTeacher ? (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {`${editingTeacher.currentClasses.length} current ${
                editingTeacher.currentClasses.length === 1 ? "class" : "classes"
              }`}
            </span>
          ) : (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              New teacher
            </span>
          )
        }
        contentKey={contentKey}
        returnFocusId={returnFocusId}
        footer={
          open ? (
            <div className="grid w-full gap-2">
              {errors.submit ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
                >
                  {errors.submit}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {editingTeacher && editingTeacher.currentClasses.length > 0 ? (
                  <button
                    type="button"
                    disabled={saving || removing}
                    onClick={() => {
                      setRemoveError(null);
                      setConfirmRemoveOpen(true);
                    }}
                    className="inline-flex h-button items-center justify-center rounded-pill px-4 text-small font-bold text-missing transition-colors duration-fast hover:bg-app active:scale-95 disabled:opacity-50"
                  >
                    Remove all classes
                  </button>
                ) : (
                  <span />
                )}

                <Button type="submit" form={formId} variant="lime" disabled={saving || removing}>
                  {saving ? (
                    <>
                      <SpinnerIcon className="size-4 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : editingTeacher ? (
                    "Save changes"
                  ) : (
                    "Add teacher"
                  )}
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {open ? (
          <form id={formId} noValidate onSubmit={handleSubmit} className="grid gap-5">
            <Field
              label="Full name"
              htmlFor={nameIds.inputId}
              error={errors.name}
              errorId={nameIds.errorId}
              required
            >
              <Input
                ref={nameInputRef}
                id={nameIds.inputId}
                name="name"
                type="text"
                value={name}
                readOnly={saving}
                placeholder="Prof. Meera Joshi"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={nameIds.describedBy(false, Boolean(errors.name))}
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((prev) => ({ ...prev, name: null, submit: null }));
                }}
              />
            </Field>

            <Field
              label="Email"
              htmlFor={emailIds.inputId}
              error={errors.email}
              errorId={emailIds.errorId}
              required
            >
              <Input
                id={emailIds.inputId}
                name="email"
                type="email"
                value={email}
                readOnly={saving}
                autoCapitalize="none"
                placeholder="meera.joshi@college.ac.in"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={emailIds.describedBy(false, Boolean(errors.email))}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrors((prev) => ({ ...prev, email: null, submit: null }));
                }}
              />
            </Field>

            <div className="grid gap-3 border-t border-line pt-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-row font-bold text-ink">Current classes</h3>
                <span className="font-mono text-mono-xs text-muted tabular-nums">
                  {`${selectedKeys.length} selected`}
                </span>
              </div>

              {divisions.length === 0 ? (
                <p className="text-small text-muted">No classes created yet.</p>
              ) : (
                <div className="grid gap-4">
                  {divisions.map((div) => (
                    <fieldset key={div.divisionId} className="grid gap-1.5">
                      <legend className="font-mono text-label tracking-label text-muted uppercase">
                        {`${div.divisionName} (${div.admissionYear}) · Sem ${div.semester}`}
                      </legend>

                      {div.subjects.length === 0 ? (
                        <p className="py-1 text-hint text-muted">
                          No subjects in this semester&apos;s plan yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-line rounded-sm border border-line bg-app">
                          {div.subjects.map((subj) => {
                            const key = pairKey(div.divisionId, subj.subjectId);
                            const checked = selectedSet.has(key);
                            const others = subj.teachers.filter(
                              (t) => !editingTeacher || t.id !== editingTeacher.id,
                            );
                            const checkboxId = `${baseId}-${div.divisionId}-${subj.subjectId}`;

                            return (
                              <label
                                key={key}
                                htmlFor={checkboxId}
                                className={cx(
                                  "flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors duration-fast hover:bg-surface",
                                  checked && "bg-surface",
                                )}
                              >
                                <input
                                  id={checkboxId}
                                  type="checkbox"
                                  checked={checked}
                                  disabled={saving}
                                  onChange={() => togglePair(div.divisionId, subj.subjectId)}
                                  className="mt-1 size-4 flex-none accent-ink"
                                />
                                <div className="grid min-w-0 flex-1 gap-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <SubjectDot colorIndex={subj.colorIndex} className="size-2" />
                                    <span className="font-mono text-mono font-bold text-ink">
                                      {subj.subjectShort}
                                    </span>
                                    <span className="truncate text-small font-semibold text-ink">
                                      {subj.subjectName}
                                    </span>
                                  </div>
                                  {others.length > 0 ? (
                                    <span className="text-hint text-muted">
                                      {`Also: ${others.map((t) => t.name).join(", ")}`}
                                    </span>
                                  ) : null}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </fieldset>
                  ))}
                </div>
              )}
            </div>

            {editingTeacher && editingTeacher.earlierClasses.length > 0 ? (
              <div className="grid gap-2 border-t border-line pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-row font-bold text-ink">Earlier classes</h3>
                  <span className="font-mono text-mono-xs text-muted uppercase">Read only</span>
                </div>
                <ul className="divide-y divide-line rounded-sm border border-line bg-app">
                  {editingTeacher.earlierClasses.map((cls) => (
                    <li
                      key={`${cls.divisionId}:${cls.subjectId}`}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-small text-muted"
                    >
                      <span className="truncate font-semibold text-ink">
                        {`${cls.subjectShort} · ${cls.divisionName}`}
                      </span>
                      <span className="flex-none font-mono text-mono-xs">
                        {cls.semester ? `Sem ${cls.semester}` : cls.subjectCode}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </form>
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
        open={confirmRemoveOpen}
        title="Remove all classes?"
        body={
          editingTeacher
            ? `This unassigns all current-semester classes from ${editingTeacher.name}. Past assignments, marks, and earlier-semester history stay.`
            : ""
        }
        confirmLabel="Remove all classes"
        tone="danger"
        busy={removing}
        error={removeError}
        onConfirm={handleRemoveAllClasses}
        onCancel={() => {
          if (removing) return;
          setConfirmRemoveOpen(false);
          setRemoveError(null);
        }}
      />
    </>
  );
}
