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
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { subjectBg } from "@/components/subjects/format";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import { createAnnouncement, deleteAnnouncement } from "@/lib/actions/facultyAnnouncements";
import {
  AnnouncementComposer,
  AnnouncementComposerSubmit,
  type ComposerErrors,
} from "./AnnouncementComposer";
import { AnnouncementPanel } from "./AnnouncementPanel";
import { AnnouncementRow } from "./AnnouncementRow";
import {
  BODY_MAX,
  TITLE_MAX,
  TITLE_MIN,
  buildSubjectFilters,
  getComposerSubmitLabel,
  groupAnnouncementsByDate,
  groupTeachingBySubject,
  rowButtonId,
  type AnnouncementFilterKind,
  type ComposerKind,
} from "./helpers";
import { PdfAttachmentRow } from "./PdfAttachmentRow";
import { usePdfAttachment } from "./usePdfAttachment";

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

const LIST_PATH = "/faculty/announcements";
const MESSAGE_PANEL_ID = "announcement-panel";
const COMPOSER_PANEL_ID = "announcement-composer-panel";

/**
 * Faculty Announcements screen (`/faculty/announcements`):
 * full-width filterable list grouped by IST date ("Today", "This week", "Earlier")
 * with floating `SidePanel` drawers from the right for reading/deleting and composing.
 */
