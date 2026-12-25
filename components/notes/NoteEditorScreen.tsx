"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { useOnlineStatus } from "@/components/pwa/useOnlineStatus";
import { PlusIcon } from "@/components/ui/icons";
import {
  getOfflineNote,
  offlineEntryKey,
  putOfflineNote,
  removeOfflineNote,
} from "@/lib/offline/idb";
import {
  NOTE_CONFLICT_EVENT,
  NOTE_SYNCED_EVENT,
  withNoteLock,
  type ConflictInfo,
} from "@/lib/offline/sync";
import { BackIcon, CloseIcon, LinkIcon, MoreIcon } from "./icons";
import { chipBase, LinkChip, linkKey, toTarget } from "./LinkChip";
import { LinkPicker } from "./LinkPicker";
import { MarkdownPreview } from "./markdown";
import { cx, dangerButtonSm, ghostButtonSm, inkButtonSm } from "./styles";
import type { ActionResult, NoteEditorActions, NoteEditorData, NoteLinkChip } from "./types";

const SAVE_DELAY_MS = 800;

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "local" }
  | { kind: "error"; message: string };
type Mode = "write" | "split" | "preview";

type TocHeading = {
  blockIndex: number;
  lineIndex: number;
  level: 1 | 2;
  text: string;
};

function step(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}

async function run<T>(call: () => Promise<ActionResult<T>>, fallbackMessage: string): Promise<ActionResult<T>> {
  try {
    return await call();
  } catch {
    return { ok: false, error: { code: "network", message: fallbackMessage } };
  }
}

/** Grows a textarea with its content (no inner scrollbar). */
function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, value: string, active: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [ref, value, active]);
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** Mirrors `toBlocks` in markdown.tsx so block indices align with `#heading-<blockIndex>` in Preview. */
function extractHeadings(md: string): TocHeading[] {
  const headings: TocHeading[] = [];
  let blockIndex = 0;
  let inParagraph = false;
  let inList = false;

  const flush = () => {
    if (inParagraph) {
      blockIndex += 1;
      inParagraph = false;
    }
    if (inList) {
      blockIndex += 1;
      inList = false;
    }
  };

  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]?.trimEnd() ?? "";
    const heading = /^(#{1,2})\s+(.+)$/.exec(line.trimStart());
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line);

    if (line.trim() === "") {
      flush();
    } else if (heading) {
      flush();
      headings.push({
        blockIndex,
        lineIndex: i,
        level: heading[1] === "#" ? 1 : 2,
        text: (heading[2] ?? "").trim(),
      });
      blockIndex += 1;
    } else if (bullet) {
      if (inParagraph) flush();
      inList = true;
    } else {
      if (inList) flush();
      inParagraph = true;
    }
  }
  return headings;
}

