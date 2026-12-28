# Integration of AI, admin and student finish, plus note fixes
- Date / tool + model / branch: 2026-12-26 / Claude Code (Opus 5.6) / `feat/ai`

## What changed
- Merged into `feat/ai`: `feat/ai9-docs`, `feat/g1b-graph-canvas`, `feat/w1-admin`, `feat/w2-student-finish`.
- `components/notes/NoteEditorSlot.tsx`, `components/notes/editorAddress.ts` (+ test): the editor on screen always belongs to the address. A second "New note" used to open the previous note again and overwrite it.
- `lib/actions/notes.ts`: no `revalidatePath`. Every auto-save rebuilt the open page, and a new note jumped from writing to reading view after its second save.
- `components/notes/NoteEditorScreen.tsx`: refreshes the lists once when the editor is left; goes on with the copy after a conflict; the delete box on phones opens clear of the menu pill.
- `components/ui/FreshOnReturn.tsx`: form pages (new and edit assignment, marking, admin students, teachers, syllabus, classes) start fresh when opened again, so discarded or old values do not return.
- `lib/offline/sync.ts`: text typed while a conflicting send is running keeps its old base, so it can never overwrite the newer version.
- `public/sw.js`, `components/pwa/OfflineNoteSync.tsx`: Home, Notes and Assignments are saved for offline use after sign-in (again when older than 12 hours).
- `components/notes/NoteEditorSlot.tsx`, `NoteEditorScreen.tsx`, `editorAddress.ts`: when the server refuses the first save of a new note, "New note" keeps that text (same rule as PR #35).
- `public/sw.js`: a page still loading while the student signs out is removed again after it is stored. Before, a copy of Home could stay on a shared device.
- `components/pwa/useSignOutFlow.ts`, `components/faculty/ui/useLeaveGuard.ts`: signing out with unsaved marks asks first again.
- `components/admin/syllabus/SyllabusPanel.tsx`: Enter in a unit or topic field runs that field's action.
- `lib/actions/adminSyllabus.ts`: a subject cannot be removed from a program while a teacher is assigned to it there.
- `lib/actions/adminCsvImport.ts`: the syllabus import reads only the subjects in the file.
- `app/api/cron/push-reminders/route.ts`: also deletes expired rate-limit rows.
- `e2e/*`: the teacher test ignores the hidden login page; the long student journey has 90 s.

## Design decisions
- No new tokens. Desktop screens compared pixel by pixel before and after the merge: Home, Subjects, Notes and the note page are identical; Profile has the new Change buttons and the Announcements switch.

## Assumptions
- Next keeps left pages alive (`cacheComponents`). New pages with a form need `FreshOnReturn`.

## Not done / follow-ups
- Real AI answers are not tested (no Groq or Gemini keys yet). Tests used a fake provider.
- Not tested: push on a real phone, install on iOS, k6 load test.
- Reading a notification while writing a new note still reloads that page into reading view (nothing is lost).
