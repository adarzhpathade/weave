---
branch: feat/t8-faculty-marking
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/marking/**, app/(faculty)/faculty/assignments/*/page.tsx
subagents: not-allowed
shell: no
---

# t8 — Marking (`/faculty/assignments/[assignmentId]`): the signature screen

## Goal
Mark 60 paper submissions in a few minutes **without touching the mouse**. The insight: a pile of paper is never in roll-number order. So the screen is built around one box: type the last digits
on the paper, press one key for the status, type the marks, Enter, next paper. Data: `getMarkingData`; action: `saveMarks` (`lib/actions/facultyAssignments.ts`).
The folder name is `[assignmentId]`. The `edit` folder inside it belongs to another worker.

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md` (desktop first: 1440x900 is what gets judged), `AGENTS.md` §5 §8 §10, every file in
`components/faculty/ui/`, `components/faculty/shell/` and `components/faculty/format.ts` (use these parts, never rebuild them), `components/faculty/types.ts`,
the query/action files named below, and the student components named in the design brief.

## Layout at 1440×900
- `PageHead` with back (to `/faculty/assignments`): mono "OS · CSIT-1 + CSIT-2 · WAS DUE TUE, 22 DEC", title = assignment title at a compact size (`text-h2`, max 2 lines), action ghost "Edit" when `canEdit`.
- `grid-cols-faculty`.
- **Main**
  1. **Find box** (sticky under the top edge while the table scrolls, page background behind it): 56px high, full width, search icon, placeholder "Roll number or name", key hint "/". Focused on load on desktop.
     Typing filters the table live: digits match the END of the enrollment number first ("31" → …031), letters match any part of the name. The best match is the **active row**. Enter in the box moves to
     that row. No match: "No student matches “99”."
  2. Filter chips: All, Left, Submitted, Late, Not submitted with live counts; division chips when there is more than one division.
  3. **Table** (hairline rows, 60px, `grid-cols-marking` or a grid built from existing tokens): Student (name bold, enrollment no. mono with its last 3 digits in ink and the rest muted; division when mixed) · `StatusPicker` (full words) ·
     Marks (64px number input + "/ 20"; hidden column when no max marks; disabled and empty for Not submitted) · Remark (quiet input, placeholder "Add a remark"). Pickers and inputs line up in straight columns.
     The active row has `bg-surface` with rounded ends; an unsaved row has a small accent dot before the name (with sr-only "not saved").
- **Side, sticky**
  - Big number of papers left (`text-greet font-extrabold tabular-nums`) + "papers left" (0 → "All marked"), then `MarkBar` with legend, updating live as rows change.
  - Button (ghost, wide) "Mark the other 42 as submitted": fills status for every unmarked student in the current division filter, as an unsaved change that Discard can undo. Hidden at 0.
  - "Keys" list with `KeyHint`s: / find · ↑ ↓ move · S submitted · L late · N not submitted · 0–9 marks · Enter next paper · Ctrl S save.
  - Class average of the entered marks ("Average 14.2 / 20") when marks exist. Instructions of the assignment, collapsed to 3 lines.
- **SaveBar**: "12 changes not saved" · Discard · lime "Save marks". While saving, a spinner; after: "Saved. Students are notified." for 4 seconds. On failure the changes stay and the message says so with Try again.

## Behaviour (write the logic as a pure reducer in `components/faculty/marking/state.ts` with tests in `state.test.ts`)
- State = server rows + a draft map of changes; a draft equal to the server value disappears. Counts, bar, average and "left" come from server + draft.
- Keys work when focus is on a row or its status picker (never while typing in a text field, never with Ctrl/Alt/Meta, except Ctrl/Cmd+S everywhere with preventDefault):
  S / L / N set the status of the active row and, for S or L with max marks, move focus to its Marks input with the text selected; without max marks go to the next step directly. N clears the marks.
  A digit on a row with no status sets Submitted (Late is chosen by L) and starts the marks with that digit. ↑ ↓ move the active row and scroll it into view (block nearest).
- **Enter** in Marks, or on a row that has a status, finishes the paper: if the row was reached from the find box, clear the box and put focus back in it; otherwise go to the next unmarked row in the list. Esc returns to the find box.
- Marks: integers 0–max only; above max shows the field error "Max 20" and blocks saving, focus goes to the first error on save. No scroll-wheel changes on number inputs (use `inputMode="numeric"` text input).
- Save sends only changed rows (max 200 per call: split bigger sets, stop at the first failure and keep what was not saved as draft). After success merge into server rows, no page reload, no focus loss.
- Unsaved changes: `beforeunload` and `ConfirmDialog` on in-app back/Edit links.
- An assignment that is not due yet can still be marked (early papers): show the muted line "Not due until Fri, 25 Dec."
- Rendering 60 rows must stay instant while typing: memoised rows, no state in the parent that re-renders all rows on every keystroke.
- Phone: rows stack (name, picker, marks + remark), side content goes above the table without the Keys list. It only must not break.

Tests: suffix match ranking, draft disappears when reverted, fill-the-rest respects division filter and existing marks, N clears marks, digit on empty row, next-unmarked order, counts and average, above-max error.

## Always
- Page file: sync default export, `metadata.title`, `<Suspense fallback={<…Skeleton />}>` around the async content, `getSessionFaculty()` → `redirect("/login?expired=1")`, `notFound()` for null data.
- Skeleton with the same layout, empty state, long text (60-character names, 120-character titles), 0 and 60 students.
- Works in light and dark (never assume white). No hex, no arbitrary values, no `any`, no new tokens (put a missing one under Requests), only files_allowed touched.
- Finish with REPORT.md, then print TASK COMPLETE.
