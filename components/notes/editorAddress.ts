export const NEW_NOTE_PATH = "/notes/new";
const NOTE_PATH = /^\/notes\/([^/]+)$/;

/**
 * - "ok": the editor holds the note the address names
 * - "start-empty": "New note" was opened again, so the previous note must not be reused
 * - "load-page": the address names another note than the one in the editor
 */
export type EditorFit = "ok" | "start-empty" | "load-page";

export function editorFitsAddress(
  pathname: string,
  heldNoteId: string | null,
  shownBefore: boolean,
): EditorFit {
  if (pathname === NEW_NOTE_PATH) return shownBefore ? "start-empty" : "ok";
  const addressId = NOTE_PATH.exec(pathname)?.[1];
  if (!addressId || addressId === heldNoteId) return "ok";
  return "load-page";
}
