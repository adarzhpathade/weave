"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { cx } from "@/components/assignments/classes";
import { step, studentsText } from "@/components/faculty/format";
import type {
  AssignmentFormOptions,
  AssignmentFormValue,
  FacultyClassRef,
} from "@/components/faculty/types";
import { ChoiceChips, type ChoiceOption } from "@/components/faculty/ui/ChoiceChips";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { TextArea } from "@/components/faculty/ui/TextArea";
import { useLeaveGuard } from "@/components/faculty/ui/useLeaveGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpinnerIcon } from "@/components/ui/icons";
import { signOutFaculty } from "@/lib/actions/auth";
import {
  createAssignment,
  deleteAssignment,
  updateAssignment,
} from "@/lib/actions/facultyAssignments";
import { AssignmentPreview } from "./AssignmentPreview";
import { ClassTags } from "./ClassTags";
import {
  addIstDays,
  dateToIstStrings,
  formatFormDueWords,
  parseIstDateTime,
} from "./dates";

type MarksChoice = "none" | "10" | "20" | "50" | "other";

type FieldErrors = {
  divisionIds?: string;
  title?: string;
  description?: string;
  due?: string;
  marks?: string;
};

type SubjectGroup = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  colorIndex: number;
  semester: number;
  divisions: { id: string; name: string }[];
};

export type AssignmentFormScreenProps =
  | {
      mode: "new";
      facultyName: string;
      options: AssignmentFormOptions;
      prefill?: { subjectId?: string; divisionId?: string };
    }
  | {
      mode: "edit";
      facultyName: string;
      options: AssignmentFormOptions;
      initial: AssignmentFormValue;
    };

const LIST_HREF = "/faculty/assignments";
const DEFAULT_DUE_TIME = "17:00";
const TITLE_MIN = 3;
const TITLE_MAX = 120;
const TITLE_COUNTER_AT = 100;
const DESC_MAX = 2000;
const DESC_COUNTER_AT = 1800;

const MARKS_OPTIONS: readonly ChoiceOption<MarksChoice>[] = [
  { id: "none", label: "No marks" },
  { id: "10", label: "10" },
  { id: "20", label: "20" },
  { id: "50", label: "50" },
  { id: "other", label: "Other" },
];

function groupSubjects(classes: readonly FacultyClassRef[]): SubjectGroup[] {
  const map = new Map<string, SubjectGroup>();

  for (const cls of classes) {
    let entry = map.get(cls.subjectId);
    if (!entry) {
      entry = {
        subjectId: cls.subjectId,
        subjectCode: cls.subjectCode,
        subjectName: cls.subjectName,
        subjectShort: cls.subjectShort,
        colorIndex: cls.colorIndex,
        semester: cls.semester,
        divisions: [],
      };
      map.set(cls.subjectId, entry);
    }
    if (!entry.divisions.some((d) => d.id === cls.divisionId)) {
      entry.divisions.push({ id: cls.divisionId, name: cls.divisionName });
    }
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      divisions: [...group.divisions].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.colorIndex - b.colorIndex || a.subjectShort.localeCompare(b.subjectShort));
}

function marksToState(maxMarks: number | null): { choice: MarksChoice; other: string } {
  if (maxMarks === null) return { choice: "none", other: "" };
  if (maxMarks === 10) return { choice: "10", other: "" };
  if (maxMarks === 20) return { choice: "20", other: "" };
  if (maxMarks === 50) return { choice: "50", other: "" };
  return { choice: "other", other: String(maxMarks) };
}

function resolveMarksValue(
  choice: MarksChoice,
  other: string,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (choice === "none") return { ok: true, value: null };
  if (choice === "10") return { ok: true, value: 10 };
  if (choice === "20") return { ok: true, value: 20 };
  if (choice === "50") return { ok: true, value: 50 };

  const trimmed = other.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return { ok: false, message: "Enter a whole number between 1 and 100." };
  }
  const num = Number.parseInt(trimmed, 10);
  if (!Number.isInteger(num) || num < 1 || num > 100) {
    return { ok: false, message: "Max marks must be between 1 and 100." };
  }
  return { ok: true, value: num };
}

function equalStringSets(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((item) => setB.has(item));
}

/**
 * Shared New (`/faculty/assignments/new`) and Edit (`/faculty/assignments/[assignmentId]/edit`)
 * assignment form with a full-width two-column desktop layout, slide-out `SidePanel` live student
 * preview, inline validation, Ctrl/Cmd+Enter submit, and unsaved-changes protection.
 */