// 2-column desktop Note Studio: wide Left-Center document (Title + Links + Body) | Right Table of Contents.
export function NoteEditorScreen({
  note,
  studentId = "",
  actions,
  draftId = null,
  onAddressChange,
  onUnsavedText,
}: {
  note: NoteEditorData;
  studentId?: string;
  actions: NoteEditorActions;
  /** A new note that is only on this device so far. */
  draftId?: string | null;
  /** Called just before the editor puts another note id in the address. */
  onAddressChange?: (noteId: string) => void;
  /** Tells whether the text of a new note exists only here: not on the server, not on this device. */
  onUnsavedText?: (unsaved: boolean) => void;
}) {
  const router = useRouter();
  const online = useOnlineStatus();
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.contentMd);
  const [links, setLinks] = useState<NoteLinkChip[]>(note.links);
  const [noteId, setNoteId] = useState<string | null>(note.id);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [conflict, setConflict] = useState<{ originalId: string | null } | null>(null);
  const [mode, setMode] = useState<Mode>(note.contentMd.trim() ? "preview" : "write");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [poppedKey, setPoppedKey] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const deleteBoxRef = useRef<HTMLDivElement>(null);
  const [deleteState, setDeleteState] = useState<{ busy: boolean; error: string | null }>({
    busy: false,
    error: null,
  });

  const titleRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const moreDeleteRef = useRef<HTMLButtonElement>(null);
  const desktopDeleteRef = useRef<HTMLButtonElement>(null);
  const mobileDeleteRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const deleteReturnRef = useRef<HTMLButtonElement | null>(null);
  const pickerId = useId();

  const actionsRef = useRef(actions);
  const idRef = useRef<string | null>(note.id);
  const clientNoteIdRef = useRef<string | null>(note.id);
  const isNewRef = useRef<boolean>(note.id === null);
  const baseUpdatedAtRef = useRef<string | null>(note.updatedAt);
  const draftRef = useRef({ title: note.title, body: note.contentMd });
  const linksRef = useRef<NoteLinkChip[]>(note.links);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  const mountedRef = useRef(true);
  /** Something was stored since the last refresh, so lists elsewhere are out of date. */
  const changedRef = useRef(false);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    actionsRef.current = actions;
  }, [actions]);

  useAutoGrow(titleRef, title, true);
  useAutoGrow(bodyRef, body, mode === "write" || mode === "split");

  const getEffectiveId = useCallback((): string => {
    if (idRef.current) return idRef.current;
    if (!clientNoteIdRef.current) {
      clientNoteIdRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
    return clientNoteIdRef.current;
  }, []);

  const showAddress = useCallback(
    (id: string) => {
      onAddressChange?.(id);
      window.history.replaceState(null, "", `/notes/${id}`);
    },
    [onAddressChange],
  );

  // After a conflict this editor goes on with the copy. Staying on the original would let the
  // next keystroke overwrite the newer version that was saved elsewhere.
  const switchToCopy = useCallback(
    (copy: { id: string; title: string; updatedAt: string }, originalId: string | null) => {
      idRef.current = copy.id;
      clientNoteIdRef.current = copy.id;
      isNewRef.current = false;
      baseUpdatedAtRef.current = copy.updatedAt;
      linksRef.current = [];
      if (copy.title.startsWith(draftRef.current.title.trim())) {
        draftRef.current = { ...draftRef.current, title: copy.title };
      }
      if (!mountedRef.current) return;
      setNoteId(copy.id);
      setLinks([]);
      setTitle(draftRef.current.title);
      setConflict({ originalId });
      showAddress(copy.id);
    },
    [showAddress],
  );

  // Hydrate unsynced local draft from IndexedDB on mount and listen for background sync completions.
  useEffect(() => {
    if (!studentId) return;
    let active = true;

    const targetId = note.id ?? draftId;

    if (targetId) {
      void getOfflineNote(studentId, targetId).then((entry) => {
        if (!active || !entry) return;
        clientNoteIdRef.current = entry.noteId;
        isNewRef.current = entry.isNew;
        baseUpdatedAtRef.current = entry.baseUpdatedAt;
        draftRef.current = { title: entry.title, body: entry.contentMd };
        setTitle(entry.title);
        setBody(entry.contentMd);
        if (!entry.isNew) {
          idRef.current = entry.noteId;
          setNoteId(entry.noteId);
        }
        setSave({ kind: "local" });
      });
    }

    const onSynced = (event: Event) => {
      const detail = (
        event as CustomEvent<{ noteId: string; serverId: string; updatedAt: string }>
      ).detail;
      if (!detail) return;
      const currentId = idRef.current ?? clientNoteIdRef.current;
      if (!currentId || (detail.noteId !== currentId && detail.serverId !== currentId)) {
        return;
      }
      const wasNew = isNewRef.current;
      isNewRef.current = false;
      idRef.current = detail.serverId;
      clientNoteIdRef.current = detail.serverId;
      baseUpdatedAtRef.current = detail.updatedAt;
      setNoteId(detail.serverId);
      if (wasNew && mountedRef.current) {
        showAddress(detail.serverId);
      }
      if (!dirtyRef.current && !savingRef.current) {
        setSave({ kind: "saved" });
      }
    };

    const onConflict = (event: Event) => {
      const detail = (
        event as CustomEvent<ConflictInfo>
      ).detail;
      if (!detail) return;
      const currentId = idRef.current ?? clientNoteIdRef.current;
      if (currentId && detail.originalNoteId === currentId) {
        switchToCopy(
          { id: detail.copyId, title: detail.copyTitle, updatedAt: detail.copyUpdatedAt },
          detail.originalDeleted ? null : detail.originalNoteId,
        );
        if (!dirtyRef.current && !savingRef.current) {
          setSave({ kind: "saved" });
        }
      }
    };

    window.addEventListener(NOTE_SYNCED_EVENT, onSynced);
    window.addEventListener(NOTE_CONFLICT_EVENT, onConflict);

    return () => {
      active = false;
      window.removeEventListener(NOTE_SYNCED_EVENT, onSynced);
      window.removeEventListener(NOTE_CONFLICT_EVENT, onConflict);
    };
  }, [draftId, note.id, showAddress, studentId, switchToCopy]);

  const updateLinks = useCallback((next: (current: NoteLinkChip[]) => NoteLinkChip[]) => {
    linksRef.current = next(linksRef.current);
    setLinks(linksRef.current);
  }, []);

  const persistAdd = useCallback(
    async (link: NoteLinkChip) => {
      const id = idRef.current;
      if (!id) return;
      const result = await run(
        () => actionsRef.current.addLink({ noteId: id, target: toTarget(link) }),
        "Couldn't add the link. Check your connection.",
      );
      if (!result.ok) {
        updateLinks((current) => current.filter((l) => linkKey(l) !== linkKey(link)));
        setLinkError(result.error.message);
        return;
      }
      changedRef.current = true;
    },
    [updateLinks],
  );

  const persistRemove = useCallback(
    async (link: NoteLinkChip, index: number) => {
      const id = idRef.current;
      if (!id) return;
      const result = await run(
        () => actionsRef.current.removeLink({ noteId: id, target: toTarget(link) }),
        "Couldn't remove the link. Check your connection.",
      );
      if (!result.ok) {
        updateLinks((current) => {
          if (current.some((l) => linkKey(l) === linkKey(link))) return current;
          const copy = [...current];
          copy.splice(Math.min(index, copy.length), 0, link);
          return copy;
        });
        setLinkError(result.error.message);
        return;
      }
      changedRef.current = true;
    },
    [updateLinks],
  );

  // Notes, Home and Subjects show this note too. Refresh them once the student has left the editor
  // and the last save is through; doing it while typing would rebuild this page.
  const refreshIfLeft = useCallback(() => {
    if (mountedRef.current || !changedRef.current || savingRef.current || dirtyRef.current) return;
    changedRef.current = false;
    router.refresh();
  }, [router]);

  const saveLocally = useCallback(
    async (effectiveId: string, t: string, b: string) => {
      if (!studentId) {
        onUnsavedText?.(isNewRef.current);
        setSave({ kind: "error", message: "Couldn't save offline without an active session." });
        return;
      }
      try {
        await putOfflineNote({
          studentId,
          noteId: effectiveId,
          isNew: isNewRef.current,
          title: t,
          contentMd: b,
          baseUpdatedAt: baseUpdatedAtRef.current,
          pendingLinks: isNewRef.current ? linksRef.current.map(toTarget) : [],
          queuedAt: Date.now(),
          lastError: null,
        });
        onUnsavedText?.(false);
        if (mountedRef.current) {
          setSave({ kind: "local" });
        }
      } catch {
        onUnsavedText?.(isNewRef.current);
        if (mountedRef.current) {
          dirtyRef.current = true;
          setSave({ kind: "error", message: "Couldn't save on this device." });
        }
      }
    },
    [onUnsavedText, studentId],
  );

  const flush = useCallback(async (): Promise<void> => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (savingRef.current) return;
    const initialDraft = draftRef.current;
    if (!idRef.current && isNewRef.current && !initialDraft.title.trim() && !initialDraft.body.trim()) {
      dirtyRef.current = false;
      return;
    }

    const effectiveId = getEffectiveId();
    savingRef.current = true;

    let outcome = "skipped" as "saved" | "local" | "error" | "skipped";
    let rateLimitWaitMs: number | null = null;

    try {
      await withNoteLock(effectiveId, async () => {
        const { title: t, body: b } = draftRef.current;
        if (!idRef.current && isNewRef.current && !t.trim() && !b.trim()) {
          dirtyRef.current = false;
          outcome = "skipped";
          return;
        }

        if (studentId) {
          const queued = await getOfflineNote(studentId, effectiveId);
          if (
            queued &&
            !queued.isNew &&
            queued.baseUpdatedAt &&
            (isNewRef.current ||
              !baseUpdatedAtRef.current ||
              Date.parse(queued.baseUpdatedAt) > Date.parse(baseUpdatedAtRef.current))
          ) {
            isNewRef.current = false;
            idRef.current = queued.noteId;
            clientNoteIdRef.current = queued.noteId;
            baseUpdatedAtRef.current = queued.baseUpdatedAt;
            setNoteId(queued.noteId);
          }
        }

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          dirtyRef.current = false;
          await saveLocally(effectiveId, t, b);
          outcome = "local";
          return;
        }

        dirtyRef.current = false;
        setSave({ kind: "saving" });
        const wasNew = isNewRef.current;
        const sentLinks = wasNew ? linksRef.current : [];
        const baseUpdatedAt = baseUpdatedAtRef.current;

        const result = await run(
          () =>
            actionsRef.current.save({
              id: effectiveId,
              isNew: wasNew,
              title: t,
              contentMd: b,
              pendingLinks: sentLinks.map(toTarget),
              baseUpdatedAt,
            }),
          "Couldn't save. Check your connection.",
        );

        if (!result.ok) {
          if (result.error.code === "network") {
            await saveLocally(effectiveId, t, b);
            outcome = "local";
            return;
          }

          dirtyRef.current = true;
          outcome = "error";
          onUnsavedText?.(wasNew);
          setSave({ kind: "error", message: result.error.message });

          if (result.error.code === "RATE_LIMITED") {
            rateLimitWaitMs = Math.max(1, result.error.retryAfterSeconds ?? 5) * 1000;
          }
          return;
        }

        if (studentId) {
          await removeOfflineNote(offlineEntryKey(studentId, effectiveId)).catch(() => {});
        }

        changedRef.current = true;
        onUnsavedText?.(false);
        isNewRef.current = false;
        idRef.current = result.data.id;
        clientNoteIdRef.current = result.data.id;
        baseUpdatedAtRef.current = result.data.updatedAt;
        setNoteId(result.data.id);

        if (result.data.conflictCopy) {
          switchToCopy(result.data.conflictCopy, result.data.id);
        }

        if (wasNew) {
          if (mountedRef.current) showAddress(result.data.id);
          const sent = new Set(sentLinks.map(linkKey));
          const now = new Set(linksRef.current.map(linkKey));
          linksRef.current.forEach((link) => {
            if (!sent.has(linkKey(link))) void persistAdd(link);
          });
          sentLinks.forEach((link, index) => {
            if (!now.has(linkKey(link))) void persistRemove(link, index);
          });
        }

        outcome = "saved";
      });
    } finally {
      savingRef.current = false;
    }

    if (rateLimitWaitMs !== null && mountedRef.current) {
      retryTimerRef.current = setTimeout(() => {
        if (mountedRef.current) void flushRef.current();
      }, rateLimitWaitMs);
      return;
    }

    if (outcome === "saved") {
      if (dirtyRef.current) {
        setSave({ kind: "saving" });
        if (!timerRef.current) void flushRef.current();
      } else {
        setSave({ kind: "saved" });
      }
    }
    refreshIfLeft();
  }, [
    getEffectiveId,
    onUnsavedText,
    persistAdd,
    persistRemove,
    refreshIfLeft,
    saveLocally,
    showAddress,
    studentId,
    switchToCopy,
  ]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [flush]);

  useEffect(() => {
    mountedRef.current = true;
    const onHide = () => {
      if (document.visibilityState === "hidden" && timerRef.current) void flush();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current || savingRef.current) e.preventDefault();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timerRef.current) void flush();
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      refreshIfLeft();
    };
  }, [flush, refreshIfLeft]);

  function changeTitle(value: string) {
    setTitle(value);
    draftRef.current = { ...draftRef.current, title: value };
    scheduleSave();
  }

  function changeBody(value: string) {
    setBody(value);
    draftRef.current = { ...draftRef.current, body: value };
    scheduleSave();
  }

  function applyInlineFormat(prefix: string, suffix: string, fallback: string) {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end);

    if (
      selected &&
      start >= prefix.length &&
      body.slice(start - prefix.length, start) === prefix &&
      body.slice(end, end + suffix.length) === suffix
    ) {
      const next = body.slice(0, start - prefix.length) + selected + body.slice(end + suffix.length);
      changeBody(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start - prefix.length, end - prefix.length);
      });
      return;
    }

    const inner = selected || fallback;
    const next = body.slice(0, start) + prefix + inner + suffix + body.slice(end);
    changeBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + inner.length);
    });
  }

  function applyLinePrefix(prefix: string) {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const lineStart = body.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    const lineEndIdx = body.indexOf("\n", end);
    const lineEnd = lineEndIdx === -1 ? body.length : lineEndIdx;
    const block = body.slice(lineStart, lineEnd);
    const lines = block.split("\n");

    const allPrefixed = prefix !== "" && lines.every((l) => l.startsWith(prefix));
    const transformed = lines
      .map((line) => {
        if (allPrefixed) return line.slice(prefix.length);
        const stripped = line.replace(/^(#{1,2}\s+|[-*]\s+)/, "");
        return prefix + stripped;
      })
      .join("\n");

    const next = body.slice(0, lineStart) + transformed + body.slice(lineEnd);
    changeBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(lineStart, lineStart + transformed.length);
    });
  }

  function jumpToHeading(heading: TocHeading) {
    if (mode === "preview" || mode === "split") {
      const target = document.getElementById(`heading-${heading.blockIndex}`);
      if (target) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        return;
      }
    }
    const el = bodyRef.current;
    if (!el) return;
    const lines = body.replace(/\r\n?/g, "\n").split("\n");
    let offset = 0;
    for (let i = 0; i < heading.lineIndex && i < lines.length; i += 1) {
      offset += (lines[i]?.length ?? 0) + 1;
    }
    el.focus();
    el.setSelectionRange(offset, offset + (lines[heading.lineIndex]?.length ?? 0));
  }

  function onBodyKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === "b") {
      e.preventDefault();
      applyInlineFormat("**", "**", "bold");
    } else if (key === "i") {
      e.preventDefault();
      applyInlineFormat("*", "*", "italic");
    } else if (key === "e") {
      e.preventDefault();
      applyInlineFormat("`", "`", "code");
    } else if (key === "k") {
      e.preventDefault();
      applyInlineFormat("[[", "]]", "Note title");
    } else if (key === "s") {
      e.preventDefault();
      void flush();
    }
  }

  function closePicker() {
    setPickerOpen(false);
    addRef.current?.focus();
  }

  function pick(link: NoteLinkChip) {
    if (!online) return;
    setLinkError(null);
    updateLinks((current) => [...current, link]);
    setPoppedKey(linkKey(link));
    closePicker();
    if (idRef.current) void persistAdd(link);
  }

  function remove(link: NoteLinkChip) {
    if (!online) return;
    setLinkError(null);
    const index = linksRef.current.findIndex((l) => linkKey(l) === linkKey(link));
    updateLinks((current) => current.filter((l) => linkKey(l) !== linkKey(link)));
    if (idRef.current) void persistRemove(link, index);
  }

  function openDeleteConfirm(trigger: HTMLButtonElement | null) {
    if (!online) return;
    deleteReturnRef.current = trigger;
    setDeleteState({ busy: false, error: null });
    setConfirmDelete(true);
    requestAnimationFrame(() => {
      cancelDeleteRef.current?.scrollIntoView({ block: "center" });
      cancelDeleteRef.current?.focus();
    });
  }

  function closeDeleteConfirm() {
    setConfirmDelete(false);
    requestAnimationFrame(() => {
      deleteReturnRef.current?.focus();
    });
  }

  // On phones the box opens at the end of the page, where the menu pill would cover it.
  useEffect(() => {
    if (confirmDelete) deleteBoxRef.current?.scrollIntoView({ block: "nearest" });
  }, [confirmDelete]);

  async function confirmDeleteNote() {
    const id = idRef.current;
    if (!id || !online) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    dirtyRef.current = false;
    setDeleteState({ busy: true, error: null });
    const result = await run(
      () => actionsRef.current.deleteNote({ id }),
      "Couldn't delete the note. Check your connection.",
    );
    if (!result.ok) {
      setDeleteState({ busy: false, error: result.error.message });
      return;
    }
    changedRef.current = true;
    router.replace("/notes");
  }

  const linked = useMemo(() => new Set(links.map(linkKey)), [links]);
  const options = useMemo(
    () =>
      note.linkOptions.filter(
        (o) => !linked.has(linkKey(o)) && !(o.kind === "note" && noteId !== null && o.noteId === noteId),
      ),
    [note.linkOptions, linked, noteId],
  );

  const resolveNote = useMemo(() => {
    const byTitle = new Map<string, string>();
    const add = (t: string, id: string) => byTitle.set(t.trim().toLocaleLowerCase(), `/notes/${id}`);
    for (const o of [...note.linkOptions, ...note.links]) {
      if (o.kind === "note") add(o.label, o.noteId);
    }
    for (const b of note.backlinks) add(b.title, b.noteId);
    return (t: string) => byTitle.get(t.trim().toLocaleLowerCase()) ?? null;
  }, [note.linkOptions, note.links, note.backlinks]);

  const headings = useMemo(() => extractHeadings(body), [body]);
  const words = useMemo(() => countWords(body), [body]);
  const readMins = Math.max(1, Math.ceil(words / 200));
  const showFormatting = mode === "write" || mode === "split";
  const showPicker = pickerOpen && online;

  return (
    <main className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen lg:px-8 xl:px-10">
      {/* Top Row: Back · Save Status · More */}
      <div style={step(0)} className="stagger flex animate-fade-up items-center justify-between gap-2.5">
        <Link
          href="/notes"
          aria-label="Back to notes"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-small font-bold text-ink transition-colors duration-fast hover:border-ink active:scale-95 lg:min-h-0 lg:h-10"
        >
          <BackIcon className="size-4" />
          <span className="hidden sm:inline">Your notes</span>
        </Link>

        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={cx(
              "size-2 flex-none rounded-full",
              save.kind === "error"
                ? "bg-missing"
                : save.kind === "saving" || save.kind === "local"
                  ? "bg-late"
                  : save.kind === "saved" || noteId !== null
                    ? "bg-lime"
                    : "bg-muted",
            )}
          />
          <span aria-live="polite" className="truncate font-mono text-label tracking-label text-muted uppercase">
            {statusLabel(save, noteId)}
          </span>
        </div>

        {noteId ? (
          <button
            ref={moreDeleteRef}
            type="button"
            disabled={!online}
            onClick={() => openDeleteConfirm(moreDeleteRef.current)}
            aria-label={online ? "More: delete note" : "Delete note unavailable offline"}
            title={!online ? "Deleting is available when online" : undefined}
            className="grid size-11 flex-none place-items-center rounded-full border border-line bg-surface text-ink transition-colors duration-fast hover:border-ink active:scale-90 disabled:pointer-events-none disabled:opacity-40 lg:size-10"
          >
            <MoreIcon className="size-5" />
          </button>
        ) : (
          <span aria-hidden="true" className="size-11 flex-none lg:size-10" />
        )}
      </div>

      {conflict ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-late bg-surface p-4"
        >
          <div className="grid min-w-0 gap-1">
            <b className="text-small font-bold text-ink">
              {conflict.originalId
                ? "A newer version was saved elsewhere."
                : "This note was deleted on another device."}
            </b>
            <p className="text-hint text-muted">
              You are now editing your own copy.
              {conflict.originalId ? (
                <>
                  {" "}
                  <Link
                    href={`/notes/${conflict.originalId}`}
                    className="font-bold text-ink underline underline-offset-2"
                  >
                    Open the other version
                  </Link>
                </>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss copy notice"
            onClick={() => setConflict(null)}
            className="grid size-11 flex-none place-items-center rounded-full text-muted hover:text-ink"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
      ) : null}

      {save.kind === "error" ? (
        <div role="alert" className="grid gap-2.5 rounded-md border border-missing bg-surface p-4">
          <b className="flex items-center gap-2 before:size-2 before:rounded-full before:bg-missing">
            Couldn&apos;t save
          </b>
          <p className="text-small text-muted">{save.message}</p>
          <button type="button" onClick={() => void flush()} className={`${inkButtonSm} justify-self-start`}>
            Retry
          </button>
        </div>
      ) : null}

      {/* 2-Column Desktop Studio: Wide Left-Center Document (Title + Links + Body) | Right Table of Contents */}
      <div className="grid flex-1 grid-cols-1 items-start gap-6 lg:grid-cols-editor lg:gap-8">
        {/* LEFT-CENTER: Elevated Document Sheet (Title + Links + Toolbar + Body) */}
        <section
          style={step(1)}
          aria-label="Note editor"
          className="stagger flex min-h-editor-sheet w-full min-w-0 animate-fade-up flex-col gap-4 rounded-md border border-line bg-surface p-5 md:rounded-lg md:p-8 xl:px-10 xl:py-9"
        >
          <textarea
            ref={titleRef}
            rows={1}
            value={title}
            onChange={(e) => changeTitle(e.target.value.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                setMode((cur) => (cur === "preview" ? "write" : cur));
                requestAnimationFrame(() => bodyRef.current?.focus());
              }
            }}
            placeholder="Untitled"
            aria-label="Note title"
            className="w-full min-w-0 resize-none overflow-hidden bg-transparent font-display text-note-title font-black tracking-display break-words text-ink outline-none placeholder:text-muted"
          />

          <div className="grid gap-2">
            <ul aria-label="Links" className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
              {links.map((link) => (
                <li key={linkKey(link)} className="max-w-full">
                  <LinkChip
                    link={link}
                    pop={linkKey(link) === poppedKey}
                    removeDisabled={!online}
                    onRemove={() => remove(link)}
                  />
                </li>
              ))}
              <li>
                <button
                  ref={addRef}
                  type="button"
                  disabled={!online}
                  aria-expanded={showPicker}
                  aria-controls={showPicker ? pickerId : undefined}
                  onClick={() => (showPicker ? closePicker() : setPickerOpen(true))}
                  className={cx(
                    chipBase,
                    "min-h-11 pr-3.5 transition-colors duration-fast disabled:pointer-events-none disabled:opacity-45 lg:min-h-0 lg:pr-2.5",
                    showPicker
                      ? "border-solid border-ink text-ink"
                      : "border-dashed border-line text-muted hover:border-ink hover:text-ink",
                  )}
                >
                  <PlusIcon className="size-3.5 flex-none lg:size-3" />
                  Link
                </button>
              </li>
            </ul>
            {!online ? (
              <p className="text-hint text-muted">Links are online-only.</p>
            ) : null}
            {linkError ? (
              <p role="alert" className="flex items-center gap-2 text-hint text-muted before:size-1.5 before:rounded-full before:bg-missing">
                {linkError}
              </p>
            ) : null}
          </div>

          {showPicker ? <LinkPicker id={pickerId} options={options} onPick={pick} onClose={closePicker} /> : null}

          {/* Toolbar Row: formatting buttons while editing (left) + Write / Split / Preview pill (right) */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-y border-line py-2">
            {showFormatting ? (
              <div
                role="toolbar"
                aria-label="Markdown formatting"
                className={cx("flex flex-wrap items-center gap-1", mode === "split" ? "hidden xl:flex" : "flex")}
              >
                <ToolbarButton label="H1" title="Heading 1" onClick={() => applyLinePrefix("# ")} />
                <ToolbarButton label="H2" title="Heading 2" onClick={() => applyLinePrefix("## ")} />
                <span aria-hidden="true" className="mx-1 h-4 w-px bg-line" />
                <ToolbarButton label="B" title="Bold (Ctrl+B)" bold onClick={() => applyInlineFormat("**", "**", "bold")} />
                <ToolbarButton label="I" title="Italic (Ctrl+I)" italic onClick={() => applyInlineFormat("*", "*", "italic")} />
                <ToolbarButton label="</>" title="Inline code (Ctrl+E)" mono onClick={() => applyInlineFormat("`", "`", "code")} />
                <span aria-hidden="true" className="mx-1 h-4 w-px bg-line" />
                <ToolbarButton label="• List" title="Bullet list" onClick={() => applyLinePrefix("- ")} />
                <ToolbarButton label="[[Link]]" title="Wiki link (Ctrl+K)" mono onClick={() => applyInlineFormat("[[", "]]", "Note title")} />
              </div>
            ) : (
              <span className="font-mono text-mono-xs tracking-label text-muted uppercase">Reading view</span>
            )}

            <div role="group" aria-label="Body view" className="ml-auto inline-flex rounded-pill border border-line bg-app p-0.75">
              <button
                type="button"
                aria-pressed={mode === "write"}
                onClick={() => setMode("write")}
                className={cx(
                  "min-h-11 rounded-pill px-3.5 text-toggle font-bold transition-colors duration-fast lg:min-h-0 lg:h-7 lg:px-3",
                  mode === "write" ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
                )}
              >
                Write
              </button>
              <button
                type="button"
                aria-pressed={mode === "split"}
                onClick={() => setMode("split")}
                className={cx(
                  "hidden min-h-11 rounded-pill px-3.5 text-toggle font-bold transition-colors duration-fast lg:min-h-0 lg:h-7 lg:px-3 xl:inline-flex xl:items-center",
                  mode === "split" ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
                )}
              >
                Split
              </button>
              <button
                type="button"
                aria-pressed={mode === "preview"}
                onClick={() => setMode("preview")}
                className={cx(
                  "min-h-11 rounded-pill px-3.5 text-toggle font-bold transition-colors duration-fast lg:min-h-0 lg:h-7 lg:px-3",
                  mode === "preview"
                    ? "bg-ink text-app"
                    : mode === "split"
                      ? "bg-ink text-app xl:bg-transparent xl:text-muted xl:hover:text-ink"
                      : "bg-transparent text-muted hover:text-ink",
                )}
              >
                Preview
              </button>
            </div>
          </div>

          {/* Note Description / Body */}
          {mode === "write" ? (
            <textarea
              ref={bodyRef}
              value={body}
              onChange={(e) => changeBody(e.target.value)}
              onKeyDown={onBodyKeyDown}
              placeholder={"Start writing…\n- bullets, **bold**, *italic*, # headings, [[Note title]]"}
              aria-label="Note body (Markdown)"
              className="min-h-96 w-full min-w-0 flex-1 resize-none overflow-hidden bg-transparent text-note-body leading-relaxed text-ink outline-none placeholder:text-muted"
            />
          ) : mode === "preview" ? (
            <div className="grid min-w-0 content-start gap-3 text-note-body break-words">
              <MarkdownPreview markdown={body} resolve={resolveNote} />
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 gap-6 xl:grid-cols-2 xl:gap-8">
              <textarea
                ref={bodyRef}
                value={body}
                onChange={(e) => changeBody(e.target.value)}
                onKeyDown={onBodyKeyDown}
                placeholder={"Start writing…\n# heading, **bold**, *italic*, `code`, [[Note title]]"}
                aria-label="Note body (Markdown)"
                className="hidden min-h-96 w-full resize-none overflow-hidden bg-transparent font-mono text-small leading-relaxed text-ink outline-none placeholder:text-muted xl:block"
              />
              <div className="grid min-w-0 content-start gap-3 text-note-body break-words xl:border-l xl:border-line xl:pl-8">
                <MarkdownPreview markdown={body} resolve={resolveNote} />
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN (Desktop): Table of Contents (sub-headings), Backlinks, Stats & Delete */}
        <aside
          style={step(2)}
          className="stagger hidden animate-fade-up flex-col gap-5 lg:sticky lg:top-6 lg:flex"
        >
          <nav aria-label="Table of contents" className="grid gap-2.5">
            <span className="font-mono text-mono-xs tracking-label text-muted uppercase">Table of contents</span>
            {headings.length > 0 ? (
              <ul className="grid gap-1 lg:gap-1.5">
                {headings.map((h) => (
                  <li key={`${h.blockIndex}-${h.lineIndex}`}>
                    <button
                      type="button"
                      onClick={() => jumpToHeading(h)}
                      className={cx(
                        "min-h-11 w-full truncate text-left text-excerpt underline decoration-line underline-offset-4 transition-colors duration-fast hover:text-ink hover:decoration-ink lg:min-h-0",
                        h.level === 1 ? "font-bold text-ink" : "pl-3.5 font-medium text-muted",
                      )}
                    >
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-hint text-muted">Add # or ## headings to see sub-headings here.</p>
            )}
          </nav>

          {note.backlinks.length > 0 ? (
            <section aria-label="Also linked from" className="grid gap-2 border-t border-line pt-4">
              <span className="font-mono text-mono-xs tracking-label text-muted uppercase">Also linked from</span>
              <ul className="grid gap-1">
                {note.backlinks.map((b) => (
                  <li key={b.noteId}>
                    <Link
                      href={`/notes/${b.noteId}`}
                      className="flex min-h-11 items-center gap-1.5 py-1 text-excerpt font-bold text-ink transition-colors duration-fast hover:text-muted lg:min-h-0 lg:py-0.5"
                    >
                      <LinkIcon className="size-3.5 flex-none text-muted" />
                      <span className="truncate">{b.title.trim() || "Untitled"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <div className="grid gap-1.5 border-t border-line pt-4 text-hint text-muted">
            <span>{`${words} ${words === 1 ? "word" : "words"} · ${readMins} min read`}</span>
            <span>Private to you.</span>
          </div>

          {noteId ? (
            <div className="grid gap-2 border-t border-line pt-4">
              {confirmDelete ? (
                <div role="alertdialog" aria-labelledby={`${pickerId}-del-d`} className="grid gap-2.5 rounded-md border border-missing bg-surface p-3.5">
                  <b id={`${pickerId}-del-d`} className="text-small font-bold text-ink">
                    Delete this note?
                  </b>
                  <p className="text-hint text-muted">This can&apos;t be undone.</p>
                  {deleteState.error ? <p className="text-hint text-missing">{deleteState.error}</p> : null}
                  <div className="flex gap-2">
                    <button
                      ref={cancelDeleteRef}
                      type="button"
                      disabled={deleteState.busy}
                      onClick={closeDeleteConfirm}
                      className={ghostButtonSm}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleteState.busy || !online}
                      onClick={() => void confirmDeleteNote()}
                      className={dangerButtonSm}
                    >
                      {deleteState.busy ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    ref={desktopDeleteRef}
                    type="button"
                    disabled={!online}
                    onClick={() => openDeleteConfirm(desktopDeleteRef.current)}
                    className={`${ghostButtonSm} w-full`}
                  >
                    Delete note
                  </button>
                  {!online ? (
                    <p className="text-hint text-muted">Deleting is available when online.</p>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
        </aside>
      </div>

      {/* Mobile Backlinks & Delete (< lg) */}
      {note.backlinks.length > 0 ? (
        <section aria-label="Also linked from" className="grid rounded-md bg-surface p-4 lg:hidden">
          <h2 className="pb-1.5 font-mono text-label tracking-label text-muted uppercase">Also linked from</h2>
          <ul className="grid">
            {note.backlinks.map((b) => (
              <li key={b.noteId}>
                <Link href={`/notes/${b.noteId}`} className="flex min-h-11 items-center gap-2 border-t border-line py-2.25 text-backlink font-bold">
                  <LinkIcon className="size-3.5 flex-none text-muted" />
                  <span className="min-w-0 truncate">{b.title.trim() || "Untitled"}</span>
                  <span className="ml-auto font-mono text-mono-xs font-medium text-muted">note</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {noteId ? (
        <div className="mt-2 grid gap-2 lg:hidden">
          {confirmDelete ? (
            <div
              ref={deleteBoxRef}
              role="alertdialog"
              aria-label="Delete this note?"
              className="grid scroll-mb-28 gap-2.5 rounded-md border border-missing bg-app p-4"
            >
              <b className="flex items-center gap-2 before:size-2 before:rounded-full before:bg-missing">Delete this note?</b>
              <p className="text-small text-muted">This can&apos;t be undone. Its links go with it.</p>
              {deleteState.error ? <p className="text-small font-semibold text-ink">{deleteState.error}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={deleteState.busy} onClick={closeDeleteConfirm} className={ghostButtonSm}>
                  Cancel
                </button>
                <button type="button" disabled={deleteState.busy || !online} onClick={() => void confirmDeleteNote()} className={dangerButtonSm}>
                  {deleteState.busy ? "Deleting…" : "Delete note"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                ref={mobileDeleteRef}
                type="button"
                disabled={!online}
                onClick={() => openDeleteConfirm(mobileDeleteRef.current)}
                className={`${ghostButtonSm} justify-self-center`}
              >
                Delete note
              </button>
              {!online ? (
                <p className="text-center text-hint text-muted">Deleting is available when online.</p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </main>
  );
}

function ToolbarButton({
  label,
  title,
  bold,
  italic,
  mono,
  onClick,
}: {
  label: string;
  title: string;
  bold?: boolean;
  italic?: boolean;
  mono?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={cx(
        "inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-transparent px-2.5 text-hint text-muted transition-colors duration-fast hover:border-line hover:bg-app hover:text-ink active:scale-95 lg:min-h-0 lg:min-w-0 lg:h-7",
        bold ? "font-black" : "font-bold",
        italic && "italic",
        mono && "font-mono",
      )}
    >
      {label}
    </button>
  );
}

function statusLabel(save: SaveState, noteId: string | null): string {
  switch (save.kind) {
    case "saving":
      return "Saving…";
    case "saved":
      return "Saved";
    case "local":
      return "Saved on this device";
    case "error":
      return "Couldn't save";
    case "idle":
      return noteId ? "Saved" : "New note";
  }
}

// Loading state for /notes/[id] matching the 2-column desktop studio.
export function NoteEditorSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading your note"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen lg:px-8 xl:px-10"
    >
      <div className="flex items-center justify-between">
        <span className="skel h-11 w-28 rounded-full lg:h-10" />
        <span className="skel h-3 w-20 rounded-sm" />
        <span className="skel size-11 rounded-full lg:size-10" />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-editor lg:gap-8">
        <div className="grid min-h-editor-sheet content-start gap-4 rounded-md border border-line bg-surface p-6 md:rounded-lg md:p-8">
          <span className="skel h-10 w-2/3 rounded-sm" />
          <div className="flex gap-1.5">
            <span className="skel h-8 w-36 rounded-pill lg:h-6.5" />
            <span className="skel h-8 w-28 rounded-pill lg:h-6.5" />
          </div>
          <span className="skel h-4 w-full rounded-sm" />
          <span className="skel h-4 w-11/12 rounded-sm" />
          <span className="skel h-4 w-3/4 rounded-sm" />
        </div>
        <div className="hidden gap-2.5 lg:grid lg:content-start">
          <span className="skel h-3 w-28 rounded-sm" />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="skel h-4 w-full rounded-sm" />
          ))}
        </div>
      </div>
    </main>
  );
}
