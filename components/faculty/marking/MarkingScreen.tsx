"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cx } from "@/components/assignments/classes";
import { CheckIcon, CloseIcon } from "@/components/assignments/icons";
import { dueText } from "@/components/faculty/format";
import type { MarkingData, MarkingStudent, MarkStatus } from "@/components/faculty/types";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { DataHead } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { FilterChips, type FilterChipOption } from "@/components/faculty/ui/FilterChips";
import { KeyHint } from "@/components/faculty/ui/KeyHint";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { SaveBar } from "@/components/faculty/ui/SaveBar";
import { useLeaveGuard } from "@/components/faculty/ui/useLeaveGuard";
import { Button } from "@/components/ui/button";
import { SearchIcon } from "@/components/ui/icons";
import { signOutFaculty } from "@/lib/actions/auth";
import { saveMarks } from "@/lib/actions/facultyAssignments";
import {
  MarkingRow,
  markingRowId,
  type RowHandle,
  type RowShortcutKey,
} from "./MarkingRow";
import { MarkingCompactSummary } from "./MarkingSide";
import { StudentPanel } from "./StudentPanel";
import {
  buildDirtyPayload,
  chunkSavePayload,
  computeDivisionCounts,
  computeMarkingStats,
  countUnsavedChanges,
  createInitialMarkingState,
  findFirstMarksErrorStudentId,
  getEffectiveRow,
  getVisibleStudents,
  markingReducer,
  SAVE_BATCH_SIZE,
  type MarkingState,
  type StatusFilter,
} from "./state";

export type MarkingScreenProps = {
  initialData: MarkingData;
};

type FocusIntent =
  | { kind: "find"; select: boolean; seq: number }
  | { kind: "row"; studentId: string; seq: number }
  | { kind: "marks-select"; studentId: string; seq: number }
  | { kind: "marks-end"; studentId: string; seq: number };

type PendingLeave = { kind: "href"; href: string } | { kind: "signout" } | null;

const SAVED_NOTICE_MS = 4000;
const STUDENT_PANEL_ID = "student-panel";

function isTextField(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return true;
  }
  return target instanceof HTMLElement && target.isContentEditable;
}

const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  all: "All",
  left: "Left",
  submitted: "Submitted",
  late: "Late",
  not_submitted: "Not submitted",
};

/**
 * Keyboard-first assignment marking screen (`/faculty/assignments/[assignmentId]`):
 * sticky Find box with suffix-first roll ranking, live filter chips, memoised hairline rows,
 * compact top summary strip, right-hand `StudentPanel`, batched saving, and unsaved-change protection.
 */
