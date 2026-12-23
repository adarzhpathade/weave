"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyAnnouncement, FacultyClassRef } from "@/components/faculty/types";
import { SubjectDot } from "@/components/faculty/ui/ClassTag";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { FilterChips, type FilterChipOption } from "@/components/faculty/ui/FilterChips";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { subjectBg } from "@/components/subjects/format";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import { createAnnouncement, deleteAnnouncement } from "@/lib/actions/facultyAnnouncements";
import {
  AnnouncementComposer,
  AnnouncementComposerSubmit,
  type ComposerErrors,
} from "./AnnouncementComposer";
import { AnnouncementComposerSheet } from "./AnnouncementComposerSheet";
import { AnnouncementRow } from "./AnnouncementRow";
import { PdfAttachmentRow } from "./PdfAttachmentRow";
import { usePdfAttachment } from "./usePdfAttachment";
import {
  BODY_MAX,
  TITLE_MAX,
  TITLE_MIN,
  buildSubjectFilters,
  getComposerSubmitLabel,
  groupAnnouncementsByDate,
  groupTeachingBySubject,
  type AnnouncementFilterKind,
  type ComposerKind,
} from "./helpers";

export type AnnouncementsScreenProps = {
  items: FacultyAnnouncement[];
  teaching: FacultyClassRef[];
  now: string;
  openNew: boolean;
  /** Optional extension slot forwarded to the composer for a future file attachment control. */
  attachmentSlot?: ReactNode;
};

type LiveAnnouncement = {
  seq: number;
  text: string;
};

const DESKTOP_QUERY = "(min-width: 1280px)";

