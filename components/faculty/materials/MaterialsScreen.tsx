"use client";

import { useRouter, useSearchParams } from "next/navigation";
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
import { groupTeachingBySubject } from "@/components/faculty/announcements/helpers";
import { usePdfAttachment } from "@/components/faculty/announcements/usePdfAttachment";
import { ClassTags } from "@/components/faculty/assignments/ClassTags";
import { step } from "@/components/faculty/format";
import type { FacultyClassRef } from "@/components/faculty/types";
import { ClassTag, SubjectDot } from "@/components/faculty/ui/ClassTag";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { DataHead, DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { FilterChips, type FilterChipOption } from "@/components/faculty/ui/FilterChips";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { useLeaveGuard } from "@/components/faculty/ui/useLeaveGuard";
import { subjectBg } from "@/components/subjects/format";
import { Button } from "@/components/ui/button";
import { ArrowIcon, PlusIcon, SearchIcon } from "@/components/ui/icons";
import {
  createMaterial,
  createMaterialUploadUrl,
  deleteMaterial,
  retryMaterial,
  updateMaterial,
} from "@/lib/actions/facultyMaterials";
import {
  POLL_INTERVAL_MS,
  POLL_MAX_MS,
  TITLE_MAX,
  TITLE_MIN,
  buildMaterialSubjectFilters,
  divisionsForMaterialEdit,
  equalIdSets,
  formatMaterialDate,
  formatPagesAndSize,
  matchesMaterialQuery,
  materialRowButtonId,
  titleFromFileName,
  unitsForSubject,
  type MaterialStatusFilter,
} from "./helpers";
import {
  MaterialPanelEdit,
  MaterialPanelView,
  type MaterialEditErrors,
} from "./MaterialPanelBody";
import { MaterialStatusMark } from "./MaterialStatusMark";
import {
  MaterialPanelFooterSubmit,
  MaterialUploadForm,
  type UploadFormErrors,
} from "./MaterialUploadForm";
import type { FacultyMaterialRow, FacultyMaterialsPageData } from "./types";

export type MaterialsScreenProps = {
  data: FacultyMaterialsPageData;
  teaching: FacultyClassRef[];
  openNew: boolean;
};

type PanelMode = "closed" | "upload" | "view" | "edit";

type PendingDiscard =
  | { kind: "close" }
  | { kind: "openRow"; id: string }
  | { kind: "openUpload" }
  | { kind: "cancelEdit" }
  | { kind: "leave"; href: string };

type LiveAnnouncement = {
  seq: number;
  text: string;
};

const LIST_PATH = "/faculty/materials";
const PANEL_ID = "material-panel";

const TABLE_COLUMNS = "grid-cols-1 lg:flex lg:items-center lg:gap-x-4";
const COL_CLASS = "min-w-0 lg:w-40 lg:flex-none 2xl:w-56";
const COL_TITLE = "min-w-0 lg:flex-1";
const COL_FILE = "min-w-0 lg:w-36 lg:flex-none";
const COL_DATE = "min-w-0 lg:w-24 lg:flex-none";
const COL_STATUS = "min-w-0 lg:flex lg:w-28 lg:flex-none lg:justify-end";

/**
 * Teacher Materials screen (`/faculty/materials`):
 * full-width filterable hairline list of shared PDFs with a right-hand `SidePanel`
 * for inspecting status/facts, editing, retrying, deleting, and uploading new PDFs.
 */
export function MaterialsScreen({ data, teaching, openNew }: MaterialsScreenProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startRefresh] = useTransition();

  const subjects = useMemo(() => groupTeachingBySubject(teaching), [teaching]);
  const initialSubject = subjects[0] ?? null;

  // Filters and search
  const [statusFilter, setStatusFilter] = useState<MaterialStatusFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // Panel selection & mode
  const [panelMode, setPanelMode] = useState<PanelMode>(() => {
    if (openNew) return "upload";
    return searchParams.get("open") ? "view" : "closed";
  });
  const [openId, setOpenId] = useState<string | null>(() =>
    openNew ? null : searchParams.get("open"),
  );

  const [prevOpenNew, setPrevOpenNew] = useState(openNew);
  if (openNew !== prevOpenNew) {
    setPrevOpenNew(openNew);
    if (openNew) {
      setOpenId(null);
      setPanelMode("upload");
    }
  }

  // Upload form state
  const [uploadSubjectId, setUploadSubjectId] = useState<string | null>(
    initialSubject?.subjectId ?? null,
  );
  const [uploadUnitId, setUploadUnitId] = useState<string | null>(null);
  const [uploadDivisionIds, setUploadDivisionIds] = useState<string[]>(() =>
    initialSubject ? initialSubject.divisions.map((division) => division.id) : [],
  );
  const [uploadTitle, setUploadTitle] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<UploadFormErrors>({});
  const [uploadingSubmit, setUploadingSubmit] = useState(false);

  const {
    state: attachment,
    selectFile: selectPdfFile,
    retry: retryPdfFile,
    remove: removePdfFile,
    markBadFile,
  } = usePdfAttachment(createMaterialUploadUrl);

  // Edit form state
  const [editTitle, setEditTitle] = useState("");
  const [editUnitId, setEditUnitId] = useState<string | null>(null);
  const [editDivisionIds, setEditDivisionIds] = useState<string[]>([]);
  const [editErrors, setEditErrors] = useState<MaterialEditErrors>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Retry & Delete & Discard state
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FacultyMaterialRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pendingDiscard, setPendingDiscard] = useState<PendingDiscard | null>(null);
  const [bypassGuard, setBypassGuard] = useState(false);
  const [liveStatus, setLiveStatus] = useState<LiveAnnouncement | null>(null);

  const searchId = useId();
  const uploadFormId = useId();
  const editFormId = useId();
  const uploadButtonId = useId();
  const uploadButtonRef = useRef<HTMLButtonElement>(null);
  const uploadTitleInputRef = useRef<HTMLInputElement>(null);
  const editTitleInputRef = useRef<HTMLInputElement>(null);
  const liveSeqRef = useRef(0);
  const leaveFrameRef = useRef<number | null>(null);
  const bypassUnloadRef = useRef(false);

  function announce(text: string) {
    liveSeqRef.current += 1;
    setLiveStatus({ seq: liveSeqRef.current, text });
  }

  const subjectFilters = useMemo(
    () => buildMaterialSubjectFilters(teaching, data.items),
    [teaching, data.items],
  );

  const needle = query.trim().toLocaleLowerCase();

  const scopedItems = useMemo(
    () =>
      data.items.filter((row) => {
        if (subjectFilter && row.subjectId !== subjectFilter) return false;
        return matchesMaterialQuery(row, needle);
      }),
    [data.items, subjectFilter, needle],
  );

  const statusCounts = useMemo(() => {
    let processing = 0;
    let ready = 0;
    let failed = 0;
    for (const row of scopedItems) {
      if (row.status === "processing") processing += 1;
      else if (row.status === "ready") ready += 1;
      else failed += 1;
    }
    return { all: scopedItems.length, processing, ready, failed };
  }, [scopedItems]);

  const statusOptions = useMemo<readonly FilterChipOption<MaterialStatusFilter>[]>(
    () => [
      { id: "all", label: "All", count: statusCounts.all },
      { id: "processing", label: "Reading…", count: statusCounts.processing },
      { id: "ready", label: "Ready", count: statusCounts.ready },
      { id: "failed", label: "Can't read", count: statusCounts.failed },
    ],
    [statusCounts],
  );

  const visibleItems = useMemo(() => {
    if (statusFilter === "all") return scopedItems;
    return scopedItems.filter((row) => row.status === statusFilter);
  }, [scopedItems, statusFilter]);

  const openRow = useMemo(
    () => (openId ? (visibleItems.find((row) => row.id === openId) ?? null) : null),
    [openId, visibleItems],
  );

  if ((panelMode === "view" || panelMode === "edit") && openId !== null && openRow === null) {
    setOpenId(null);
    setPanelMode("closed");
  }

  const [shownRow, setShownRow] = useState<FacultyMaterialRow | null>(openRow);
  if (openRow !== null && openRow !== shownRow) {
    setShownRow(openRow);
    setRetryError(null);
  }

  const [lastActivePanelMode, setLastActivePanelMode] = useState<"upload" | "view" | "edit">(
    panelMode === "closed" ? "view" : panelMode,
  );
  if (panelMode !== "closed" && panelMode !== lastActivePanelMode) {
    setLastActivePanelMode(panelMode);
  }

  const activeSubjectId = uploadSubjectId ?? initialSubject?.subjectId ?? null;
  const isUploadDirty =
    panelMode === "upload" &&
    (attachment.status === "uploading" ||
      attachment.status === "ready" ||
      uploadTitle.trim().length > 0);
  const isEditDirty =
    panelMode === "edit" &&
    shownRow !== null &&
    (editTitle !== shownRow.title ||
      editUnitId !== shownRow.unitId ||
      !equalIdSets(
        editDivisionIds,
        shownRow.divisions.map((division) => division.id),
      ));
  const isPanelDirty = isUploadDirty || isEditDirty;
  const busy = uploadingSubmit || savingEdit || deleting || retrying;

  // Poll every 5s while any material is processing; stop after 3 minutes; never refresh in hidden tabs.
  const hasProcessing = data.items.some((item) => item.status === "processing");
  useEffect(() => {
    if (!hasProcessing) return;

    const startedAt = Date.now();
    let lastTickAt = startedAt;

    function maybeRefresh() {
      const nowMs = Date.now();
      if (nowMs - startedAt >= POLL_MAX_MS) {
        return false;
      }
      if (document.visibilityState === "visible") {
        lastTickAt = nowMs;
        startRefresh(() => {
          router.refresh();
        });
      }
      return true;
    }

    const intervalId = window.setInterval(() => {
      if (!maybeRefresh()) {
        window.clearInterval(intervalId);
      }
    }, POLL_INTERVAL_MS);

    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastTickAt >= POLL_INTERVAL_MS) {
        maybeRefresh();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [hasProcessing, router]);

  // Strip `?new=1` right after opening so a page reload doesn't reopen upload automatically.
  useEffect(() => {
    if (!openNew) return;
    const current = new URL(window.location.href);
    if (!current.searchParams.has("new")) return;
    current.searchParams.delete("new");
    window.history.replaceState(null, "", current);
  }, [openNew]);

  // Mirror the inspected material id to `?open=<id>`.
  useEffect(() => {
    const current = new URL(window.location.href);
    if (current.pathname !== LIST_PATH) return;
    const targetOpen = panelMode === "view" || panelMode === "edit" ? openId : null;
    if (current.searchParams.get("open") === targetOpen) return;
    if (targetOpen !== null) {
      current.searchParams.set("open", targetOpen);
    } else {
      current.searchParams.delete("open");
    }
    window.history.replaceState(null, "", current);
  }, [openId, panelMode]);

  // Warn on tab close / reload while uploading or editing unsaved fields.
  useEffect(() => {
    if (!isPanelDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (bypassUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isPanelDirty]);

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
    leaveFrameRef.current = window.requestAnimationFrame(() => {
      leaveFrameRef.current = null;
      setPendingDiscard({ kind: "leave", href });
    });
  }, []);

  useLeaveGuard(isPanelDirty && !busy && !bypassGuard, handleLeaveAttempt);

  // Move focus into the active form's title input when upload or edit opens.
  useEffect(() => {
    if (panelMode === "upload") {
      uploadTitleInputRef.current?.focus({ preventScroll: true });
    } else if (panelMode === "edit") {
      editTitleInputRef.current?.focus({ preventScroll: true });
    }
  }, [panelMode]);

  // Up / Down arrow keys step through rows while viewing details.
  useEffect(() => {
    if (panelMode !== "view" || openId === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.closest("[inert]")) return;
      const onRow = target.hasAttribute("data-material-row");
      if (!onRow && target.id !== PANEL_ID && !target.hasAttribute("data-panel-nav")) {
        return;
      }

      const index = visibleItems.findIndex((row) => row.id === openId);
      const next = visibleItems[index + (event.key === "ArrowDown" ? 1 : -1)];
      event.preventDefault();
      if (index < 0 || !next) return;
      setOpenId(next.id);
      setRetryError(null);
      const button = document.getElementById(materialRowButtonId(next.id));
      if (onRow) button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [panelMode, openId, visibleItems]);

  const resetUploadForm = useCallback(() => {
    removePdfFile();
    setUploadTitle("");
    setTitleTouched(false);
    setUploadErrors({});
    const targetSubject =
      subjects.find((s) => s.subjectId === subjectFilter) ?? initialSubject ?? null;
    setUploadSubjectId(targetSubject?.subjectId ?? null);
    setUploadUnitId(null);
    setUploadDivisionIds(
      targetSubject ? targetSubject.divisions.map((division) => division.id) : [],
    );
  }, [removePdfFile, subjects, subjectFilter, initialSubject]);

  const resetEditForm = useCallback(() => {
    setEditErrors({});
    setEditTitle("");
    setEditUnitId(null);
    setEditDivisionIds([]);
  }, []);

  const executeDiscardAction = useCallback(
    (action: PendingDiscard) => {
      resetUploadForm();
      resetEditForm();

      if (action.kind === "close") {
        setOpenId(null);
        setPanelMode("closed");
      } else if (action.kind === "openUpload") {
        setOpenId(null);
        setPanelMode("upload");
      } else if (action.kind === "openRow") {
        setOpenId(action.id);
        setPanelMode("view");
        setRetryError(null);
      } else if (action.kind === "cancelEdit") {
        setPanelMode("view");
      } else if (action.kind === "leave") {
        bypassUnloadRef.current = true;
        setBypassGuard(true);
        router.push(action.href);
      }
    },
    [resetUploadForm, resetEditForm, router],
  );

  const requestClosePanel = useCallback(() => {
    if (busy) return;
    if (isPanelDirty) {
      setPendingDiscard({ kind: "close" });
      return;
    }
    setOpenId(null);
    setPanelMode("closed");
  }, [busy, isPanelDirty]);

  function handleOpenUpload() {
    if (busy) return;
    if (panelMode === "upload") {
      requestClosePanel();
      return;
    }
    if (isPanelDirty) {
      setPendingDiscard({ kind: "openUpload" });
      return;
    }
    resetUploadForm();
    setOpenId(null);
    setPanelMode("upload");
  }

  function handleToggleRow(id: string) {
    if (busy) return;
    if ((panelMode === "view" || panelMode === "edit") && openId === id) {
      requestClosePanel();
      return;
    }
    if (isPanelDirty) {
      setPendingDiscard({ kind: "openRow", id });
      return;
    }
    setOpenId(id);
    setPanelMode("view");
    setRetryError(null);
  }

  function handleStartEdit() {
    if (!shownRow || busy) return;
    setEditTitle(shownRow.title);
    setEditUnitId(shownRow.unitId);
    setEditDivisionIds(shownRow.divisions.map((division) => division.id));
    setEditErrors({});
    setPanelMode("edit");
  }

  function handleCancelEdit() {
    if (busy) return;
    if (isEditDirty) {
      setPendingDiscard({ kind: "cancelEdit" });
      return;
    }
    resetEditForm();
    setPanelMode("view");
  }

  function handleSelectUploadFile(file: File) {
    setUploadErrors((prev) => ({ ...prev, file: null, title: null, submit: null }));
    selectPdfFile(file);
    if (!titleTouched || !uploadTitle.trim()) {
      setUploadTitle(titleFromFileName(file.name));
      setTitleTouched(false);
    }
  }

  function handleUploadSubjectChange(nextSubjectId: string) {
    setUploadSubjectId(nextSubjectId);
    setUploadUnitId(null);
    const nextSubject = subjects.find((s) => s.subjectId === nextSubjectId);
    setUploadDivisionIds(nextSubject ? nextSubject.divisions.map((d) => d.id) : []);
    setUploadErrors((prev) => ({ ...prev, divisions: null, submit: null }));
  }

  async function handleUploadSubmit() {
    if (busy || attachment.status === "uploading" || subjects.length === 0) return;

    const activeSubject = subjects.find((s) => s.subjectId === activeSubjectId) ?? subjects[0];
    if (!activeSubject) return;

    const trimmedTitle = uploadTitle.trim();
    const nextErrors: UploadFormErrors = {};

    if (attachment.status === "failed") {
      nextErrors.file = "Upload stopped. Try again or choose another PDF.";
    } else if (attachment.status !== "ready") {
      nextErrors.file = "Choose a PDF to upload.";
    }

    if (trimmedTitle.length < TITLE_MIN) {
      nextErrors.title = "Enter a title for this material.";
    } else if (trimmedTitle.length > TITLE_MAX) {
      nextErrors.title = `Title must be ${TITLE_MAX} characters or fewer.`;
    }

    if (uploadDivisionIds.length === 0) {
      nextErrors.divisions = "Choose at least one class.";
    }

    if (nextErrors.file || nextErrors.title || nextErrors.divisions) {
      setUploadErrors(nextErrors);
      if (nextErrors.title) {
        uploadTitleInputRef.current?.focus();
      }
      return;
    }

    if (attachment.status !== "ready") return;

    setUploadingSubmit(true);
    setUploadErrors({});

    try {
      const result = await createMaterial({
        title: trimmedTitle,
        subjectId: activeSubject.subjectId,
        unitId: uploadUnitId,
        divisionIds: uploadDivisionIds,
        fileKey: attachment.fileKey,
        fileName: attachment.fileName,
      });

      if (!result.ok) {
        if (result.error.code === "BAD_FILE") {
          markBadFile(result.error.message);
        } else {
          setUploadErrors({ submit: result.error.message });
        }
        return;
      }

      resetUploadForm();
      if (subjectFilter !== null && subjectFilter !== activeSubject.subjectId) {
        setSubjectFilter(null);
      }
      if (statusFilter !== "all" && statusFilter !== "processing") {
        setStatusFilter("all");
      }

      setOpenId(null);
      setPanelMode("closed");
      announce("Material uploaded.");
      requestAnimationFrame(() => {
        uploadButtonRef.current?.focus({ preventScroll: true });
      });

      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setUploadErrors({
        submit: "Couldn't save this material right now. Check your connection and try again.",
      });
    } finally {
      setUploadingSubmit(false);
    }
  }

  async function handleSaveEdit() {
    if (!shownRow || busy) return;

    const trimmedTitle = editTitle.trim();
    const nextErrors: MaterialEditErrors = {};

    if (trimmedTitle.length < TITLE_MIN) {
      nextErrors.title = "Enter a title for this material.";
    } else if (trimmedTitle.length > TITLE_MAX) {
      nextErrors.title = `Title must be ${TITLE_MAX} characters or fewer.`;
    }

    if (editDivisionIds.length === 0) {
      nextErrors.divisions = "Choose at least one class.";
    }

    if (nextErrors.title || nextErrors.divisions) {
      setEditErrors(nextErrors);
      if (nextErrors.title) {
        editTitleInputRef.current?.focus();
      }
      return;
    }

    setSavingEdit(true);
    setEditErrors({});

    try {
      const result = await updateMaterial({
        id: shownRow.id,
        title: trimmedTitle,
        unitId: editUnitId,
        divisionIds: editDivisionIds,
      });

      if (!result.ok) {
        setEditErrors({ submit: result.error.message });
        return;
      }

      resetEditForm();
      setPanelMode("view");
      announce("Material updated.");
      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setEditErrors({
        submit: "Couldn't save your changes right now. Check your connection and try again.",
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleRetryMaterial() {
    if (!shownRow || retrying) return;
    setRetrying(true);
    setRetryError(null);

    try {
      const result = await retryMaterial({ id: shownRow.id });
      if (!result.ok) {
        setRetryError(result.error.message);
        return;
      }
      announce("Reading PDF again.");
      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setRetryError("Couldn't retry right now. Check your connection and try again.");
    } finally {
      setRetrying(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const result = await deleteMaterial({ id: deleteTarget.id });
      if (!result.ok) {
        setDeleteError(result.error.message);
        return;
      }

      setDeleteTarget(null);
      setDeleteError(null);
      setOpenId(null);
      setPanelMode("closed");
      announce("Material deleted.");
      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setDeleteError(
        "Couldn't delete this material right now. Check your connection and try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setStatusFilter("all");
    setSubjectFilter(null);
    setQuery("");
  }

  const panelOpen =
    panelMode === "upload" || ((panelMode === "view" || panelMode === "edit") && openRow !== null);
  const effectiveMode = panelMode === "closed" ? lastActivePanelMode : panelMode;

  const panelLabel =
    effectiveMode === "upload"
      ? "Upload PDF"
      : effectiveMode === "edit"
        ? "Edit material"
        : "Material details";

  const panelTitle =
    effectiveMode === "upload"
      ? "Upload PDF"
      : effectiveMode === "edit"
        ? "Edit material"
        : (shownRow?.title ?? "");

  const panelEyebrow =
    effectiveMode === "upload" ? (
      <span className="font-mono text-mono font-medium tracking-status text-muted uppercase">
        AI tutor &amp; quizzes
      </span>
    ) : shownRow ? (
      effectiveMode === "edit" ? (
        <ClassTag colorIndex={shownRow.colorIndex} short={shownRow.subjectShortName} />
      ) : (
        <ClassTags
          colorIndex={shownRow.colorIndex}
          subjectShort={shownRow.subjectShortName}
          divisions={shownRow.divisions}
        />
      )
    ) : undefined;

  const panelContentKey =
    effectiveMode === "upload"
      ? "upload"
      : effectiveMode === "edit"
        ? `edit-${shownRow?.id ?? ""}`
        : `view-${shownRow?.id ?? ""}`;

  const panelFooter =
    effectiveMode === "upload" ? (
      subjects.length > 0 ? (
        <MaterialPanelFooterSubmit
          formId={uploadFormId}
          label={
            uploadingSubmit
              ? "Saving…"
              : attachment.status === "uploading"
                ? "Uploading PDF…"
                : "Upload material"
          }
          busy={uploadingSubmit || attachment.status === "uploading"}
          submitError={uploadErrors.submit}
        />
      ) : undefined
    ) : effectiveMode === "edit" && shownRow ? (
      <MaterialPanelFooterSubmit
        formId={editFormId}
        label={savingEdit ? "Saving…" : "Save changes"}
        busy={savingEdit}
        submitError={editErrors.submit}
        secondaryAction={{
          label: "Cancel",
          disabled: savingEdit,
          onClick: handleCancelEdit,
        }}
      />
    ) : effectiveMode === "view" && shownRow ? (
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          data-panel-trigger
          disabled={busy}
          onClick={() => {
            setDeleteError(null);
            setDeleteTarget(shownRow);
          }}
          className="inline-flex h-button flex-none items-center justify-center rounded-pill px-4 text-small font-bold text-missing transition-colors duration-fast hover:bg-app active:scale-95 disabled:pointer-events-none disabled:opacity-50"
        >
          Delete
        </button>
        <Button variant="ghost" disabled={busy} onClick={handleStartEdit}>
          Edit
        </Button>
      </div>
    ) : undefined;

  const returnFocusId =
    effectiveMode === "upload"
      ? uploadingSubmit
        ? undefined
        : uploadButtonId
      : shownRow
        ? materialRowButtonId(shownRow.id)
        : undefined;

  const editUnits = shownRow ? unitsForSubject(data.units, shownRow.subjectId) : [];
  const editDivisions = shownRow ? divisionsForMaterialEdit(shownRow, subjects) : [];

  const discardCopy =
    pendingDiscard?.kind === "cancelEdit" || panelMode === "edit"
      ? {
          title: "Discard unsaved changes?",
          body: "Your edits haven't been saved yet. If you leave now, they'll be lost.",
        }
      : attachment.status === "uploading"
        ? {
            title: "Stop uploading and discard?",
            body: "Your PDF is still uploading. Closing now cancels the upload.",
          }
        : {
            title: "Discard this upload?",
            body: "Your selected PDF and details won't be saved.",
          };

  return (
    <>
      <FacultyPage>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {liveStatus ? <span key={liveStatus.seq}>{liveStatus.text}</span> : null}
        </div>

        <PageHead
          label="Read by the AI tutor and quizzes"
          title="Materials"
          actions={
            subjects.length > 0 ? (
              <Button
                ref={uploadButtonRef}
                id={uploadButtonId}
                variant="lime"
                data-panel-trigger
                aria-expanded={panelMode === "upload"}
                aria-controls={PANEL_ID}
                onClick={handleOpenUpload}
              >
                <PlusIcon className="size-4" />
                <span>Upload PDF</span>
              </Button>
            ) : undefined
          }
        />

        {!data.aiConfigured ? (
          <p
            role="status"
            className="flex items-center gap-2.5 border-y border-line py-2.5 text-small font-semibold text-muted"
          >
            <span aria-hidden="true" className="size-2 flex-none rounded-full bg-late" />
            <span>
              AI isn&apos;t set up yet. Students can open your PDFs, the tutor can&apos;t read them.
            </span>
          </p>
        ) : null}

        {data.items.length === 0 ? (
          <EmptyState
            title="No materials yet."
            body={
              subjects.length > 0
                ? "Upload a PDF so students can open it and the AI tutor and quizzes can read it."
                : "You don't teach any classes yet. Ask the department to add you."
            }
            action={
              subjects.length > 0 ? (
                <Button
                  variant="lime"
                  data-panel-trigger
                  aria-expanded={panelMode === "upload"}
                  aria-controls={PANEL_ID}
                  onClick={handleOpenUpload}
                >
                  <PlusIcon className="size-4" />
                  <span>Upload PDF</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <div
              style={step(1)}
              className="stagger flex animate-fade-up flex-col gap-3 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between"
            >
              <FilterChips
                label="Filter materials by status"
                options={statusOptions}
                value={statusFilter}
                onChange={setStatusFilter}
              />

              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                {subjectFilters.length > 0 ? (
                  <div
                    role="group"
                    aria-label="Filter materials by subject"
                    className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap"
                  >
                    {subjectFilters.map((subject) => {
                      const pressed = subjectFilter === subject.subjectId;
                      return (
                        <button
                          key={subject.subjectId}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() =>
                            setSubjectFilter((current) =>
                              current === subject.subjectId ? null : subject.subjectId,
                            )
                          }
                          className={cx(
                            "inline-flex h-8.5 flex-none items-center gap-1.5 rounded-pill border px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-96",
                            pressed
                              ? `border-transparent text-on-sub ${subjectBg(subject.colorIndex)}`
                              : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
                          )}
                        >
                          {!pressed ? (
                            <SubjectDot colorIndex={subject.colorIndex} className="size-2" />
                          ) : null}
                          <span>{subject.subjectShort}</span>
                          <span className="font-mono text-mono-2xs tabular-nums opacity-65">
                            {subject.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <label
                  htmlFor={searchId}
                  className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-pill border border-line bg-surface px-3.5 text-small text-muted transition-colors duration-fast focus-within:border-ink sm:w-56 sm:flex-none lg:w-64"
                >
                  <SearchIcon className="size-4 flex-none" />
                  <span className="sr-only">Search materials</span>
                  <input
                    id={searchId}
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search materials…"
                    autoComplete="off"
                    className="h-full min-w-0 flex-1 bg-transparent text-small text-ink outline-none placeholder:text-muted"
                  />
                </label>
              </div>
            </div>

            {visibleItems.length === 0 ? (
              <EmptyState
                title="Nothing matches these filters."
                body="Try clearing the search or choosing another status or subject."
                action={
                  <Button variant="ghost" onClick={resetFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-2">
                <DataHead columns={TABLE_COLUMNS} hasArrow className="hidden lg:flex">
                  <span className={COL_CLASS}>Class</span>
                  <span className={COL_TITLE}>Material</span>
                  <span className={COL_FILE}>File</span>
                  <span className={COL_DATE}>Uploaded</span>
                  <span className={cx("text-right", COL_STATUS)}>Status</span>
                </DataHead>

                <div className="border-t border-line">
                  {visibleItems.map((row, index) => (
                    <MaterialTableRow
                      key={row.id}
                      row={row}
                      index={index}
                      open={(panelMode === "view" || panelMode === "edit") && openId === row.id}
                      onToggle={() => handleToggleRow(row.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </FacultyPage>

      <SidePanel
        id={PANEL_ID}
        open={panelOpen}
        onClose={requestClosePanel}
        label={panelLabel}
        title={panelTitle}
        eyebrow={panelEyebrow}
        contentKey={panelContentKey}
        returnFocusId={returnFocusId}
        footer={panelFooter}
      >
        {effectiveMode === "upload" ? (
          <MaterialUploadForm
            formId={uploadFormId}
            subjects={subjects}
            subjectId={activeSubjectId}
            unitId={uploadUnitId}
            units={data.units}
            divisionIds={uploadDivisionIds}
            title={uploadTitle}
            attachment={attachment}
            pending={uploadingSubmit}
            errors={uploadErrors}
            titleInputRef={uploadTitleInputRef}
            onSelectFile={handleSelectUploadFile}
            onRetryFile={() => {
              setUploadErrors((prev) => ({ ...prev, file: null, submit: null }));
              retryPdfFile();
            }}
            onRemoveFile={() => {
              setUploadErrors((prev) => ({ ...prev, file: null, submit: null }));
              removePdfFile();
            }}
            onSubjectChange={handleUploadSubjectChange}
            onUnitChange={setUploadUnitId}
            onDivisionsChange={(ids) => {
              setUploadDivisionIds(ids);
              setUploadErrors((prev) => ({ ...prev, divisions: null, submit: null }));
            }}
            onTitleChange={(value) => {
              setUploadTitle(value);
              setTitleTouched(Boolean(value.trim()));
              setUploadErrors((prev) => ({ ...prev, title: null, submit: null }));
            }}
            onSubmit={handleUploadSubmit}
          />
        ) : effectiveMode === "edit" && shownRow ? (
          <MaterialPanelEdit
            formId={editFormId}
            title={editTitle}
            unitId={editUnitId}
            divisionIds={editDivisionIds}
            units={editUnits}
            divisions={editDivisions}
            pending={savingEdit}
            errors={editErrors}
            titleInputRef={editTitleInputRef}
            onTitleChange={(value) => {
              setEditTitle(value);
              setEditErrors((prev) => ({ ...prev, title: null, submit: null }));
            }}
            onUnitChange={setEditUnitId}
            onDivisionsChange={(ids) => {
              setEditDivisionIds(ids);
              setEditErrors((prev) => ({ ...prev, divisions: null, submit: null }));
            }}
            onSubmit={handleSaveEdit}
          />
        ) : shownRow ? (
          <MaterialPanelView
            row={shownRow}
            now={data.now}
            retrying={retrying}
            retryError={retryError}
            onRetry={handleRetryMaterial}
          />
        ) : null}
      </SidePanel>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this material?"
        body="Students and the AI tutor will no longer see it. Quizzes and scores stay."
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

      <ConfirmDialog
        open={pendingDiscard !== null}
        title={discardCopy.title}
        body={discardCopy.body}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          const action = pendingDiscard;
          setPendingDiscard(null);
          if (action) {
            executeDiscardAction(action);
          }
        }}
        onCancel={() => setPendingDiscard(null)}
      />
    </>
  );
}

function MaterialTableRow({
  row,
  index,
  open,
  onToggle,
}: {
  row: FacultyMaterialRow;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const fileText = formatPagesAndSize(row.pageCount, row.sizeBytes);
  const dateText = formatMaterialDate(row.createdAt);
  const isOpen = open;

  return (
    <DataRow
      columns={TABLE_COLUMNS}
      style={step(Math.min(index + 2, 10))}
      className={cx(
        "group relative scroll-my-28 animate-lift delay-list focus-within:bg-surface",
        isOpen && "bg-surface",
      )}
    >
      <div className={COL_CLASS}>
        <ClassTags
          colorIndex={row.colorIndex}
          subjectShort={row.subjectShortName}
          divisions={row.divisions}
        />
      </div>

      <div className={cx("grid gap-0.5", COL_TITLE)}>
        <button
          type="button"
          id={materialRowButtonId(row.id)}
          data-panel-trigger
          data-material-row
          aria-expanded={isOpen}
          aria-controls={PANEL_ID}
          onClick={onToggle}
          className="max-w-prose scroll-my-28 justify-self-start rounded-xs text-left text-row font-bold text-ink after:absolute after:inset-0 after:z-1 after:rounded-sm"
        >
          <span className="line-clamp-2 break-words">{row.title}</span>
        </button>
        <span className="truncate text-hint text-muted">
          {row.unitLabel ?? "Whole subject"}
        </span>
      </div>

      <div className={cx("flex items-center justify-between gap-2 lg:block", COL_FILE)}>
        <span className="font-mono text-mono text-muted tabular-nums">{fileText}</span>
        <span className="font-mono text-mono text-muted tabular-nums lg:hidden">{dateText}</span>
      </div>

      <div className={cx("hidden lg:block", COL_DATE)}>
        <time dateTime={row.createdAt} className="font-mono text-mono text-muted tabular-nums">
          {dateText}
        </time>
      </div>

      <div className={cx("flex items-center justify-between gap-2", COL_STATUS)}>
        <MaterialStatusMark status={row.status} />
        <ArrowIcon className="size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-focus-within:translate-x-1 group-focus-within:text-ink group-focus-within:opacity-100 group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100 lg:hidden" />
      </div>

      <ArrowIcon className="hidden size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-focus-within:translate-x-1 group-focus-within:text-ink group-focus-within:opacity-100 group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100 lg:block" />
    </DataRow>
  );
}
