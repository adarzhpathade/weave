"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { cx } from "@/components/assignments/classes";
import { UnsavedConfirmDialog } from "@/components/admin/ui/UnsavedConfirmDialog";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { subjectBg } from "@/components/subjects/format";
import { Button } from "@/components/ui/button";
import { PlusIcon, SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  addTopic,
  addUnit,
  createSubject,
  deleteTopic,
  deleteUnit,
  moveTopic,
  moveUnit,
  renameTopic,
  renameUnit,
  updateSubjectAndPlans,
} from "@/lib/actions/adminSyllabus";
import {
  colorIndexFromToken,
  createSubjectSchema,
  SUBJECT_COLOR_TOKENS,
  type ProgramSubjectKind,
  type SubjectColorToken,
} from "@/lib/admin/syllabusSchema";
import type {
  AdminProgramInfo,
  AdminSyllabusSubject,
} from "@/lib/db/queries/admin/syllabus";

export type SyllabusPanelMode =
  | { kind: "closed" }
  | { kind: "new"; defaultProgramId: string; defaultSemester: number }
  | { kind: "edit"; subject: AdminSyllabusSubject };

export type SyllabusPanelProps = {
  id: string;
  mode: SyllabusPanelMode;
  programs: readonly AdminProgramInfo[];
  returnFocusId?: string;
  onClose: () => void;
  onChanged: (message: string) => void;
};

type PlacementDraft = {
  enabled: boolean;
  semester: number;
  order: number;
  kind: ProgramSubjectKind;
  electiveGroup: string;
};

type DeleteTarget =
  | { kind: "unit"; id: string; title: string }
  | { kind: "topic"; id: string; title: string };

const SELECT_CLASS =
  "h-field w-full rounded-sm stroke-field border-line bg-app px-3 text-small text-ink transition-colors duration-fast outline-none focus:border-ink";

const MINI_BTN =
  "inline-flex h-8 items-center justify-center rounded-pill border border-line bg-surface px-2.5 font-mono text-mono-xs font-bold text-ink transition-colors duration-fast hover:border-ink disabled:pointer-events-none disabled:opacity-40";

function buildInitialPlacements(
  mode: SyllabusPanelMode,
  programs: readonly AdminProgramInfo[],
): Record<string, PlacementDraft> {
  const map: Record<string, PlacementDraft> = {};
  for (const prog of programs) {
    if (mode.kind === "edit") {
      const existing = mode.subject.placements.find((p) => p.programId === prog.id);
      if (existing) {
        map[prog.id] = {
          enabled: true,
          semester: existing.semester,
          order: existing.order,
          kind: existing.kind,
          electiveGroup: existing.electiveGroup ?? "",
        };
        continue;
      }
    }
    const defaultSem = mode.kind === "new" ? mode.defaultSemester : 5;
    const defaultEnabled = mode.kind === "new" && prog.id === mode.defaultProgramId;
    map[prog.id] = {
      enabled: defaultEnabled,
      semester: defaultSem,
      order: 1,
      kind: "core",
      electiveGroup: "",
    };
  }
  return map;
}

/** Enter in a unit or topic field runs that field's own button instead of saving the whole subject. */
function submitOnEnter(event: KeyboardEvent<HTMLInputElement>, action: () => void): void {
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  event.preventDefault();
  action();
}

