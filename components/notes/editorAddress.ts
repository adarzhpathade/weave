export const NEW_NOTE_PATH = "/notes/new";
const NOTE_PATH = /^\/notes\/([^/]+)$/;

/**
 * - "ok": the editor holds the note the address names
 * - "start-empty": "New note" was opened again, so the previous note must not be reused
 * - "load-page": the address names another note than the one in the editor
 */
export type EditorFit = "ok" | "start-empty" | "load-page";

export type EditorState = {
  /** Id of the stored note in the editor, or null when nothing was stored yet. */
  heldNoteId: string | null;
  /** The page was already on screen before and is shown again. */
  shownBefore: boolean;
  /** The first save failed, so the text exists only in the editor. */
  unsavedText: boolean;
};

export function editorFitsAddress(pathname: string, state: EditorState): EditorFit {
  if (pathname === NEW_NOTE_PATH) {
    if (!state.shownBefore) return "ok";
    return state.heldNoteId === null && state.unsavedText ? "ok" : "start-empty";
  }
  const addressId = NOTE_PATH.exec(pathname)?.[1];
  if (!addressId || addressId === state.heldNoteId) return "ok";
  return "load-page";
}
