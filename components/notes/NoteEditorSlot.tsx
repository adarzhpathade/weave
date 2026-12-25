"use client";

import { usePathname } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState, type JSX } from "react";
import { NoteEditorScreen } from "./NoteEditorScreen";
import { editorFitsAddress } from "./editorAddress";
import type { NoteEditorActions, NoteEditorData } from "./types";

/**
 * Makes sure the editor on screen belongs to the address. Next keeps a page alive after the student
 * leaves it and shows the same one again, and the first save of a new note puts its id in the
 * address. Without this check, a second "New note" would open the previous note and overwrite it.
 */
export function NoteEditorSlot({
  note,
  actions,
}: {
  note: NoteEditorData;
  actions: NoteEditorActions;
}): JSX.Element {
  const pathname = usePathname();
  const [round, setRound] = useState(0);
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
    if (fit === "start-empty") {
      heldIdRef.current = null;
      unsavedRef.current = false;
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
      actions={actions}
      onAddressChange={onAddressChange}
      onUnsavedText={onUnsavedText}
    />
  );
}