export function AnnouncementsScreen({
  items,
  teaching,
  now,
  openNew,
  attachmentSlot,
}: AnnouncementsScreenProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startRefresh] = useTransition();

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

  const [composerOpen, setComposerOpen] = useState(openNew);
  const [openId, setOpenId] = useState<string | null>(() =>
    openNew ? null : searchParams.get("open"),
  );

  const [prevOpenNew, setPrevOpenNew] = useState(openNew);
  if (openNew !== prevOpenNew) {
    setPrevOpenNew(openNew);
    if (openNew) {
      setOpenId(null);
      setComposerOpen(true);
    }
  }

  const [seenIds, setSeenIds] = useState<ReadonlySet<string>>(
    () => new Set(items.map((item) => item.id)),
  );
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
  const newButtonId = useId();
  const newButtonRef = useRef<HTMLButtonElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const liveSeqRef = useRef(0);

  function announce(text: string) {
    liveSeqRef.current += 1;
    setLiveStatus({ seq: liveSeqRef.current, text });
  }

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
    () =>
      kindFilter === "all"
        ? itemsInSubject
        : itemsInSubject.filter((item) => item.kind === kindFilter),
    [itemsInSubject, kindFilter],
  );

  const groups = useMemo(
    () => groupAnnouncementsByDate(visibleItems, nowDate),
    [visibleItems, nowDate],
  );

  const groupEntries = useMemo(
    () =>
      groups.map((group, i) => ({
        group,
        startIndex: groups.slice(0, i).reduce((sum, g) => sum + g.items.length, 0),
      })),
    [groups],
  );

  const orderedItems = useMemo(
    () => groups.flatMap((group) => group.items),
    [groups],
  );

  const openItem = orderedItems.find((item) => item.id === openId) ?? null;
  if (openId !== null && openItem === null) {
    setOpenId(null);
  }

  const [shownItem, setShownItem] = useState<FacultyAnnouncement | null>(openItem);
  if (openItem !== null && openItem !== shownItem) {
    setShownItem(openItem);
  }

  // Strip `?new=1` right after opening so a page reload does not reopen the composer.
  useEffect(() => {
    if (!openNew) return;
    const current = new URL(window.location.href);
    if (!current.searchParams.has("new")) return;
    current.searchParams.delete("new");
    window.history.replaceState(null, "", current);
  }, [openNew]);

  // Mirror the open announcement id to `?open=<id>` without touching other parameters.
  useEffect(() => {
    const current = new URL(window.location.href);
    if (current.pathname !== LIST_PATH || current.searchParams.get("open") === openId) return;
    if (openId !== null) {
      current.searchParams.set("open", openId);
    } else {
      current.searchParams.delete("open");
    }
    window.history.replaceState(null, "", current);
  }, [openId]);

  // Move focus into the composer title field once the panel opens (runs after SidePanel's open effect).
  useEffect(() => {
    if (!composerOpen) return;
    titleInputRef.current?.focus({ preventScroll: true });
  }, [composerOpen]);

  // Up / Down step through visible announcement rows while the message panel is open.
  useEffect(() => {
    if (openId === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.closest("[inert]")) return;
      const onRow = target.hasAttribute("data-announcement-row");
      if (!onRow && target.id !== MESSAGE_PANEL_ID && !target.hasAttribute("data-panel-nav")) {
        return;
      }

      const index = orderedItems.findIndex((item) => item.id === openId);
      const next = orderedItems[index + (event.key === "ArrowDown" ? 1 : -1)];
      event.preventDefault();
      if (index < 0 || !next) return;
      setOpenId(next.id);
      const button = document.getElementById(rowButtonId(next.id));
      if (onRow) button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openId, orderedItems]);

  const closeMessagePanel = useCallback(() => setOpenId(null), []);

  const closeComposerPanel = useCallback(() => {
    if (posting) return;
    setComposerOpen(false);
  }, [posting]);

  function handleToggleComposer() {
    if (posting) return;
    setOpenId(null);
    setComposerOpen((current) => !current);
  }

  function handleToggleRow(id: string) {
    if (posting) return;
    setComposerOpen(false);
    setOpenId((current) => (current === id ? null : id));
  }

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
        titleInputRef.current?.focus();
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
      setComposerOpen(false);
      requestAnimationFrame(() => {
        newButtonRef.current?.focus({ preventScroll: true });
      });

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
      setOpenId(null);
      announce("Announcement deleted.");
      startRefresh(() => {
        router.refresh();
      });
    } catch {
      setDeleteError(
        "Couldn't delete this announcement right now. Check your connection and try again.",
      );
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

  return (
    <>
      <FacultyPage>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {liveStatus ? <span key={liveStatus.seq}>{liveStatus.text}</span> : null}
        </div>

        <PageHead
          label="Sent to your students' bell"
          title="Announcements"
          actions={
            subjects.length > 0 ? (
              <Button
                ref={newButtonRef}
                id={newButtonId}
                variant="lime"
                data-panel-trigger
                aria-expanded={composerOpen}
                aria-controls={COMPOSER_PANEL_ID}
                onClick={handleToggleComposer}
              >
                <PlusIcon className="size-4" />
                <span>New announcement</span>
              </Button>
            ) : undefined
          }
        />

        <div className="grid min-w-0 grid-cols-1 gap-5">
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
                          "inline-flex min-h-11 flex-none items-center gap-1.5 rounded-pill border px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-96 lg:h-8.5 lg:min-h-0",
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
                    data-panel-trigger
                    aria-expanded={composerOpen}
                    aria-controls={COMPOSER_PANEL_ID}
                    onClick={handleToggleComposer}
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
            <div className="grid grid-cols-1 gap-7">
              {groupEntries.map(({ group, startIndex }) => (
                <section
                  key={group.id}
                  aria-labelledby={`announcements-group-${group.id}`}
                  className="grid grid-cols-1"
                >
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

                  <ul className="grid grid-cols-1">
                    {group.items.map((item, idx) => (
                      <AnnouncementRow
                        key={item.id}
                        item={item}
                        now={nowDate}
                        index={startIndex + idx}
                        isFresh={freshIds.has(item.id)}
                        panelId={MESSAGE_PANEL_ID}
                        open={item.id === openId}
                        onToggle={() => handleToggleRow(item.id)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </FacultyPage>

      <AnnouncementPanel
        id={MESSAGE_PANEL_ID}
        open={openItem !== null}
        announcement={shownItem}
        now={now}
        returnFocusId={shownItem ? rowButtonId(shownItem.id) : undefined}
        onClose={closeMessagePanel}
        onDelete={(target) => {
          setDeleteError(null);
          setDeleteTarget(target);
        }}
      />

      <SidePanel
        id={COMPOSER_PANEL_ID}
        open={composerOpen}
        onClose={closeComposerPanel}
        label="New announcement"
        title="New announcement"
        contentKey="composer"
        returnFocusId={posting ? undefined : newButtonId}
        footer={
          subjects.length > 0 ? (
            <AnnouncementComposerSubmit
              formId={composerFormId}
              label={submitLabel}
              busy={submitBusy}
              submitError={errors.submit}
              hintClassName="hidden md:block"
            />
          ) : undefined
        }
      >
        <AnnouncementComposer
          subjects={subjects}
          subjectId={activeSubjectId}
          divisionIds={divisionIds}
          kind={kind}
          title={title}
          body={body}
          pending={posting}
          uploading={attachment.status === "uploading"}
          attachmentFileName={attachmentFileName}
          errors={errors}
          titleInputRef={titleInputRef}
          onSubjectChange={handleSubjectChange}
          onDivisionsChange={handleDivisionsChange}
          onKindChange={setKind}
          onTitleChange={handleTitleChange}
          onBodyChange={handleBodyChange}
          onSubmit={handlePost}
          attachmentSlot={resolvedAttachmentSlot}
          formId={composerFormId}
          hideSubmit
        />
      </SidePanel>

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
    </>
  );
}