export function MarkingScreen({ initialData }: MarkingScreenProps) {
  const router = useRouter();
  const { assignment } = initialData;
  const maxMarks = assignment.maxMarks;
  const hasMultipleDivisions = assignment.divisions.length > 1;

  const [state, dispatch] = useReducer(markingReducer, initialData, createInitialMarkingState);
  const [panelOpen, setPanelOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<PendingLeave>(null);
  const [bypassed, setBypassed] = useState(false);
  const [focusIntent, setFocusIntent] = useState<FocusIntent | null>(null);

  const findInputRef = useRef<HTMLInputElement>(null);
  const rowHandlesRef = useRef<Map<string, RowHandle>>(new Map());
  const focusSeqRef = useRef(0);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveFrameRef = useRef<number | null>(null);
  const bypassBeforeUnloadRef = useRef(false);

  const visibleStudents = useMemo(() => getVisibleStudents(state), [state]);
  const activeVisibleStudent = useMemo(
    () => visibleStudents.find((s) => s.studentId === state.activeStudentId) ?? null,
    [visibleStudents, state.activeStudentId],
  );
  if (panelOpen && activeVisibleStudent === null) {
    setPanelOpen(false);
  }
  const [shownStudent, setShownStudent] = useState<MarkingStudent | null>(activeVisibleStudent);
  if (activeVisibleStudent !== null && activeVisibleStudent !== shownStudent) {
    setShownStudent(activeVisibleStudent);
  }

  const divisionCounts = useMemo(
    () => computeDivisionCounts(state.serverRows),
    [state.serverRows],
  );
  const scopedStats = useMemo(
    () => computeMarkingStats(state, state.divisionFilter),
    [state],
  );
  const unsavedCount = countUnsavedChanges(state);
  const hasUnsaved = unsavedCount > 0;

  const latestRef = useRef<{
    state: MarkingState;
    visibleStudents: typeof visibleStudents;
    saving: boolean;
    pendingLeave: PendingLeave;
    panelOpen: boolean;
  }>({
    state,
    visibleStudents,
    saving,
    pendingLeave,
    panelOpen,
  });

  useEffect(() => {
    latestRef.current = { state, visibleStudents, saving, pendingLeave, panelOpen };
  }, [state, visibleStudents, saving, pendingLeave, panelOpen]);

  const clearFeedback = useCallback(() => {
    setSaveError(null);
    setSavedNotice(false);
    if (savedTimerRef.current !== null) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        clearTimeout(savedTimerRef.current);
      }
      if (leaveFrameRef.current !== null) {
        window.cancelAnimationFrame(leaveFrameRef.current);
      }
    };
  }, []);

  const requestFocus = useCallback(
    (
      intent:
        | { kind: "find"; select: boolean }
        | { kind: "row"; studentId: string }
        | { kind: "marks-select"; studentId: string }
        | { kind: "marks-end"; studentId: string },
    ) => {
      focusSeqRef.current += 1;
      setFocusIntent({ ...intent, seq: focusSeqRef.current });
    },
    [],
  );

  // Focus the Find box on desktop mount so the teacher can start typing roll digits immediately.
  useEffect(() => {
    if (state.serverRows.length === 0) return;
    if (window.matchMedia("(min-width: 1024px)").matches) {
      findInputRef.current?.focus({ preventScroll: true });
    }
  }, [state.serverRows.length]);

  // Execute deferred focus moves after React commits DOM changes (e.g. newly enabled Marks input).
  useEffect(() => {
    if (!focusIntent) return;
    if (focusIntent.kind === "find") {
      const input = findInputRef.current;
      if (!input) return;
      input.focus({ preventScroll: true });
      if (focusIntent.select) {
        input.select();
      }
      return;
    }

    const handle = rowHandlesRef.current.get(focusIntent.studentId);
    if (!handle) return;

    if (focusIntent.kind === "row") {
      if (handle.row) {
        handle.row.scrollIntoView({ block: "nearest" });
        handle.row.focus({ preventScroll: true });
      }
      return;
    }

    const marksInput = handle.marks;
    if (!marksInput || marksInput.disabled) {
      handle.row?.scrollIntoView({ block: "nearest" });
      handle.row?.focus({ preventScroll: true });
      return;
    }

    handle.row?.scrollIntoView({ block: "nearest" });
    marksInput.focus({ preventScroll: true });
    if (focusIntent.kind === "marks-select") {
      marksInput.select();
    } else {
      const end = marksInput.value.length;
      marksInput.setSelectionRange(end, end);
    }
  }, [focusIntent]);

  // Warn on tab close / reload when there are unsaved changes.
  useEffect(() => {
    if (!hasUnsaved) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (bypassBeforeUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsaved]);

  const handleSave = useCallback(async () => {
    const current = latestRef.current;
    if (current.saving) return;

    const firstErrorId = findFirstMarksErrorStudentId(current.state);
    if (firstErrorId !== null) {
      setSaveError(
        maxMarks !== null
          ? `Fix marks above ${maxMarks} before saving.`
          : "Fix invalid marks before saving.",
      );
      const isVisible = current.visibleStudents.some((s) => s.studentId === firstErrorId);
      if (!isVisible) {
        dispatch({ type: "RESET_FILTERS" });
      }
      dispatch({ type: "SET_ACTIVE", studentId: firstErrorId, reachedFromFind: false });
      requestFocus({ kind: "marks-select", studentId: firstErrorId });
      return;
    }

    const dirtyRows = buildDirtyPayload(current.state);
    if (dirtyRows.length === 0) {
      if (countUnsavedChanges(current.state) > 0) {
        dispatch({ type: "DISCARD_ALL" });
      }
      return;
    }

    clearFeedback();
    setSaving(true);

    const chunks = chunkSavePayload(dirtyRows, SAVE_BATCH_SIZE);
    try {
      for (const batch of chunks) {
        const result = await saveMarks({
          assignmentId: assignment.id,
          marks: batch,
        });

        if (!result.ok) {
          setSaveError(
            result.error.message || "Couldn't save marks. Your changes are still here.",
          );
          setSaving(false);
          return;
        }

        dispatch({ type: "COMMIT_SAVED_BATCH", savedRows: batch });
      }

      setSaving(false);
      setSavedNotice(true);
      savedTimerRef.current = setTimeout(() => {
        setSavedNotice(false);
        savedTimerRef.current = null;
      }, SAVED_NOTICE_MS);
    } catch {
      setSaveError("Couldn't save marks. Check your connection and try again.");
      setSaving(false);
    }
  }, [assignment.id, clearFeedback, maxMarks, requestFocus]);

  const handleSaveRef = useRef(handleSave);
  useEffect(() => {
    handleSaveRef.current = handleSave;
  }, [handleSave]);

  // Global shortcuts: Ctrl/Cmd+S anywhere, "/" to focus Find box when not in a text field.
  useEffect(() => {
    function handleWindowKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSaveRef.current();
        return;
      }

      if (latestRef.current.pendingLeave !== null) return;
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === "/" && !isTextField(event.target)) {
        if (latestRef.current.state.serverRows.length === 0) return;
        event.preventDefault();
        requestFocus({ kind: "find", select: true });
      }
    }

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [requestFocus]);

  const registerHandles = useCallback((studentId: string, handle: RowHandle | null) => {
    if (handle === null) {
      rowHandlesRef.current.delete(studentId);
    } else {
      rowHandlesRef.current.set(studentId, handle);
    }
  }, []);

  const handleActivate = useCallback((studentId: string) => {
    const current = latestRef.current.state;
    const fromFind = current.query.trim() !== "" ? current.reachedFromFind : false;
    dispatch({ type: "SET_ACTIVE", studentId, reachedFromFind: fromFind });
  }, []);

  const handleTogglePanel = useCallback((studentId: string, shouldClose: boolean) => {
    if (shouldClose) {
      setPanelOpen(false);
      return;
    }
    if (latestRef.current.state.activeStudentId !== studentId) {
      dispatch({ type: "SET_ACTIVE", studentId, reachedFromFind: false });
    }
    setPanelOpen(true);
  }, []);

  const handleClosePanel = useCallback(() => {
    setPanelOpen(false);
  }, []);

  const handlePanelPrevious = useCallback(() => {
    dispatch({ type: "MOVE_ACTIVE", delta: -1 });
  }, []);

  const handlePanelNext = useCallback(() => {
    dispatch({ type: "MOVE_ACTIVE", delta: 1 });
  }, []);

  const handleStatusChange = useCallback(
    (studentId: string, status: MarkStatus | null) => {
      clearFeedback();
      const shouldPin =
        maxMarks !== null && (status === "submitted" || status === "late");
      dispatch({ type: "SET_STATUS", studentId, status, pin: shouldPin });
    },
    [clearFeedback, maxMarks],
  );

  const handleMarksChange = useCallback(
    (studentId: string, raw: string) => {
      clearFeedback();
      dispatch({ type: "SET_MARKS", studentId, raw });
    },
    [clearFeedback],
  );

  const handleRemarkChange = useCallback(
    (studentId: string, remark: string) => {
      clearFeedback();
      dispatch({ type: "SET_REMARK", studentId, remark });
    },
    [clearFeedback],
  );

  const handleRemarkBlur = useCallback((studentId: string) => {
    dispatch({ type: "TRIM_REMARK", studentId });
  }, []);

  const finishFromState = useCallback(
    (baseState: MarkingState) => {
      const wasFromFind = baseState.reachedFromFind;
      const nextState = markingReducer(baseState, { type: "FINISH_PAPER" });
      dispatch({ type: "FINISH_PAPER" });

      if (wasFromFind) {
        requestFocus({ kind: "find", select: false });
      } else if (nextState.activeStudentId) {
        requestFocus({ kind: "row", studentId: nextState.activeStudentId });
      }
    },
    [requestFocus],
  );

  const handleRowShortcut = useCallback(
    (studentId: string, key: RowShortcutKey, digit?: string) => {
      const currentState = latestRef.current.state;

      if (key === "escape") {
        if (latestRef.current.panelOpen) {
          setPanelOpen(false);
          requestFocus({ kind: "row", studentId });
          return;
        }
        requestFocus({ kind: "find", select: true });
        return;
      }

      if (key === "up" || key === "down") {
        const delta = key === "up" ? -1 : 1;
        const nextState = markingReducer(currentState, { type: "MOVE_ACTIVE", delta });
        dispatch({ type: "MOVE_ACTIVE", delta });
        if (nextState.activeStudentId) {
          requestFocus({ kind: "row", studentId: nextState.activeStudentId });
        }
        return;
      }

      if (key === "s" || key === "l") {
        clearFeedback();
        const status: MarkStatus = key === "s" ? "submitted" : "late";
        if (maxMarks !== null) {
          dispatch({ type: "SET_STATUS", studentId, status, pin: true });
          requestFocus({ kind: "marks-select", studentId });
        } else {
          const afterStatus = markingReducer(currentState, {
            type: "SET_STATUS",
            studentId,
            status,
            pin: false,
          });
          dispatch({ type: "SET_STATUS", studentId, status, pin: false });
          finishFromState(afterStatus);
        }
        return;
      }

      if (key === "n") {
        clearFeedback();
        const afterStatus = markingReducer(currentState, {
          type: "SET_STATUS",
          studentId,
          status: "not_submitted",
          pin: false,
        });
        dispatch({ type: "SET_STATUS", studentId, status: "not_submitted", pin: false });
        finishFromState(afterStatus);
        return;
      }

      if (key === "digit" && digit) {
        if (maxMarks === null) return;
        clearFeedback();
        dispatch({ type: "APPLY_DIGIT_SHORTCUT", studentId, digit });
        requestFocus({ kind: "marks-end", studentId });
        return;
      }

      if (key === "enter") {
        const serverRow = currentState.serverRows.find((s) => s.studentId === studentId);
        if (!serverRow) return;
        const effective = getEffectiveRow(
          serverRow,
          currentState.drafts[studentId],
          maxMarks,
        );
        if (effective.marksError !== null) {
          requestFocus({ kind: "marks-select", studentId });
          return;
        }
        if (effective.status === null) return;
        finishFromState(currentState);
      }
    },
    [clearFeedback, finishFromState, maxMarks, requestFocus],
  );

  const handleMarksKeyDown = useCallback(
    (studentId: string, event: KeyboardEvent<HTMLInputElement>) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      if (event.key === "Escape") {
        event.preventDefault();
        if (latestRef.current.panelOpen) {
          setPanelOpen(false);
          requestFocus({ kind: "row", studentId });
          return;
        }
        requestFocus({ kind: "find", select: true });
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        const currentState = latestRef.current.state;
        const serverRow = currentState.serverRows.find((s) => s.studentId === studentId);
        if (!serverRow) return;
        const effective = getEffectiveRow(
          serverRow,
          currentState.drafts[studentId],
          maxMarks,
        );
        if (effective.marksError !== null) {
          requestFocus({ kind: "marks-select", studentId });
          return;
        }
        finishFromState(currentState);
      }
    },
    [finishFromState, maxMarks, requestFocus],
  );

  const handleRemarkKeyDown = useCallback(
    (studentId: string, event: KeyboardEvent<HTMLInputElement>) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      if (event.key === "Escape") {
        event.preventDefault();
        if (latestRef.current.panelOpen) {
          setPanelOpen(false);
          requestFocus({ kind: "row", studentId });
          return;
        }
        requestFocus({ kind: "find", select: true });
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        const currentState = latestRef.current.state;
        const serverRow = currentState.serverRows.find((s) => s.studentId === studentId);
        if (!serverRow) return;
        const effective = getEffectiveRow(
          serverRow,
          currentState.drafts[studentId],
          maxMarks,
        );
        if (effective.marksError !== null) {
          requestFocus({ kind: "marks-select", studentId });
          return;
        }
        const trimmed = markingReducer(currentState, { type: "TRIM_REMARK", studentId });
        dispatch({ type: "TRIM_REMARK", studentId });
        if (effective.status !== null) {
          finishFromState(trimmed);
        }
      }
    },
    [finishFromState, maxMarks, requestFocus],
  );

  function handleFindKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;

    if (event.key === "Escape") {
      if (panelOpen) {
        event.preventDefault();
        setPanelOpen(false);
        return;
      }
      if (state.query !== "") {
        event.preventDefault();
        dispatch({ type: "SET_QUERY", query: "" });
      }
      return;
    }

    if (event.key === "Enter" || event.key === "ArrowDown") {
      const target = visibleStudents[0];
      if (!target) return;
      event.preventDefault();
      dispatch({
        type: "SET_ACTIVE",
        studentId: target.studentId,
        reachedFromFind: event.key === "Enter" || state.query.trim() !== "",
      });
      requestFocus({ kind: "row", studentId: target.studentId });
    }
  }

  function handleFillRemaining() {
    clearFeedback();
    dispatch({ type: "FILL_REMAINING_SUBMITTED" });
  }

  function handleDiscard() {
    clearFeedback();
    dispatch({ type: "DISCARD_ALL" });
  }

  const handleLeaveAttempt = useCallback((href: string) => {
    if (leaveFrameRef.current !== null) {
      window.cancelAnimationFrame(leaveFrameRef.current);
    }
    // Defer opening one frame so FacultyShell clears `inert` as the menu closes.
    leaveFrameRef.current = window.requestAnimationFrame(() => {
      leaveFrameRef.current = null;
      setPendingLeave({ kind: "href", href });
    });
  }, []);

  const handleSignOutAttempt = useCallback(() => {
    if (leaveFrameRef.current !== null) {
      window.cancelAnimationFrame(leaveFrameRef.current);
    }
    leaveFrameRef.current = window.requestAnimationFrame(() => {
      leaveFrameRef.current = null;
      setPendingLeave({ kind: "signout" });
    });
  }, []);

  useLeaveGuard(hasUnsaved && !bypassed, handleLeaveAttempt, handleSignOutAttempt);

  function handleConfirmLeave() {
    const target = pendingLeave;
    setPendingLeave(null);
    if (!target) return;
    bypassBeforeUnloadRef.current = true;
    setBypassed(true);
    if (target.kind === "signout") {
      void signOutFaculty();
      return;
    }
    router.push(target.href);
  }

  const dueFormatted = dueText(assignment.dueAt, initialData.now);
  const divisionLabel = assignment.divisions.map((div) => div.name).join(" + ");
  const headLabel = `${assignment.subjectShort} · ${divisionLabel} · ${dueFormatted}`;

  const isFutureDue =
    new Date(assignment.dueAt).getTime() > new Date(initialData.now).getTime();
  const notDueUntil = isFutureDue
    ? `Not due until ${dueFormatted.replace(/^Due\s+/i, "")}.`
    : null;

  const statusFilterOptions: readonly FilterChipOption<StatusFilter>[] = useMemo(
    () => [
      { id: "all", label: "All", count: scopedStats.total },
      { id: "left", label: "Left", count: scopedStats.left },
      { id: "submitted", label: "Submitted", count: scopedStats.submitted },
      { id: "late", label: "Late", count: scopedStats.late },
      { id: "not_submitted", label: "Not submitted", count: scopedStats.notSubmitted },
    ],
    [scopedStats],
  );

  const divisionFilterOptions: readonly FilterChipOption<string>[] = useMemo(
    () => [
      { id: "all", label: "All divisions", count: state.serverRows.length },
      ...assignment.divisions.map((div) => ({
        id: div.id,
        label: div.name,
        count: divisionCounts[div.id] ?? 0,
      })),
    ],
    [assignment.divisions, divisionCounts, state.serverRows.length],
  );

  const activeDivisionName =
    state.divisionFilter === "all"
      ? null
      : (assignment.divisions.find((div) => div.id === state.divisionFilter)?.name ?? null);

  const trimmedQuery = state.query.trim();
  const hasFiltersActive = state.statusFilter !== "all" || state.divisionFilter !== "all";
  const saveBarMessage = saving
    ? "Saving marks…"
    : unsavedCount === 1
      ? "1 change not saved"
      : `${unsavedCount} changes not saved`;

  const shownIndex = shownStudent
    ? visibleStudents.findIndex((s) => s.studentId === shownStudent.studentId)
    : -1;
  const hasPrevious = shownIndex > 0;
  const hasNext = shownIndex >= 0 && shownIndex < visibleStudents.length - 1;

  return (
    <>
      <FacultyPage saveBar>
        <div className="grid gap-1.5">
          <PageHead
            back={{ href: "/faculty/assignments", label: "Back to assignments" }}
            label={headLabel}
            title={assignment.title}
            className="*:last:line-clamp-2 *:last:text-h2 *:last:leading-tight"
            actions={
              assignment.canEdit ? (
                <Link
                  href={`/faculty/assignments/${assignment.id}/edit`}
                  className="inline-flex h-11 items-center justify-center rounded-pill stroke-field border-line bg-transparent px-4.5 text-small font-bold text-ink transition duration-fast ease-out hover:border-ink active:scale-95 lg:h-10"
                >
                  Edit
                </Link>
              ) : undefined
            }
          />
          {notDueUntil ? <p className="text-small text-muted">{notDueUntil}</p> : null}
        </div>

        <div className="grid min-w-0 gap-4">
          <MarkingCompactSummary
            stats={scopedStats}
            maxMarks={maxMarks}
            activeDivisionName={activeDivisionName}
            onFillRemaining={handleFillRemaining}
          />

        <section
          aria-label="Student marks"
          className="@container grid min-w-0 content-start gap-4"
        >
          {state.serverRows.length === 0 ? (
            <EmptyState
              title="No students in this assignment"
              body="Active students who take this subject in the selected divisions will appear here."
            />
          ) : (
            <>
              <div className="sticky top-0 z-20 bg-app pt-1 pb-2">
                <div className="flex h-14 w-full items-center gap-3 rounded-pill stroke-field border-line bg-surface px-4.5 text-body text-muted transition-colors duration-fast focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-accent">
                  <SearchIcon className="size-5 flex-none text-muted" />
                  <input
                    ref={findInputRef}
                    type="text"
                    value={state.query}
                    onChange={(event) =>
                      dispatch({ type: "SET_QUERY", query: event.target.value })
                    }
                    onKeyDown={handleFindKeyDown}
                    placeholder="Roll number or name"
                    aria-label="Find student by roll number or name"
                    autoComplete="off"
                    spellCheck={false}
                    className="h-full min-w-0 flex-1 bg-transparent text-body font-medium text-ink outline-none placeholder:text-muted"
                  />
                  {state.query.length > 0 ? (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        dispatch({ type: "SET_QUERY", query: "" });
                        requestFocus({ kind: "find", select: false });
                      }}
                      className="grid size-11 flex-none place-items-center rounded-full text-muted transition-colors duration-fast hover:bg-app hover:text-ink lg:size-8"
                    >
                      <CloseIcon className="size-4" />
                    </button>
                  ) : null}
                  <KeyHint className="hidden lg:inline-flex">/</KeyHint>
                </div>
              </div>

              <div className="grid gap-2.5">
                <FilterChips
                  label="Filter by mark status"
                  options={statusFilterOptions}
                  value={state.statusFilter}
                  onChange={(filter) => dispatch({ type: "SET_STATUS_FILTER", filter })}
                />
                {hasMultipleDivisions ? (
                  <FilterChips
                    label="Filter by division"
                    options={divisionFilterOptions}
                    value={state.divisionFilter}
                    onChange={(divisionId) =>
                      dispatch({ type: "SET_DIVISION_FILTER", divisionId })
                    }
                  />
                ) : null}
              </div>

              {visibleStudents.length === 0 ? (
                trimmedQuery ? (
                  <EmptyState
                    title={`No student matches “${trimmedQuery}”.`}
                    body={
                      hasFiltersActive
                        ? "Try a different roll number or name, or clear the active filters."
                        : "Check the last digits of the roll number or try the student's name."
                    }
                    action={
                      <Button
                        variant="ghost"
                        onClick={() => {
                          dispatch({ type: "RESET_FILTERS" });
                          requestFocus({ kind: "find", select: false });
                        }}
                      >
                        Show all students
                      </Button>
                    }
                  />
                ) : state.statusFilter === "left" ? (
                  <EmptyState
                    title="All marked"
                    body="Every student in this view has a status."
                    action={
                      <Button
                        variant="ghost"
                        onClick={() =>
                          dispatch({ type: "SET_STATUS_FILTER", filter: "all" })
                        }
                      >
                        Show all
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    title={`No ${STATUS_FILTER_LABELS[state.statusFilter].toLowerCase()} students`}
                    body="Switch back to All to see the rest of the class."
                    action={
                      <Button
                        variant="ghost"
                        onClick={() =>
                          dispatch({ type: "SET_STATUS_FILTER", filter: "all" })
                        }
                      >
                        Show all
                      </Button>
                    }
                  />
                )
              ) : (
                <div role="table" aria-label="Students" className="min-w-0">
                  <div role="rowgroup" className="hidden @3xl:block">
                    <div role="row">
                      <DataHead columns="@3xl:flex">
                        <span
                          role="columnheader"
                          className="flex-none @3xl:w-52 @4xl:w-64 @6xl:w-72"
                        >
                          Student
                        </span>
                        <span role="columnheader" className="w-status-picker flex-none">
                          Status
                        </span>
                        {maxMarks !== null ? (
                          <span role="columnheader" className="w-28 flex-none">
                            Marks
                          </span>
                        ) : null}
                        <span role="columnheader" className="min-w-0 flex-1">
                          Remark
                        </span>
                      </DataHead>
                    </div>
                  </div>

                  <div role="rowgroup" className="border-t border-line @3xl:border-t-0">
                    {visibleStudents.map((student) => (
                      <MarkingRow
                        key={student.studentId}
                        student={student}
                        draft={state.drafts[student.studentId]}
                        maxMarks={maxMarks}
                        showDivision={hasMultipleDivisions}
                        isActive={state.activeStudentId === student.studentId}
                        panelId={STUDENT_PANEL_ID}
                        isPanelOpen={panelOpen && state.activeStudentId === student.studentId}
                        onActivate={handleActivate}
                        onTogglePanel={handleTogglePanel}
                        onStatusChange={handleStatusChange}
                        onMarksChange={handleMarksChange}
                        onRemarkChange={handleRemarkChange}
                        onRemarkBlur={handleRemarkBlur}
                        onRowShortcut={handleRowShortcut}
                        onMarksKeyDown={handleMarksKeyDown}
                        onRemarkKeyDown={handleRemarkKeyDown}
                        registerHandles={registerHandles}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

        <SaveBar
          visible={hasUnsaved || saveError !== null}
          message={saveBarMessage}
          busy={saving}
          error={saveError}
          primaryLabel={saveError ? "Try again" : "Save marks"}
          discardLabel="Discard"
          besidePanel={panelOpen}
          onSave={() => {
            void handleSave();
          }}
          onDiscard={handleDiscard}
        />

        {savedNotice && !hasUnsaved && saveError === null ? (
          <div
            role="status"
            aria-live="polite"
            className={cx(
              "fixed right-3 bottom-savebar left-3 z-30 mx-auto max-w-savebar animate-fade-up",
              panelOpen && "xl:right-side-panel xl:left-3",
            )}
          >
            <div className="flex min-h-savebar items-center gap-3 rounded-lg border border-night-line bg-night px-4.5 py-2.5 text-on-night shadow-float">
              <span
                aria-hidden="true"
                className="grid size-6 flex-none place-items-center rounded-full bg-lime text-on-lime"
              >
                <CheckIcon className="size-3.5" />
              </span>
              <p className="text-small font-bold text-on-night">
                Saved. Students are notified.
              </p>
            </div>
          </div>
        ) : null}

      </FacultyPage>

      <StudentPanel
        id={STUDENT_PANEL_ID}
        open={panelOpen && activeVisibleStudent !== null}
        student={shownStudent}
        draft={shownStudent ? state.drafts[shownStudent.studentId] : undefined}
        maxMarks={maxMarks}
        showDivision={hasMultipleDivisions}
        description={assignment.description}
        stats={scopedStats}
        hasPrevious={hasPrevious}
        hasNext={hasNext}
        returnFocusId={shownStudent ? markingRowId(shownStudent.studentId) : undefined}
        onClose={handleClosePanel}
        onPrevious={handlePanelPrevious}
        onNext={handlePanelNext}
        onFillRemaining={handleFillRemaining}
        onStatusChange={handleStatusChange}
        onMarksChange={handleMarksChange}
        onRemarkChange={handleRemarkChange}
        onRemarkBlur={handleRemarkBlur}
      />

      <ConfirmDialog
        open={pendingLeave !== null}
        title={pendingLeave?.kind === "signout" ? "Sign out without saving?" : "Leave without saving?"}
        body={
          unsavedCount === 1
            ? "You have 1 unsaved change. Leaving this page will discard it."
            : `You have ${unsavedCount} unsaved changes. Leaving this page will discard them.`
        }
        confirmLabel={pendingLeave?.kind === "signout" ? "Discard and sign out" : "Discard and leave"}
        cancelLabel="Stay"
        tone="danger"
        onConfirm={handleConfirmLeave}
        onCancel={() => setPendingLeave(null)}
      />
    </>
  );
}