export function SyllabusPanel({
  id,
  mode,
  programs,
  returnFocusId,
  onClose,
  onChanged,
}: SyllabusPanelProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();

  const open = mode.kind !== "closed";
  const editingSubject = mode.kind === "edit" ? mode.subject : null;

  const initialCode = editingSubject?.code ?? "";
  const initialName = editingSubject?.name ?? "";
  const initialShortName = editingSubject?.shortName ?? "";
  const initialColor: SubjectColorToken = editingSubject?.colorToken ?? "subject-1";
  const initialPlacementsKey =
    mode.kind === "closed"
      ? "closed"
      : mode.kind === "new"
        ? `new:${mode.defaultProgramId}:${mode.defaultSemester}`
        : `edit:${mode.subject.id}:${mode.subject.code}:${mode.subject.name}:${mode.subject.shortName}:${mode.subject.colorToken}:${JSON.stringify(mode.subject.placements)}`;

  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState(initialName);
  const [shortName, setShortName] = useState(initialShortName);
  const [colorToken, setColorToken] = useState<SubjectColorToken>(initialColor);
  const [placements, setPlacements] = useState<Record<string, PlacementDraft>>(() =>
    buildInitialPlacements(mode, programs),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [newTopicTitleByUnit, setNewTopicTitleByUnit] = useState<Record<string, string>>({});
  const [renamingUnit, setRenamingUnit] = useState<{ id: string; title: string } | null>(null);
  const [renamingTopic, setRenamingTopic] = useState<{ id: string; title: string } | null>(null);
  const [treeBusy, setTreeBusy] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [prevKey, setPrevKey] = useState(initialPlacementsKey);
  if (initialPlacementsKey !== prevKey) {
    setPrevKey(initialPlacementsKey);
    setCode(initialCode);
    setName(initialName);
    setShortName(initialShortName);
    setColorToken(initialColor);
    setPlacements(buildInitialPlacements(mode, programs));
    setFormError(null);
    setNewUnitTitle("");
    setNewTopicTitleByUnit({});
    setRenamingUnit(null);
    setRenamingTopic(null);
    setTreeError(null);
    setDeleteTarget(null);
    setDeleteError(null);
    setConfirmDiscard(false);
  }

  const formId = useId();
  const baseId = useId();
  const codeIds = fieldIds(`${baseId}-code`);
  const nameIds = fieldIds(`${baseId}-name`);
  const shortIds = fieldIds(`${baseId}-short`);
  const codeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    codeInputRef.current?.focus({ preventScroll: true });
  }, [open, initialPlacementsKey]);

  const initialSerializedPlacements = JSON.stringify(buildInitialPlacements(mode, programs));
  const isDirty =
    open &&
    (code.trim().toUpperCase() !== initialCode ||
      name.trim() !== initialName ||
      shortName.trim() !== initialShortName ||
      colorToken !== initialColor ||
      JSON.stringify(placements) !== initialSerializedPlacements);

  function requestClose() {
    if (savingSubject || treeBusy || deleting) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function refreshTree(message: string) {
    setTreeError(null);
    onChanged(message);
    startRefresh(() => {
      router.refresh();
    });
  }

  async function handleSaveSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingSubject || treeBusy) return;

    const activePlacements = programs
      .filter((prog) => placements[prog.id]?.enabled)
      .map((prog) => {
        const draft = placements[prog.id]!;
        return {
          programId: prog.id,
          semester: draft.semester,
          order: draft.order,
          kind: draft.kind,
          electiveGroup: draft.kind === "core" ? null : draft.electiveGroup,
        };
      });

    const parsed = createSubjectSchema.safeParse({
      code,
      name,
      shortName,
      colorToken,
      placements: activePlacements,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Please check the subject details.");
      return;
    }

    setSavingSubject(true);
    setFormError(null);

    try {
      const res = editingSubject
        ? await updateSubjectAndPlans({
            id: editingSubject.id,
            ...parsed.data,
          })
        : await createSubject(parsed.data);

      if (!res.ok) {
        setFormError(res.error.message);
        return;
      }

      onChanged(editingSubject ? "Subject updated." : "Subject added.");
      if (!editingSubject) {
        onClose();
      }
      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setFormError("Couldn't save subject right now. Check your connection and try again.");
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleAddUnit() {
    if (!editingSubject || treeBusy) return;
    const title = newUnitTitle.trim();
    if (title.length < 2) {
      setTreeError("Unit title must be at least 2 characters.");
      return;
    }
    setTreeBusy(true);
    setTreeError(null);
    try {
      const res = await addUnit({ subjectId: editingSubject.id, title });
      if (!res.ok) {
        setTreeError(res.error.message);
        return;
      }
      setNewUnitTitle("");
      refreshTree("Unit added.");
    } catch {
      setTreeError("Couldn't add unit right now.");
    } finally {
      setTreeBusy(false);
    }
  }

  async function handleRenameUnitSubmit() {
    if (!renamingUnit || treeBusy) return;
    setTreeBusy(true);
    setTreeError(null);
    try {
      const res = await renameUnit({ unitId: renamingUnit.id, title: renamingUnit.title });
      if (!res.ok) {
        setTreeError(res.error.message);
        return;
      }
      setRenamingUnit(null);
      refreshTree("Unit renamed.");
    } catch {
      setTreeError("Couldn't rename unit right now.");
    } finally {
      setTreeBusy(false);
    }
  }

  async function handleMoveUnit(unitId: string, direction: "up" | "down") {
    if (treeBusy) return;
    setTreeBusy(true);
    setTreeError(null);
    try {
      const res = await moveUnit({ unitId, direction });
      if (!res.ok) {
        setTreeError(res.error.message);
        return;
      }
      refreshTree("Unit order updated.");
    } catch {
      setTreeError("Couldn't reorder unit right now.");
    } finally {
      setTreeBusy(false);
    }
  }

  async function handleAddTopic(unitId: string) {
    if (treeBusy) return;
    const title = (newTopicTitleByUnit[unitId] ?? "").trim();
    if (title.length < 2) {
      setTreeError("Topic title must be at least 2 characters.");
      return;
    }
    setTreeBusy(true);
    setTreeError(null);
    try {
      const res = await addTopic({ unitId, title });
      if (!res.ok) {
        setTreeError(res.error.message);
        return;
      }
      setNewTopicTitleByUnit((prev) => ({ ...prev, [unitId]: "" }));
      refreshTree("Topic added.");
    } catch {
      setTreeError("Couldn't add topic right now.");
    } finally {
      setTreeBusy(false);
    }
  }

  async function handleRenameTopicSubmit() {
    if (!renamingTopic || treeBusy) return;
    setTreeBusy(true);
    setTreeError(null);
    try {
      const res = await renameTopic({ topicId: renamingTopic.id, title: renamingTopic.title });
      if (!res.ok) {
        setTreeError(res.error.message);
        return;
      }
      setRenamingTopic(null);
      refreshTree("Topic renamed.");
    } catch {
      setTreeError("Couldn't rename topic right now.");
    } finally {
      setTreeBusy(false);
    }
  }

  async function handleMoveTopic(topicId: string, direction: "up" | "down") {
    if (treeBusy) return;
    setTreeBusy(true);
    setTreeError(null);
    try {
      const res = await moveTopic({ topicId, direction });
      if (!res.ok) {
        setTreeError(res.error.message);
        return;
      }
      refreshTree("Topic order updated.");
    } catch {
      setTreeError("Couldn't reorder topic right now.");
    } finally {
      setTreeBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res =
        deleteTarget.kind === "unit"
          ? await deleteUnit(deleteTarget.id)
          : await deleteTopic(deleteTarget.id);

      if (!res.ok) {
        setDeleteError(res.error.message);
        return;
      }

      const label = deleteTarget.kind === "unit" ? "Unit deleted." : "Topic deleted.";
      setDeleteTarget(null);
      setDeleteError(null);
      refreshTree(label);
    } catch {
      setDeleteError("Couldn't delete right now. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  const sharedPrograms = editingSubject
    ? editingSubject.placements.map((p) => p.programCode)
    : [];

  return (
    <>
      <SidePanel
        id={id}
        open={open}
        onClose={requestClose}
        label={editingSubject ? "Edit subject" : "Add subject"}
        title={editingSubject ? `${editingSubject.shortName} · ${editingSubject.name}` : "Add subject"}
        eyebrow={
          editingSubject ? (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {`${editingSubject.code} · ${editingSubject.units.length} units`}
            </span>
          ) : (
            <span className="font-mono text-label tracking-label text-muted uppercase">
              New subject
            </span>
          )
        }
        contentKey={
          editingSubject
            ? `edit:${editingSubject.id}`
            : mode.kind === "new"
              ? `new:${mode.defaultProgramId}:${mode.defaultSemester}`
              : "closed"
        }
        returnFocusId={returnFocusId}
        footer={
          open ? (
            <div className="flex w-full items-center justify-end gap-2">
              <Button
                type="submit"
                form={formId}
                variant="lime"
                disabled={savingSubject || treeBusy}
              >
                {savingSubject ? (
                  <>
                    <SpinnerIcon className="size-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : editingSubject ? (
                  "Save subject & plan"
                ) : (
                  "Add subject"
                )}
              </Button>
            </div>
          ) : undefined
        }
      >
        {open ? (
          <div className="grid gap-6">
            {sharedPrograms.length > 1 ? (
              <div className="rounded-sm border border-line bg-app px-3.5 py-2.5 text-hint text-ink">
                <span className="font-bold">Shared subject: </span>
                <span className="text-muted">
                  {`Used by ${sharedPrograms.join(" and ")}. Changes to code, name, units, or topics update all programs once.`}
                </span>
              </div>
            ) : null}

            <form id={formId} noValidate onSubmit={handleSaveSubject} className="grid gap-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Code" htmlFor={codeIds.inputId} required>
                  <Input
                    ref={codeInputRef}
                    id={codeIds.inputId}
                    value={code}
                    readOnly={savingSubject}
                    placeholder="CSIT-501"
                    onChange={(event) => {
                      setCode(event.target.value);
                      setFormError(null);
                    }}
                  />
                </Field>

                <Field label="Short name" htmlFor={shortIds.inputId} required>
                  <Input
                    id={shortIds.inputId}
                    value={shortName}
                    readOnly={savingSubject}
                    placeholder="CN"
                    onChange={(event) => {
                      setShortName(event.target.value);
                      setFormError(null);
                    }}
                  />
                </Field>
              </div>

              <Field label="Subject name" htmlFor={nameIds.inputId} required>
                <Input
                  id={nameIds.inputId}
                  value={name}
                  readOnly={savingSubject}
                  placeholder="Computer Networking"
                  onChange={(event) => {
                    setName(event.target.value);
                    setFormError(null);
                  }}
                />
              </Field>

              <div className="grid gap-1.5">
                <span className="text-field-label font-bold text-ink">Colour</span>
                <div role="radiogroup" aria-label="Subject colour" className="flex flex-wrap gap-2">
                  {SUBJECT_COLOR_TOKENS.map((token, idx) => {
                    const selected = colorToken === token;
                    return (
                      <button
                        key={token}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`Subject colour ${idx + 1}`}
                        onClick={() => {
                          setColorToken(token);
                          setFormError(null);
                        }}
                        className={cx(
                          "inline-flex h-9 w-11 items-center justify-center rounded-pill border transition-transform duration-fast active:scale-95",
                          subjectBg(colorIndexFromToken(token)),
                          selected ? "border-ink ring-2 ring-ink" : "border-line opacity-80 hover:opacity-100",
                        )}
                      >
                        {selected ? <span className="size-2 rounded-full bg-ink" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-2.5 border-t border-line pt-4">
                <h3 className="text-row font-bold text-ink">Program semester plans</h3>
                {programs.map((prog) => {
                  const draft = placements[prog.id] ?? {
                    enabled: false,
                    semester: 5,
                    order: 1,
                    kind: "core" as ProgramSubjectKind,
                    electiveGroup: "",
                  };
                  const toggleId = `${baseId}-prog-${prog.id}`;

                  return (
                    <div
                      key={prog.id}
                      className="grid gap-3 rounded-sm border border-line bg-app p-3"
                    >
                      <label htmlFor={toggleId} className="flex items-center gap-2.5 text-small font-bold text-ink">
                        <input
                          id={toggleId}
                          type="checkbox"
                          checked={draft.enabled}
                          disabled={savingSubject}
                          onChange={(event) => {
                            const enabled = event.target.checked;
                            setPlacements((prev) => ({
                              ...prev,
                              [prog.id]: { ...draft, enabled },
                            }));
                            setFormError(null);
                          }}
                          className="size-4 accent-ink"
                        />
                        <span>{`${prog.code} · ${prog.name}`}</span>
                      </label>

                      {draft.enabled ? (
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="grid gap-1 text-hint font-semibold text-muted">
                            <span>Semester</span>
                            <select
                              value={draft.semester}
                              disabled={savingSubject}
                              onChange={(event) => {
                                const semester = Number(event.target.value);
                                setPlacements((prev) => ({
                                  ...prev,
                                  [prog.id]: { ...draft, semester },
                                }));
                                setFormError(null);
                              }}
                              className={SELECT_CLASS}
                            >
                              {[3, 4, 5, 6, 7, 8].map((sem) => (
                                <option key={sem} value={sem}>
                                  {`Sem ${sem}`}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="grid gap-1 text-hint font-semibold text-muted">
                            <span>Order</span>
                            <Input
                              type="number"
                              min={1}
                              max={50}
                              value={draft.order}
                              readOnly={savingSubject}
                              onChange={(event) => {
                                const order = Number.parseInt(event.target.value, 10) || 1;
                                setPlacements((prev) => ({
                                  ...prev,
                                  [prog.id]: { ...draft, order },
                                }));
                                setFormError(null);
                              }}
                            />
                          </label>

                          <label className="col-span-2 grid gap-1 text-hint font-semibold text-muted">
                            <span>Kind</span>
                            <select
                              value={draft.kind}
                              disabled={savingSubject}
                              onChange={(event) => {
                                const kind = event.target.value as ProgramSubjectKind;
                                setPlacements((prev) => ({
                                  ...prev,
                                  [prog.id]: {
                                    ...draft,
                                    kind,
                                    electiveGroup: kind === "core" ? "" : draft.electiveGroup,
                                  },
                                }));
                                setFormError(null);
                              }}
                              className={SELECT_CLASS}
                            >
                              <option value="core">Core</option>
                              <option value="departmental_elective">Departmental elective</option>
                              <option value="open_elective">Open elective</option>
                            </select>
                          </label>

                          {draft.kind !== "core" ? (
                            <label className="col-span-2 grid gap-1 text-hint font-semibold text-muted">
                              <span>Elective group</span>
                              <Input
                                type="text"
                                value={draft.electiveGroup}
                                readOnly={savingSubject}
                                placeholder="CSIT-503"
                                onChange={(event) => {
                                  setPlacements((prev) => ({
                                    ...prev,
                                    [prog.id]: { ...draft, electiveGroup: event.target.value },
                                  }));
                                  setFormError(null);
                                }}
                              />
                            </label>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {formError ? (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
                >
                  {formError}
                </p>
              ) : null}
            </form>

            {editingSubject ? (
              <div className="grid gap-3 border-t border-line pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-row font-bold text-ink">Units &amp; topics</h3>
                  <span className="font-mono text-mono-xs text-muted tabular-nums">
                    {`${editingSubject.units.length} units`}
                  </span>
                </div>

                {treeError ? (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
                  >
                    {treeError}
                  </p>
                ) : null}

                {editingSubject.units.length === 0 ? (
                  <p className="text-small text-muted">No units yet. Add the first unit below.</p>
                ) : (
                  <div className="grid gap-3">
                    {editingSubject.units.map((unit, unitIndex) => {
                      const isRenamingThisUnit = renamingUnit?.id === unit.id;
                      const draftTopic = newTopicTitleByUnit[unit.id] ?? "";

                      return (
                        <div
                          key={unit.id}
                          className="grid gap-2.5 rounded-sm border border-line bg-app p-3"
                        >
                          <div className="grid gap-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
                                {`Unit ${unit.order}`}
                              </span>
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  disabled={treeBusy || unitIndex === 0}
                                  onClick={() => handleMoveUnit(unit.id, "up")}
                                  aria-label={`Move unit ${unit.order} up`}
                                  className={MINI_BTN}
                                >
                                  Up
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    treeBusy || unitIndex === editingSubject.units.length - 1
                                  }
                                  onClick={() => handleMoveUnit(unit.id, "down")}
                                  aria-label={`Move unit ${unit.order} down`}
                                  className={MINI_BTN}
                                >
                                  Down
                                </button>
                                <button
                                  type="button"
                                  disabled={treeBusy}
                                  onClick={() =>
                                    setRenamingUnit(
                                      isRenamingThisUnit
                                        ? null
                                        : { id: unit.id, title: unit.title },
                                    )
                                  }
                                  className={MINI_BTN}
                                >
                                  {isRenamingThisUnit ? "Cancel" : "Rename"}
                                </button>
                                <button
                                  type="button"
                                  disabled={treeBusy}
                                  onClick={() => {
                                    setDeleteError(null);
                                    setDeleteTarget({
                                      kind: "unit",
                                      id: unit.id,
                                      title: unit.title,
                                    });
                                  }}
                                  className={cx(MINI_BTN, "text-missing")}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>

                            {isRenamingThisUnit && renamingUnit ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  value={renamingUnit.title}
                                  readOnly={treeBusy}
                                  aria-label="New unit title"
                                  onKeyDown={(event) => submitOnEnter(event, handleRenameUnitSubmit)}
                                  onChange={(event) =>
                                    setRenamingUnit({ ...renamingUnit, title: event.target.value })
                                  }
                                />
                                <Button
                                  type="button"
                                  variant="ink"
                                  disabled={treeBusy}
                                  onClick={handleRenameUnitSubmit}
                                >
                                  Save
                                </Button>
                              </div>
                            ) : (
                              <p className="text-small font-bold text-ink">{unit.title}</p>
                            )}
                          </div>

                          <div className="grid gap-1.5 border-t border-line pt-2.5">
                            {unit.topics.length === 0 ? (
                              <p className="text-hint text-muted">No topics in this unit yet.</p>
                            ) : (
                              <ul className="grid gap-1.5">
                                {unit.topics.map((topic, topicIndex) => {
                                  const isRenamingThisTopic = renamingTopic?.id === topic.id;
                                  return (
                                    <li
                                      key={topic.id}
                                      className="grid gap-1.5 rounded-xs border border-line bg-surface px-2.5 py-2"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-mono text-mono-xs text-muted tabular-nums">
                                          {`${unit.order}.${topic.order}`}
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1">
                                          <button
                                            type="button"
                                            disabled={treeBusy || topicIndex === 0}
                                            onClick={() => handleMoveTopic(topic.id, "up")}
                                            aria-label={`Move topic ${topic.title} up`}
                                            className={MINI_BTN}
                                          >
                                            Up
                                          </button>
                                          <button
                                            type="button"
                                            disabled={
                                              treeBusy || topicIndex === unit.topics.length - 1
                                            }
                                            onClick={() => handleMoveTopic(topic.id, "down")}
                                            aria-label={`Move topic ${topic.title} down`}
                                            className={MINI_BTN}
                                          >
                                            Down
                                          </button>
                                          <button
                                            type="button"
                                            disabled={treeBusy}
                                            onClick={() =>
                                              setRenamingTopic(
                                                isRenamingThisTopic
                                                  ? null
                                                  : { id: topic.id, title: topic.title },
                                              )
                                            }
                                            className={MINI_BTN}
                                          >
                                            {isRenamingThisTopic ? "Cancel" : "Rename"}
                                          </button>
                                          <button
                                            type="button"
                                            disabled={treeBusy}
                                            onClick={() => {
                                              setDeleteError(null);
                                              setDeleteTarget({
                                                kind: "topic",
                                                id: topic.id,
                                                title: topic.title,
                                              });
                                            }}
                                            className={cx(MINI_BTN, "text-missing")}
                                          >
                                            Delete
                                          </button>
                                        </div>
                                      </div>

                                      {isRenamingThisTopic && renamingTopic ? (
                                        <div className="flex items-center gap-2">
                                          <Input
                                            value={renamingTopic.title}
                                            readOnly={treeBusy}
                                            aria-label="New topic title"
                                            onKeyDown={(event) => submitOnEnter(event, handleRenameTopicSubmit)}
                                            onChange={(event) =>
                                              setRenamingTopic({
                                                ...renamingTopic,
                                                title: event.target.value,
                                              })
                                            }
                                          />
                                          <Button
                                            type="button"
                                            variant="ink"
                                            disabled={treeBusy}
                                            onClick={handleRenameTopicSubmit}
                                          >
                                            Save
                                          </Button>
                                        </div>
                                      ) : (
                                        <p className="text-small text-ink">{topic.title}</p>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            )}

                            <div className="mt-1 flex items-center gap-2">
                              <Input
                                value={draftTopic}
                                readOnly={treeBusy}
                                placeholder="Add topic title…"
                                aria-label={`Add topic to unit ${unit.order}`}
                                onKeyDown={(event) => submitOnEnter(event, () => handleAddTopic(unit.id))}
                                onChange={(event) =>
                                  setNewTopicTitleByUnit((prev) => ({
                                    ...prev,
                                    [unit.id]: event.target.value,
                                  }))
                                }
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                disabled={treeBusy}
                                onClick={() => handleAddTopic(unit.id)}
                                className="flex-none px-3.5"
                              >
                                Add
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <Input
                    value={newUnitTitle}
                    readOnly={treeBusy}
                    placeholder="New unit title…"
                    onKeyDown={(event) => submitOnEnter(event, handleAddUnit)}
                    aria-label="New unit title"
                    onChange={(event) => {
                      setNewUnitTitle(event.target.value);
                      setTreeError(null);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={treeBusy}
                    onClick={handleAddUnit}
                    className="flex-none px-3.5"
                  >
                    <PlusIcon className="size-4" />
                    <span>Unit</span>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="border-t border-line pt-4 text-hint text-muted">
                Save the subject first to add units and topics.
              </p>
            )}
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
        open={deleteTarget !== null}
        title={
          deleteTarget
            ? `Delete ${deleteTarget.kind} "${deleteTarget.title}"?`
            : "Delete?"
        }
        body="Deleting this changes students' progress numbers. Only unused units and topics can be deleted."
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (deleting) return;
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
    </>
  );
}