export function AssignmentFormScreen(props: AssignmentFormScreenProps) {
  const { mode, options } = props;
  const subjects = useMemo(() => groupSubjects(options.classes), [options.classes]);

  if (subjects.length === 0) {
    return (
      <FacultyPage>
        <PageHead
          label="Assignments"
          title={mode === "new" ? "New" : "Edit"}
          muted="assignment"
          back={{ href: LIST_HREF, label: "Back to assignments" }}
        />
        <EmptyState
          title="No classes assigned yet."
          body="You don't teach any classes yet. Ask the department to add you."
          action={
            <Link
              href={LIST_HREF}
              className="inline-flex h-button items-center justify-center rounded-pill stroke-field border-line bg-transparent px-5.5 text-button font-bold text-ink transition duration-fast active:scale-95"
            >
              Back to assignments
            </Link>
          }
        />
      </FacultyPage>
    );
  }

  return <AssignmentFormBody {...props} subjects={subjects} />;
}

type BodyProps = AssignmentFormScreenProps & { subjects: SubjectGroup[] };

function AssignmentFormBody(props: BodyProps) {
  const { mode, facultyName, options, subjects } = props;
  const initialEdit = props.mode === "edit" ? props.initial : null;
  const prefill = props.mode === "new" ? props.prefill : undefined;

  const router = useRouter();
  const formId = useId();
  const previewPanelId = useId();
  const previewButtonId = useId();
  const classLabelId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const unitLabelId = useId();
  const dueLabelId = useId();
  const dueDateId = useId();
  const dueTimeId = useId();
  const marksLabelId = useId();
  const otherMarksId = useId();

  const formRef = useRef<HTMLFormElement>(null);
  const serverErrorRef = useRef<HTMLDivElement>(null);
  const divisionsGroupRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const dueDateRef = useRef<HTMLInputElement>(null);
  const dueTimeRef = useRef<HTMLInputElement>(null);
  const otherMarksRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const leaveFrameRef = useRef<number | null>(null);
  const bypassUnloadRef = useRef(false);

  const initialNowMs = Date.parse(options.now);
  const todayIstDate = useMemo(() => dateToIstStrings(options.now).date, [options.now]);

  // Compute deterministic initial values once.
  const defaults = useMemo(() => {
    if (initialEdit) {
      const m = marksToState(initialEdit.maxMarks);
      return {
        subjectId: initialEdit.subjectId,
        divisionIds: [...initialEdit.divisionIds],
        unitId: initialEdit.unitId,
        title: initialEdit.title,
        description: initialEdit.description,
        dueDate: initialEdit.dueDate,
        dueTime: initialEdit.dueTime,
        marksChoice: m.choice,
        otherMarks: m.other,
      };
    }

    const matchedSubject =
      (prefill?.subjectId
        ? subjects.find(
            (s) =>
              s.subjectId === prefill.subjectId ||
              s.subjectShort.toLowerCase() === prefill.subjectId?.toLowerCase(),
          )
        : undefined) ?? subjects[0]!;

    const matchedDivision = prefill?.divisionId
      ? matchedSubject.divisions.find(
          (d) =>
            d.id === prefill.divisionId ||
            d.name.toLowerCase() === prefill.divisionId?.toLowerCase(),
        )
      : undefined;

    const initialDivisions = matchedDivision
      ? [matchedDivision.id]
      : matchedSubject.divisions.map((d) => d.id);

    return {
      subjectId: matchedSubject.subjectId,
      divisionIds: initialDivisions,
      unitId: null as string | null,
      title: "",
      description: "",
      dueDate: addIstDays(todayIstDate, 7),
      dueTime: DEFAULT_DUE_TIME,
      marksChoice: "none" as MarksChoice,
      otherMarks: "",
    };
  }, [initialEdit, prefill, subjects, todayIstDate]);

  const [subjectId, setSubjectId] = useState<string>(defaults.subjectId);
  const [divisionIds, setDivisionIds] = useState<string[]>(defaults.divisionIds);
  const [unitId, setUnitId] = useState<string | null>(defaults.unitId);
  const [title, setTitle] = useState<string>(defaults.title);
  const [description, setDescription] = useState<string>(defaults.description);
  const [dueDate, setDueDate] = useState<string>(defaults.dueDate);
  const [dueTime, setDueTime] = useState<string>(defaults.dueTime);
  const [marksChoice, setMarksChoice] = useState<MarksChoice>(defaults.marksChoice);
  const [otherMarks, setOtherMarks] = useState<string>(defaults.otherMarks);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  const [signOutPending, setSignOutPending] = useState(false);
  const [bypassed, setBypassed] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.subjectId === subjectId) ?? subjects[0]!,
    [subjects, subjectId],
  );

  const subjectUnits = useMemo(
    () => options.unitsBySubject[selectedSubject.subjectId] ?? [],
    [options.unitsBySubject, selectedSubject.subjectId],
  );

  const selectedUnitLabel = useMemo(() => {
    if (!unitId) return null;
    const found = subjectUnits.find((u) => u.id === unitId);
    return found ? `${found.order} · ${found.title}` : null;
  }, [subjectUnits, unitId]);

  const selectedDivisions = useMemo(() => {
    const allowed = new Set(divisionIds);
    return selectedSubject.divisions.filter((d) => allowed.has(d.id));
  }, [selectedSubject.divisions, divisionIds]);

  const duePreview = useMemo(
    () => formatFormDueWords(dueDate, dueTime, initialNowMs),
    [dueDate, dueTime, initialNowMs],
  );

  const dueChangedFromInitial =
    initialEdit === null || dueDate !== initialEdit.dueDate || dueTime !== initialEdit.dueTime;

  const liveDueError =
    duePreview && duePreview.isPast && (mode === "new" || dueChangedFromInitial)
      ? "Due date and time must be in the future."
      : null;

  const displayedDueError = errors.due ?? liveDueError;

  const previewMarks = useMemo(() => {
    const resolved = resolveMarksValue(marksChoice, otherMarks);
    return resolved.ok ? resolved.value : null;
  }, [marksChoice, otherMarks]);

  const previewDueIso = useMemo(() => {
    if (duePreview) return duePreview.date.toISOString();
    const fallback = parseIstDateTime(defaults.dueDate, defaults.dueTime);
    return fallback ? fallback.toISOString() : options.now;
  }, [duePreview, defaults.dueDate, defaults.dueTime, options.now]);

  const isDirty = useMemo(() => {
    if (title !== defaults.title) return true;
    if (description !== defaults.description) return true;
    if (unitId !== defaults.unitId) return true;
    if (dueDate !== defaults.dueDate) return true;
    if (dueTime !== defaults.dueTime) return true;
    if (marksChoice !== defaults.marksChoice) return true;
    if (marksChoice === "other" && otherMarks !== defaults.otherMarks) return true;
    if (mode === "new") {
      if (subjectId !== defaults.subjectId) return true;
      if (!equalStringSets(divisionIds, defaults.divisionIds)) return true;
    }
    return false;
  }, [
    title,
    description,
    unitId,
    dueDate,
    dueTime,
    marksChoice,
    otherMarks,
    mode,
    subjectId,
    divisionIds,
    defaults,
  ]);

  // Warn before browser refresh / tab close when there are unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (bypassUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Ctrl/Cmd + Enter submits from anywhere inside the screen unless a dialog is open.
  useEffect(() => {
    if (leaveTarget !== null || signOutPending || deleteOpen || busy) return;
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [leaveTarget, signOutPending, deleteOpen, busy]);

  function handleSubjectChange(nextSubjectId: string) {
    if (nextSubjectId === subjectId) return;
    const nextGroup = subjects.find((s) => s.subjectId === nextSubjectId);
    if (!nextGroup) return;
    setSubjectId(nextSubjectId);
    setDivisionIds(nextGroup.divisions.map((d) => d.id));
    setUnitId(null);
    setErrors((prev) => ({ ...prev, divisionIds: undefined }));
  }

  function handleDivisionsChange(nextIds: string[]) {
    setDivisionIds(nextIds);
    if (nextIds.length > 0) {
      setErrors((prev) => ({ ...prev, divisionIds: undefined }));
    }
  }

  function applyQuickDue(offsetDays: number) {
    const nextDate = addIstDays(todayIstDate, offsetDays);
    setDueDate(nextDate);
    if (!dueTime.trim()) {
      setDueTime(DEFAULT_DUE_TIME);
    }
    setErrors((prev) => ({ ...prev, due: undefined }));
  }

  useEffect(() => {
    return () => {
      if (leaveFrameRef.current !== null) {
        window.cancelAnimationFrame(leaveFrameRef.current);
      }
    };
  }, []);

  const handleLeaveAttempt = useCallback((href: string) => {
    if (leaveFrameRef.current !== null) {
      window.cancelAnimationFrame(leaveFrameRef.current);
    }
    // Defer opening one frame so FacultyShell clears `inert` as the menu closes.
    leaveFrameRef.current = window.requestAnimationFrame(() => {
      leaveFrameRef.current = null;
      setLeaveTarget(href);
    });
  }, []);

  const handleSignOutAttempt = useCallback(() => {
    if (leaveFrameRef.current !== null) {
      window.cancelAnimationFrame(leaveFrameRef.current);
    }
    leaveFrameRef.current = window.requestAnimationFrame(() => {
      leaveFrameRef.current = null;
      setSignOutPending(true);
    });
  }, []);

  useLeaveGuard(isDirty && !busy && !deleting && !bypassed, handleLeaveAttempt, handleSignOutAttempt);

  const requestLeave = useCallback(
    (href: string) => {
      if (busy || deleting) return;
      if (isDirty) {
        setLeaveTarget(href);
      } else {
        router.push(href);
      }
    },
    [busy, deleting, isDirty, router],
  );

  function focusFirstError(nextErrors: FieldErrors) {
    if (nextErrors.divisionIds) {
      const firstBtn = divisionsGroupRef.current?.querySelector<HTMLButtonElement>("button");
      firstBtn?.focus();
      firstBtn?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (nextErrors.title) {
      titleRef.current?.focus();
      titleRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (nextErrors.description) {
      descriptionRef.current?.focus();
      descriptionRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (nextErrors.due) {
      const target =
        parseIstDateTime(dueDate, DEFAULT_DUE_TIME) && !parseIstDateTime(dueDate, dueTime)
          ? dueTimeRef.current
          : dueDateRef.current;
      target?.focus();
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (nextErrors.marks) {
      otherMarksRef.current?.focus();
      otherMarksRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || busy || deleting) return;

    const nextErrors: FieldErrors = {};

    if (mode === "new" && divisionIds.length === 0) {
      nextErrors.divisionIds = "Choose at least one division.";
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < TITLE_MIN) {
      nextErrors.title = "Title must be at least 3 characters.";
    } else if (trimmedTitle.length > TITLE_MAX) {
      nextErrors.title = "Title must be 120 characters or fewer.";
    }

    const trimmedDescription = description.trim();
    if (trimmedDescription.length > DESC_MAX) {
      nextErrors.description = "Instructions must be 2,000 characters or fewer.";
    }

    const parsedDue = parseIstDateTime(dueDate, dueTime);
    if (!parsedDue) {
      nextErrors.due = "Enter a valid due date and time.";
    } else {
      const dueChanged =
        initialEdit === null ||
        dueDate !== initialEdit.dueDate ||
        dueTime !== initialEdit.dueTime;
      if ((mode === "new" || dueChanged) && parsedDue.getTime() <= Date.now()) {
        nextErrors.due = "Due date and time must be in the future.";
      }
    }

    const marksResolved = resolveMarksValue(marksChoice, otherMarks);
    if (!marksResolved.ok) {
      nextErrors.marks = marksResolved.message;
    }

    setErrors(nextErrors);
    setServerError(null);

    if (Object.keys(nextErrors).length > 0) {
      if (!window.matchMedia("(min-width: 768px)").matches) {
        setPreviewOpen(false);
      }
      focusFirstError(nextErrors);
      return;
    }

    const finalMaxMarks = marksResolved.ok ? marksResolved.value : null;

    submittingRef.current = true;
    setBusy(true);

    try {
      const result =
        mode === "new"
          ? await createAssignment({
              subjectId: selectedSubject.subjectId,
              divisionIds,
              unitId,
              title: trimmedTitle,
              description: trimmedDescription,
              dueDate,
              dueTime,
              maxMarks: finalMaxMarks,
            })
          : await updateAssignment({
              id: initialEdit!.id,
              unitId,
              title: trimmedTitle,
              description: trimmedDescription,
              dueDate,
              dueTime,
              maxMarks: finalMaxMarks,
            });

      if (!result.ok) {
        setServerError(result.error.message);
        if (result.error.code === "MARKS_ABOVE_MAX") {
          setErrors((prev) => ({ ...prev, marks: result.error.message }));
        }
        if (!window.matchMedia("(min-width: 768px)").matches) {
          setPreviewOpen(false);
        }
        window.requestAnimationFrame(() => {
          serverErrorRef.current?.focus({ preventScroll: true });
          serverErrorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
        });
        return;
      }

      bypassUnloadRef.current = true;
      setBypassed(true);
      router.push(LIST_HREF);
      router.refresh();
    } catch {
      setServerError("Something went wrong while saving. Check your connection and try again.");
      if (!window.matchMedia("(min-width: 768px)").matches) {
        setPreviewOpen(false);
      }
      window.requestAnimationFrame(() => {
        serverErrorRef.current?.focus({ preventScroll: true });
        serverErrorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!initialEdit || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteAssignment(initialEdit.id);
      if (!result.ok) {
        setDeleteError(result.error.message);
        return;
      }
      bypassUnloadRef.current = true;
      setBypassed(true);
      setDeleteOpen(false);
      router.push(LIST_HREF);
      router.refresh();
    } catch {
      setDeleteError("Couldn't delete this assignment right now. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const subjectChoiceOptions = useMemo<ChoiceOption<string>[]>(
    () =>
      subjects.map((subject) => ({
        id: subject.subjectId,
        label: subject.subjectShort,
        colorIndex: subject.colorIndex,
      })),
    [subjects],
  );

  const divisionChoiceOptions = useMemo<ChoiceOption<string>[]>(
    () =>
      selectedSubject.divisions.map((division) => ({
        id: division.id,
        label: division.name,
      })),
    [selectedSubject.divisions],
  );

  const quickDueChips = useMemo(
    () => [
      { label: "Tomorrow", offset: 1, date: addIstDays(todayIstDate, 1) },
      { label: "In 3 days", offset: 3, date: addIstDays(todayIstDate, 3) },
      { label: "In a week", offset: 7, date: addIstDays(todayIstDate, 7) },
    ],
    [todayIstDate],
  );

  const hasMarksRecorded = initialEdit !== null && initialEdit.markedCount > 0;
  const submitLabel = mode === "new" ? "Post assignment" : "Save changes";

  const previewNode = (
    <AssignmentPreview
      mode={mode}
      initialNow={initialNowMs}
      subjectCode={selectedSubject.subjectCode}
      subjectName={selectedSubject.subjectName}
      subjectShort={selectedSubject.subjectShort}
      unitLabel={selectedUnitLabel}
      givenBy={facultyName}
      title={title}
      description={description}
      dueAtIso={previewDueIso}
      maxMarks={previewMarks}
      divisionNames={selectedDivisions.map((d) => d.name)}
    />
  );

  return (
    <>
      <FacultyPage>
        <PageHead
          label={`Semester ${selectedSubject.semester} · Assignments`}
          title={mode === "new" ? "New" : "Edit"}
          muted="assignment"
          back={{ href: LIST_HREF, label: "Back to assignments" }}
          actions={
            <>
              <Button
                variant="ghost"
                disabled={busy || deleting}
                onClick={() => requestLeave(LIST_HREF)}
              >
                Cancel
              </Button>
              <Button
                id={previewButtonId}
                variant="ghost"
                data-panel-trigger
                aria-expanded={previewOpen}
                aria-controls={previewPanelId}
                disabled={busy || deleting}
                onClick={() => setPreviewOpen((open) => !open)}
                className="hover:border-ink hover:bg-surface aria-expanded:border-ink aria-expanded:bg-surface"
              >
                Preview
              </Button>
              <Button
                variant="lime"
                type="submit"
                form={formId}
                disabled={busy || deleting}
                aria-busy={busy}
                className="hidden xl:inline-flex"
              >
                {busy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
                <span>{submitLabel}</span>
              </Button>
            </>
          }
        />

        <div data-panel-trigger className="min-w-0">
          <form
            ref={formRef}
            id={formId}
            onSubmit={handleSubmit}
            noValidate
            style={step(1)}
            className="stagger min-w-0 animate-fade-up"
          >
            {serverError ? (
              <div
                ref={serverErrorRef}
                tabIndex={-1}
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-sm border border-missing bg-surface px-4 py-3 text-small font-semibold text-ink before:mt-1.5 before:size-2 before:flex-none before:rounded-full before:bg-missing"
              >
                <span>{serverError}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 xl:grid-cols-2 xl:items-start xl:gap-x-12">
              <div className="min-w-0">
                {/* 1. Class */}
                <QuestionRow label="Class" labelId={classLabelId}>
                  {mode === "new" ? (
                    <div className="grid gap-4">
                      <div className="grid gap-1.5">
                        <ChoiceChips
                          mode="single"
                          label="Subject"
                          labelledBy={classLabelId}
                          options={subjectChoiceOptions}
                          value={selectedSubject.subjectId}
                          onChange={handleSubjectChange}
                        />
                        <span className="text-hint text-muted break-words">
                          {`${selectedSubject.subjectName} · ${selectedSubject.subjectCode}`}
                        </span>
                      </div>

                      <div ref={divisionsGroupRef} className="grid gap-2">
                        <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
                          Divisions
                        </span>
                        <ChoiceChips
                          mode="multi"
                          label="Divisions"
                          options={divisionChoiceOptions}
                          value={divisionIds}
                          onChange={handleDivisionsChange}
                        />
                        {errors.divisionIds ? <InlineError message={errors.divisionIds} /> : null}
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      <ClassTags
                        colorIndex={selectedSubject.colorIndex}
                        subjectShort={selectedSubject.subjectShort}
                        divisions={selectedDivisions}
                      />
                      <span className="text-hint text-muted break-words">
                        {`${selectedSubject.subjectName} · ${selectedSubject.subjectCode}`}
                      </span>
                      <span className="text-fine text-muted">Class can&apos;t be changed after posting.</span>
                    </div>
                  )}
                </QuestionRow>

                {/* 2. Title */}
                <QuestionRow label="Title" htmlFor={titleId}>
                  <div className="grid max-w-2xl gap-1.5">
                    <div className="flex items-baseline gap-3">
                      <input
                        ref={titleRef}
                        id={titleId}
                        type="text"
                        value={title}
                        maxLength={TITLE_MAX}
                        aria-invalid={Boolean(errors.title) || undefined}
                        aria-describedby={errors.title ? `${titleId}-error` : undefined}
                        onChange={(event) => {
                          setTitle(event.target.value);
                          if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                        }}
                        placeholder="What should students work on?"
                        autoComplete="off"
                        className="min-w-0 flex-1 border-b border-transparent bg-transparent py-1 text-title font-extrabold tracking-title text-ink transition-colors duration-fast outline-none placeholder:font-bold placeholder:text-muted/60 focus:border-ink aria-invalid:border-missing"
                      />
                      {title.length >= TITLE_COUNTER_AT ? (
                        <span
                          aria-live="polite"
                          className={cx(
                            "flex-none font-mono text-mono-xs tabular-nums",
                            title.length >= TITLE_MAX ? "font-bold text-missing" : "text-muted",
                          )}
                        >
                          {`${title.length} / ${TITLE_MAX}`}
                        </span>
                      ) : null}
                    </div>
                    {errors.title ? <InlineError id={`${titleId}-error`} message={errors.title} /> : null}
                  </div>
                </QuestionRow>

                {/* 3. Instructions */}
                <QuestionRow label="Instructions" htmlFor={descriptionId} hint="Optional">
                  <div className="grid max-w-2xl gap-1.5">
                    <TextArea
                      ref={descriptionRef}
                      id={descriptionId}
                      rows={5}
                      maxLength={DESC_MAX}
                      value={description}
                      aria-invalid={Boolean(errors.description) || undefined}
                      aria-describedby={errors.description ? `${descriptionId}-error` : undefined}
                      onChange={(event) => {
                        setDescription(event.target.value);
                        if (errors.description) {
                          setErrors((prev) => ({ ...prev, description: undefined }));
                        }
                      }}
                      placeholder="Add questions, references or submission notes (submit on paper in class)."
                      className="field-sizing-content"
                    />
                    {description.length >= DESC_COUNTER_AT ? (
                      <span className="justify-self-end font-mono text-mono-xs text-muted tabular-nums">
                        {`${description.length} / ${DESC_MAX}`}
                      </span>
                    ) : null}
                    {errors.description ? (
                      <InlineError id={`${descriptionId}-error`} message={errors.description} />
                    ) : null}
                  </div>
                </QuestionRow>
              </div>

              <div className="min-w-0">
                {/* 4. Unit */}
                <QuestionRow label="Unit" labelId={unitLabelId}>
                  <div
                    role="radiogroup"
                    aria-labelledby={unitLabelId}
                    className="grid max-w-2xl border-t border-line"
                  >
                    <UnitRadioRow
                      name="assignment-unit"
                      checked={unitId === null}
                      indexLabel="All"
                      title="Whole subject"
                      onSelect={() => setUnitId(null)}
                    />
                    {subjectUnits.map((unit) => (
                      <UnitRadioRow
                        key={unit.id}
                        name="assignment-unit"
                        checked={unitId === unit.id}
                        indexLabel={String(unit.order).padStart(2, "0")}
                        title={unit.title}
                        onSelect={() => setUnitId(unit.id)}
                      />
                    ))}
                    {subjectUnits.length === 0 ? (
                      <p className="pt-2.5 text-hint text-muted">
                        No syllabus units added for this subject yet.
                      </p>
                    ) : null}
                  </div>
                </QuestionRow>

                {/* 5. Due */}
                <QuestionRow label="Due" labelId={dueLabelId} hint="IST">
                  <div className="grid gap-3">
                    <div role="group" aria-label="Quick due date" className="flex flex-wrap items-center gap-2">
                      {quickDueChips.map((chip) => {
                        const pressed = dueDate === chip.date;
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            aria-pressed={pressed}
                            onClick={() => applyQuickDue(chip.offset)}
                            className={cx(
                              "inline-flex min-h-11 items-center rounded-pill border px-3.5 text-small font-bold transition-colors duration-fast active:scale-96 lg:min-h-0 lg:h-9",
                              pressed
                                ? "border-ink bg-ink text-app"
                                : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
                            )}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="grid gap-1">
                        <label
                          htmlFor={dueDateId}
                          className="font-mono text-mono-xs tracking-label text-muted uppercase"
                        >
                          Date
                        </label>
                        <Input
                          ref={dueDateRef}
                          id={dueDateId}
                          type="date"
                          value={dueDate}
                          aria-invalid={Boolean(displayedDueError) || undefined}
                          aria-describedby={displayedDueError ? `${dueDateId}-error` : undefined}
                          onChange={(event) => {
                            setDueDate(event.target.value);
                            if (errors.due) setErrors((prev) => ({ ...prev, due: undefined }));
                          }}
                        />
                      </div>

                      <div className="grid gap-1">
                        <label
                          htmlFor={dueTimeId}
                          className="font-mono text-mono-xs tracking-label text-muted uppercase"
                        >
                          Time (IST)
                        </label>
                        <Input
                          ref={dueTimeRef}
                          id={dueTimeId}
                          type="time"
                          value={dueTime}
                          aria-invalid={Boolean(displayedDueError) || undefined}
                          aria-describedby={displayedDueError ? `${dueDateId}-error` : undefined}
                          onChange={(event) => {
                            setDueTime(event.target.value);
                            if (errors.due) setErrors((prev) => ({ ...prev, due: undefined }));
                          }}
                        />
                      </div>
                    </div>

                    {duePreview ? (
                      <p className="text-small font-semibold text-muted">{duePreview.text}</p>
                    ) : null}

                    {displayedDueError ? (
                      <InlineError id={`${dueDateId}-error`} message={displayedDueError} />
                    ) : null}
                  </div>
                </QuestionRow>

                {/* 6. Marks */}
                <QuestionRow label="Marks" labelId={marksLabelId}>
                  <div className="grid gap-3">
                    <ChoiceChips
                      mode="single"
                      label="Max marks"
                      labelledBy={marksLabelId}
                      options={MARKS_OPTIONS}
                      value={marksChoice}
                      onChange={(next) => {
                        setMarksChoice(next);
                        if (errors.marks) setErrors((prev) => ({ ...prev, marks: undefined }));
                        if (next === "other") {
                          window.requestAnimationFrame(() => otherMarksRef.current?.focus());
                        }
                      }}
                    />

                    {marksChoice === "other" ? (
                      <div className="grid max-w-48 gap-1">
                        <label
                          htmlFor={otherMarksId}
                          className="font-mono text-mono-xs tracking-label text-muted uppercase"
                        >
                          Out of (1–100)
                        </label>
                        <Input
                          ref={otherMarksRef}
                          id={otherMarksId}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={100}
                          step={1}
                          value={otherMarks}
                          placeholder="e.g. 25"
                          aria-invalid={Boolean(errors.marks) || undefined}
                          aria-describedby={errors.marks ? `${otherMarksId}-error` : undefined}
                          onChange={(event) => {
                            setOtherMarks(event.target.value);
                            if (errors.marks) setErrors((prev) => ({ ...prev, marks: undefined }));
                          }}
                        />
                      </div>
                    ) : null}

                    {errors.marks ? (
                      <InlineError id={`${otherMarksId}-error`} message={errors.marks} />
                    ) : null}
                  </div>
                </QuestionRow>
              </div>
            </div>

            {/* Submit row below xl (at xl+ the lime submit sits in PageHead) */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 xl:hidden">
              <Button
                variant="lime"
                type="submit"
                disabled={busy || deleting}
                aria-busy={busy}
                className="w-full sm:w-auto"
              >
                {busy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
                <span>{submitLabel}</span>
              </Button>
              <span className="font-mono text-mono-xs text-muted">
                {mode === "new" ? "Ctrl+Enter to post" : "Ctrl+Enter to save"}
              </span>
            </div>

            {mode === "new" ? (
              <div className="hidden border-t border-line pt-5 xl:flex xl:items-center xl:justify-end">
                <span className="font-mono text-mono-xs text-muted">Ctrl+Enter to post</span>
              </div>
            ) : null}

            {/* Edit-mode Delete assignment: once at every width in its own hairline section */}
            {mode === "edit" && initialEdit ? (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={busy || deleting || hasMarksRecorded}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                    className="inline-flex h-11 items-center justify-center rounded-pill border border-line bg-transparent px-4 text-small font-bold text-missing transition duration-fast hover:border-missing hover:bg-surface active:scale-95 disabled:pointer-events-none disabled:opacity-45 lg:h-10"
                  >
                    Delete assignment
                  </button>
                  {hasMarksRecorded ? (
                    <p className="text-hint text-muted">
                      {`${studentsText(initialEdit.markedCount)} already marked. Clear their marks before deleting.`}
                    </p>
                  ) : null}
                </div>

                <span className="hidden font-mono text-mono-xs text-muted xl:inline">
                  Ctrl+Enter to save
                </span>
              </div>
            ) : null}
          </form>
        </div>
      </FacultyPage>

      <SidePanel
        id={previewPanelId}
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        label="Students will see"
        title="Students will see"
        contentKey="assignment-preview"
        returnFocusId={previewButtonId}
        footer={
          <Button
            variant="lime"
            size="wide"
            type="submit"
            form={formId}
            disabled={busy || deleting}
            aria-busy={busy}
          >
            {busy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
            <span>{submitLabel}</span>
          </Button>
        }
      >
        {previewNode}
      </SidePanel>

      {/* Leave with unsaved changes confirmation */}
      <ConfirmDialog
        open={leaveTarget !== null || signOutPending}
        title={signOutPending ? "Sign out without saving?" : "Discard unsaved changes?"}
        body="Your changes haven't been saved yet. If you leave now, they'll be lost."
        confirmLabel={signOutPending ? "Discard and sign out" : "Discard changes"}
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          const isSignOut = signOutPending;
          const nextHref = leaveTarget ?? LIST_HREF;
          bypassUnloadRef.current = true;
          setBypassed(true);
          setLeaveTarget(null);
          setSignOutPending(false);
          if (isSignOut) {
            void signOutFaculty();
            return;
          }
          router.push(nextHref);
        }}
        onCancel={() => {
          setLeaveTarget(null);
          setSignOutPending(false);
        }}
      />

      {/* Delete assignment confirmation (Edit mode) */}
      {mode === "edit" && initialEdit ? (
        <ConfirmDialog
          open={deleteOpen}
          title="Delete assignment"
          body="Delete this assignment? Students will no longer see it."
          confirmLabel="Delete assignment"
          cancelLabel="Cancel"
          tone="danger"
          busy={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            if (!deleting) {
              setDeleteOpen(false);
              setDeleteError(null);
            }
          }}
        />
      ) : null}
    </>
  );
}

function QuestionRow({
  label,
  htmlFor,
  labelId,
  hint,
  className,
  labelClassName,
  children,
}: {
  label: string;
  htmlFor?: string;
  labelId?: string;
  hint?: string;
  className?: string;
  labelClassName?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6",
        className,
      )}
    >
      <div className={cx("grid gap-0.5 md:w-45 md:flex-none md:pt-1 xl:w-36", labelClassName)}>
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-field-label font-bold text-ink">
            {label}
          </label>
        ) : (
          <span id={labelId} className="text-field-label font-bold text-ink">
            {label}
          </span>
        )}
        {hint ? <span className="font-mono text-mono-xs text-muted uppercase">{hint}</span> : null}
      </div>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function UnitRadioRow({
  name,
  checked,
  indexLabel,
  title,
  onSelect,
}: {
  name: string;
  checked: boolean;
  indexLabel: string;
  title: string;
  onSelect: () => void;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2.75 transition-colors duration-fast focus-within:bg-surface hover:bg-surface",
        checked && "bg-surface",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cx(
          "grid size-4.5 flex-none place-items-center rounded-full stroke-field transition-colors duration-fast peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
          checked ? "border-ink bg-ink" : "border-muted bg-transparent",
        )}
      >
        {checked ? <span className="size-1.5 rounded-full bg-app" /> : null}
      </span>
      <span className="w-7 flex-none font-mono text-mono text-muted tabular-nums uppercase">
        {indexLabel}
      </span>
      <span
        className={cx(
          "min-w-0 flex-1 text-small break-words",
          checked ? "font-bold text-ink" : "font-medium text-ink",
        )}
      >
        {title}
      </span>
    </label>
  );
}

function InlineError({ id, message }: { id?: string; message: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
    >
      {message}
    </p>
  );
}
