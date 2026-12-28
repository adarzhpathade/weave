"use client";

import { usePathname } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState, type JSX } from "react";
import { NoteEditorScreen } from "./NoteEditorScreen";
import { OFFLINE_DRAFT_SESSION_KEY } from "@/lib/offline/cache";
import { editorFitsAddress, NEW_NOTE_PATH } from "./editorAddress";
import type { NoteEditorActions, NoteEditorData } from "./types";

/** The unsynced note the student picked on the Notes page (`NotesScreen` puts its id here). */
function takePickedDraft(): string | null {
  try {
    const id = window.sessionStorage.getItem(OFFLINE_DRAFT_SESSION_KEY);
    // Later, not now: React runs effects twice in development.
    if (id) setTimeout(() => window.sessionStorage.removeItem(OFFLINE_DRAFT_SESSION_KEY), 0);
    return id;
  } catch {
    return null;
  }
}

/**
 * Makes sure the editor on screen belongs to the address. Next keeps a page alive after the student
 * leaves it and shows the same one again, and the editor changes its own address (first save, copy
 * after a conflict). Without this check, a second "New note" would open the previous note and
 * overwrite it.
 */
export function NoteEditorSlot({
  note,
  studentId,
  actions,
}: {
  note: NoteEditorData;
  studentId?: string;
  actions: NoteEditorActions;
}): JSX.Element {
  const pathname = usePathname();
  const [round, setRound] = useState(0);
  const [draftId, setDraftId] = useState<string | null>(null);
  const shownBeforeRef = useRef(false);
  const heldIdRef = useRef<string | null>(note.id);
  const unsavedRef = useRef(false);
  const onAddressChange = useCallback((noteId: string) => {
    heldIdRef.current = noteId;
  }, []);
  const onUnsavedText = useCallback((unsaved: boolean) => {
    unsavedRef.current = unsaved;
  }, []);

  useLayoutEffect(() => {
    const fit = editorFitsAddress(pathname, {
      heldNoteId: heldIdRef.current,
      shownBefore: shownBeforeRef.current,
      unsavedText: unsavedRef.current,
    });
    // Read here, not in the editor: a kept-alive old editor would take the id first.
    const picked = pathname === NEW_NOTE_PATH ? takePickedDraft() : null;
    if (fit === "start-empty" || picked) {
      heldIdRef.current = null;
      unsavedRef.current = false;
      setDraftId(picked);
      setRound((current) => current + 1);
    } else if (fit === "load-page") {
      window.location.replace(pathname);
    }
    return () => {
      shownBeforeRef.current = true;
    };
  }, [pathname]);

  // A preset topic ("write a note for this topic") belongs to one visit as well.
  const preset =
    note.id === null
      ? note.links.map((link) => (link.kind === "topic" ? link.topicId : link.noteId)).join(":")
      : "";

  return (
    <NoteEditorScreen
      key={`${round}:${preset}`}
      note={note}
      studentId={studentId}
      actions={actions}
      draftId={draftId}
      onAddressChange={onAddressChange}
      onUnsavedText={onUnsavedText}
    />
  );
}
