# Fix: New note overwrote the previous note
- Date / tool + model / branch: 2026-12-26 / Claude Code (Opus 5.6) / `fix/new-note-overwrite`

## What changed
- `components/notes/NoteEditorSlot.tsx`: new wrapper around the editor. The editor on screen always belongs to the address.
- `components/notes/editorAddress.ts` (+ test): the rule behind it as a small pure function.
- `app/(app)/notes/new/page.tsx`, `app/(app)/notes/[noteId]/page.tsx`: use the wrapper.
- `components/notes/NoteEditorScreen.tsx`: tells the wrapper about its note id and about text that could not be saved; refreshes the lists once when the student leaves the editor.
- `lib/actions/notes.ts`: no `revalidatePath`. It rebuilt the open page after every auto-save.

## Design decisions
- None. The look does not change.

## Assumptions
- Next keeps left pages alive (`cacheComponents`) and shows them again for the same route.
- When the first save of a new note failed, "New note" keeps showing that text, because it exists only in the open editor.

## Not done / follow-ups
- Teacher forms have a milder form of the same problem (discarded text returns). Fixed on `feat/ai`.