function subscribeDesktop(onStoreChange: () => void): () => void {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function getDesktopSnapshot(): boolean {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

function getDesktopServerSnapshot(): boolean {
  return true;
}

/**
 * Faculty Announcements screen (`/faculty/announcements`):
 * - Main column: full-width filter chips + posted announcements grouped by IST date ("Today", "This week", "Earlier")
 * - Sidebar at `xl` (bottom sheet below `xl`): composer with live student bell preview and pinned Post footer.
 */
export function AnnouncementsScreen({
  items,
  teaching,
  now,
  openNew,
  attachmentSlot,
}: AnnouncementsScreenProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    getDesktopServerSnapshot,
  );

  const subjects = useMemo(() => groupTeachingBySubject(teaching), [teaching]);
  const initialSubject = subjects[0] ?? null;

  const [subjectId, setSubjectId] = useState<string | null>(initialSubject?.subjectId ?? null);
  const [divisionIds, setDivisionIds] = useState<string[]>(() =>
    initialSubject ? initialSubject.divisions.map((div) => div.id) : [],
  );
  const [kind, setKind] = useState<ComposerKind>("class");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<ComposerErrors>({});
  const [posting, setPosting] = useState(false);
  const {
    state: attachment,
    selectFile: handleSelectFile,
    retry: handleRetryFile,
    remove: handleRemoveFile,
    markBadFile,
  } = usePdfAttachment();

  const [kindFilter, setKindFilter] = useState<AnnouncementFilterKind>("all");
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);

  const [mobileSheetRequested, setMobileSheetRequested] = useState(openNew);
  const [prevOpenNew, setPrevOpenNew] = useState(openNew);
  if (openNew !== prevOpenNew) {
    setPrevOpenNew(openNew);
    if (openNew) {
      setMobileSheetRequested(true);
    }
  }

  const [seenIds, setSeenIds] = useState<ReadonlySet<string>>(() => new Set(items.map((item) => item.id)));
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(() => new Set());
  const [prevItems, setPrevItems] = useState(items);
  if (items !== prevItems) {
    setPrevItems(items);
    const added = new Set<string>();
    const nextSeen = new Set(seenIds);
    for (const item of items) {
      if (!seenIds.has(item.id)) {
        added.add(item.id);
      }
      nextSeen.add(item.id);
    }
    setSeenIds(nextSeen);
    setFreshIds(added);
  }

  const [deleteTarget, setDeleteTarget] = useState<FacultyAnnouncement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<LiveAnnouncement | null>(null);

  const composerFormId = useId();
  const desktopTitleRef = useRef<HTMLInputElement>(null);
  const sheetTitleRef = useRef<HTMLInputElement>(null);
  const liveSeqRef = useRef(0);

  function announce(text: string) {
    liveSeqRef.current += 1;
    setLiveStatus({ seq: liveSeqRef.current, text });
  }

  // At `xl`, landing with `?new=1` moves focus straight into the sidebar composer's title field.
  useEffect(() => {
    if (!openNew || !isDesktop) return;
    desktopTitleRef.current?.focus();
  }, [openNew, isDesktop]);

  const mobileSheetOpen = mobileSheetRequested && !isDesktop;

  const nowDate = useMemo(() => new Date(now), [now]);
  const subjectFilters = useMemo(() => buildSubjectFilters(teaching, items), [teaching, items]);

  const itemsInSubject = useMemo(
    () => (subjectFilter ? items.filter((item) => item.subjectId === subjectFilter) : items),
    [items, subjectFilter],
  );

  const kindOptions = useMemo<readonly FilterChipOption<AnnouncementFilterKind>[]>(
    () => [
      { id: "all", label: "All", count: itemsInSubject.length },
      { id: "class", label: "Class", count: itemsInSubject.filter((i) => i.kind === "class").length },
      { id: "exam", label: "Exam", count: itemsInSubject.filter((i) => i.kind === "exam").length },
      {
        id: "material",
        label: "Material",
        count: itemsInSubject.filter((i) => i.kind === "material").length,
      },
    ],
    [itemsInSubject],
  );

  const visibleItems = useMemo(
    () => (kindFilter === "all" ? itemsInSubject : itemsInSubject.filter((item) => item.kind === kindFilter)),
    [itemsInSubject, kindFilter],
  );

  const groups = useMemo(() => groupAnnouncementsByDate(visibleItems, nowDate), [visibleItems, nowDate]);

  function handleSubjectChange(nextSubjectId: string) {
    setSubjectId(nextSubjectId);
    const nextSubject = subjects.find((s) => s.subjectId === nextSubjectId);
    setDivisionIds(nextSubject ? nextSubject.divisions.map((div) => div.id) : []);
    setErrors((prev) => ({ ...prev, divisions: null, submit: null }));
  }

  function handleDivisionsChange(nextDivisionIds: string[]) {
    setDivisionIds(nextDivisionIds);
    setErrors((prev) => ({ ...prev, divisions: null, submit: null }));
  }

  function handleTitleChange(value: string) {
    setTitle(value);
    setErrors((prev) => ({ ...prev, title: null, submit: null }));
  }

  function handleBodyChange(value: string) {
    setBody(value);
    setErrors((prev) => ({ ...prev, body: null, submit: null }));
  }

  async function handlePost() {
    if (posting || attachment.status === "uploading" || subjects.length === 0) return;

    const activeSubject = subjects.find((s) => s.subjectId === subjectId) ?? subjects[0];
    if (!activeSubject) return;

    if (attachment.status === "failed") {
      setErrors({ submit: "Upload stopped. Try again or remove the file before posting." });
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    const nextErrors: ComposerErrors = {};

    if (divisionIds.length === 0) {
      nextErrors.divisions = "Choose at least one division.";
    }
    if (trimmedTitle.length < TITLE_MIN) {
      nextErrors.title = `Title must be at least ${TITLE_MIN} characters.`;
    } else if (trimmedTitle.length > TITLE_MAX) {
      nextErrors.title = `Title must be ${TITLE_MAX} characters or fewer.`;
    }
    if (trimmedBody.length > BODY_MAX) {
      nextErrors.body = `Message must be ${BODY_MAX} characters or fewer.`;
    }

    if (nextErrors.divisions || nextErrors.title || nextErrors.body) {
      setErrors(nextErrors);
      if (nextErrors.title) {
        (mobileSheetOpen ? sheetTitleRef.current : desktopTitleRef.current)?.focus();
      }
      return;
    }

    setPosting(true);
    setErrors({});

    try {
      const result = await createAnnouncement({
        subjectId: activeSubject.subjectId,
        divisionIds,
        kind,
        title: trimmedTitle,
        body: trimmedBody,
        fileKey: attachment.status === "ready" ? attachment.fileKey : null,
      });

      if (!result.ok) {
        if (result.error.code === "BAD_FILE") {
          markBadFile(result.error.message);
        } else {
          setErrors({ submit: result.error.message });
        }
        return;
      }

      setTitle("");
      setBody("");
      setErrors({});
      handleRemoveFile();
      if (kindFilter !== "all" && kindFilter !== kind) {
        setKindFilter("all");
      }
      if (subjectFilter !== null && subjectFilter !== activeSubject.subjectId) {
        setSubjectFilter(null);
      }

      announce("Posted.");

      if (mobileSheetOpen) {
        setMobileSheetRequested(false);
      } else {
        requestAnimationFrame(() => {
          desktopTitleRef.current?.focus();
        });
      }

      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setErrors({
        submit: "Couldn't post your announcement right now. Check your connection and try again.",
      });
    } finally {
      setPosting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      const result = await deleteAnnouncement(deleteTarget.id);
      if (!result.ok) {
        setDeleteError(result.error.message);
        return;
      }

      setDeleteTarget(null);
      setDeleteError(null);
      announce("Announcement deleted.");
      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setDeleteError("Couldn't delete this announcement right now. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setKindFilter("all");
    setSubjectFilter(null);
  }

  const hasFiltersActive = kindFilter !== "all" || subjectFilter !== null;
  const activeSubjectId = subjectId ?? initialSubject?.subjectId ?? null;
  const attachmentFileName =
    attachment.status === "uploading" || attachment.status === "ready"
      ? attachment.fileName
      : null;

  const resolvedAttachmentSlot = attachmentSlot ?? (
    <PdfAttachmentRow
      state={attachment}
      disabled={posting}
      onSelectFile={(file) => {
        setErrors((prev) => ({ ...prev, submit: null }));
        handleSelectFile(file);
      }}
      onRetry={() => {
        setErrors((prev) => ({ ...prev, submit: null }));
        handleRetryFile();
      }}
      onRemove={() => {
        setErrors((prev) => ({ ...prev, submit: null }));
        handleRemoveFile();
      }}
    />
  );

  const submitBusy = posting || attachment.status === "uploading";
  const submitLabel = getComposerSubmitLabel(
    subjects,
    activeSubjectId,
    divisionIds,
    posting,
    attachment.status === "uploading",
  );

  const composerSharedProps = {
    subjects,
    subjectId: activeSubjectId,
    divisionIds,
    kind,
    title,
    body,
    pending: posting,
    uploading: attachment.status === "uploading",
    attachmentFileName,
    errors,
    onSubjectChange: handleSubjectChange,
    onDivisionsChange: handleDivisionsChange,
    onKindChange: setKind,
    onTitleChange: handleTitleChange,
    onBodyChange: handleBodyChange,
    onSubmit: handlePost,
    attachmentSlot: resolvedAttachmentSlot,
  };

  const groupEntries = useMemo(
    () =>
      groups.map((group, i) => ({
        group,
        startIndex: groups.slice(0, i).reduce((sum, g) => sum + g.items.length, 0),
      })),
    [groups]
  );

  const side = !mobileSheetOpen ? (
    <AnnouncementComposer
      {...composerSharedProps}
      formId={composerFormId}
      hideSubmit
      titleInputRef={desktopTitleRef}
    />
  ) : null;

  const sideFooter =
    subjects.length > 0 ? (
      <AnnouncementComposerSubmit
        formId={composerFormId}
        label={submitLabel}
        busy={submitBusy}
        submitError={errors.submit}
        className="hidden xl:grid"
      />
    ) : undefined;

  return (
    <FacultyPage
      side={side}
      sideLabel="New announcement"
      sideFooter={sideFooter}
      sideBelow="hidden"
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveStatus ? <span key={liveStatus.seq}>{liveStatus.text}</span> : null}
      </div>

      <PageHead
        label="Sent to your students' bell"
        title="Announcements"
        actions={
          subjects.length > 0 ? (
            <Button
              variant="lime"
              onClick={() => setMobileSheetRequested(true)}
              className="xl:hidden"
            >
              <PlusIcon className="size-4" />
              <span>New</span>
            </Button>
          ) : undefined
        }
      />

      <div className="grid min-w-0 gap-5">
        {items.length > 0 ? (
          <div
            style={step(1)}
            className="stagger flex animate-fade-up flex-col gap-2.5 border-y border-line py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
          >
            <FilterChips
              label="Filter announcements by kind"
              options={kindOptions}
              value={kindFilter}
              onChange={setKindFilter}
            />

            {subjectFilters.length > 0 ? (
              <div
                role="group"
                aria-label="Filter announcements by subject"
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
                      {!pressed ? <SubjectDot colorIndex={subject.colorIndex} className="size-2" /> : null}
                      <span>{subject.subjectShort}</span>
                      <span className="font-mono text-mono-2xs tabular-nums opacity-65">
                        {subject.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            title="Nothing posted yet."
            body="Your first announcement goes straight to your students' bell."
            action={
              subjects.length > 0 ? (
                <Button
                  variant="lime"
                  onClick={() => setMobileSheetRequested(true)}
                  className="xl:hidden"
                >
                  <PlusIcon className="size-4" />
                  <span>New announcement</span>
                </Button>
              ) : undefined
            }
          />
        ) : groups.length === 0 ? (
          <EmptyState
            title="No announcements match"
            body="Try another filter or show everything you've posted."
            action={
              hasFiltersActive ? (
                <Button variant="ghost" onClick={resetFilters}>
                  Show all
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-7">
            {groupEntries.map(({ group, startIndex }) => (
              <section key={group.id} aria-labelledby={`announcements-group-${group.id}`} className="grid">
                <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                  <h2
                    id={`announcements-group-${group.id}`}
                    className="font-mono text-label tracking-label text-muted uppercase"
                  >
                    {group.label}
                  </h2>
                  <span className="font-mono text-mono-xs text-muted tabular-nums">
                    {group.items.length}
                  </span>
                </div>

                <ul className="grid">
                  {group.items.map((item, idx) => (
                    <AnnouncementRow
                      key={item.id}
                      item={item}
                      now={nowDate}
                      index={startIndex + idx}
                      isFresh={freshIds.has(item.id)}
                      onDeleteRequest={(target) => {
                        setDeleteError(null);
                        setDeleteTarget(target);
                      }}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      <AnnouncementComposerSheet
        {...composerSharedProps}
        open={mobileSheetOpen}
        onClose={() => setMobileSheetRequested(false)}
        titleInputRef={sheetTitleRef}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this announcement?"
        body="It disappears from students' bell."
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
    </FacultyPage>
  );
}
