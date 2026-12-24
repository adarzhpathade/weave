---
branch: feat/ai6-materials-ui
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: app/(faculty)/faculty/materials/**, components/faculty/materials/**, components/faculty/shell/**, components/faculty/announcements/usePdfAttachment.ts, app/(app)/materials/**, components/materials/**, components/nav/sections.ts
subagents: not-allowed
shell: no
---

# ai6 — Materials screens (teacher and student) and both menus

**Teacher `/faculty/materials`** — copy the structure, density and panel behaviour of `components/faculty/announcements/**` and `components/faculty/assignments/AssignmentsListScreen.tsx` (read them completely).
- PageHead: eyebrow "Read by the AI tutor and quizzes", title "Materials", lime "Upload PDF". Filter chips by subject and status, search. Rows, hairlines, full width: class tags, title, unit, pages and size, date, status in words with a mark (Reading… / Ready / Can't read).
- Row click → right panel: facts, status message, "Open PDF" (new tab), Edit (title, unit, classes), "Try again" when `canRetry`, Delete with the existing `ConfirmDialog` ("Quizzes and scores stay").
- Upload → the same panel with a form: PDF first (title is filled from the file name and stays editable), subject, unit ("Whole subject" is the first option), classes of that subject (all picked by default). `usePdfAttachment` gets an optional parameter for the function that requests the upload URL; announcements keep working unchanged. Closing the panel while something is uploading or typed asks first, like the announcement composer does. `?new=1` opens it.
- While any row is processing, `router.refresh()` every 5 s, stop after 3 minutes, no refresh in a hidden tab. A line on top when `aiConfigured` is false: "AI isn't set up yet. Students can open your PDFs, the tutor can't read them."
- Empty state with the upload button; skeleton; `error.tsx` like announcements.

**Student `/materials`** — page like `/notes` in width and head: title "Materials", subject chips, search, list grouped by subject, hairline rows: unit, title, teacher, pages, date; the row opens the PDF in a new tab. Each subject heading has a quiet link "Ask the tutor" → `/tutor?subject=<id>`. Phone: single column, rows at least 44 px high. Empty: "No materials yet. PDFs your teachers share appear here." Skeleton and error state.

**Menus** — `components/faculty/shell/sections.ts`: new row "Materials" after Announce with "All materials" and "Upload PDF" (`?new=1`), section id, active state, pill label "Materials". `components/nav/sections.ts`: "Quizzes" → `/quizzes` and "AI tutor" → `/tutor` become real links, both paths belong to the Study section. Remove the "later" type only if nothing uses it. Make sure the teacher menu still fits at 1440×900 and 1280×720 without being cut off.

Read `AGENTS.md` and `tasks/ai-contract.md` completely first: its names, types, access rules and screen rules are binding. The foundation (`lib/ai/**`, tables, types) and quiz-aware progress are already in this branch: use them, do not change them. Other workers build the neighbouring parts right now; import what the contract names even if the file is not there yet.
