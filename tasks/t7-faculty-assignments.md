---
branch: feat/t7-faculty-assignments
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/assignments/**, app/(faculty)/faculty/assignments/page.tsx, app/(faculty)/faculty/assignments/new/**, app/(faculty)/faculty/assignments/*/edit/**
subagents: not-allowed
shell: no
---

# t7 — Assignments: list, new, edit

## Goal
Find an assignment at a glance and set a new one in under a minute. Data: `lib/db/queries/faculty/assignments.ts`; actions: `lib/actions/facultyAssignments.ts`.
The marking screen `/faculty/assignments/[assignmentId]/page.tsx` belongs to another worker: link to it, do not create it. Edit route folder is `[assignmentId]/edit`.

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md` (desktop first: 1440x900 is what gets judged), `AGENTS.md` §5 §8 §10, every file in
`components/faculty/ui/`, `components/faculty/shell/` and `components/faculty/format.ts` (use these parts, never rebuild them), `components/faculty/types.ts`,
the query/action files named below, and the student components named in the design brief.
Also `components/assignments/AssignmentCard.tsx` and `components/assignments/types.ts` (used in the live preview).

## A. `/faculty/assignments` at 1440×900
- `PageHead`: label "SEMESTER 5", title "Assignments", action ink "New assignment".
- One filter row between hairlines (like Notes): left `FilterChips` All / To mark / Open / Done with counts; right class chips with the pastel dot ("CN", "OS") and a search field.
  Default filter is All. Filters live in the URL (`?state=&subject=&q=`) with `router.replace`, no scroll jump.
- A real table (`DataHead`/`DataRow`), grouped with small group headings in this order: **To mark** (oldest due first), **Open** (soonest first), **Done** (newest first).
  Columns: Class (ClassTags) · Assignment (title bold, unit muted under it) · Due ("Was due Tue, 22 Dec" / "Fri, 25 Dec, 5:00 pm" + "in 2 days") · Marked (MarkBar ~140px + "18 / 30") · action. To-mark rows show a lime
  "Mark" pill; other rows show the sliding arrow. The row opens the marking screen. A "⋯"-free secondary action: an "Edit" text button appears on hover and on focus when `canEdit` (always visible on touch).
- Empty: "No assignments yet." + New assignment. No match: "Nothing matches these filters." + "Clear filters".

## B. New (`/faculty/assignments/new`) and Edit at 1440×900
- `PageHead` with back: "New" ink + "assignment" grey (Edit: "Edit assignment"). Actions: ghost Cancel, lime "Post assignment" ("Save changes"). Ctrl/Cmd+Enter submits.
- Main column = the form, one hairline-separated block per question, label left (180px) and control right, so the eye runs down one line:
  1. **Class**: subject as pastel `ChoiceChips` (single), then the divisions she teaches for that subject as multi chips, all selected by default. Prefill from `?subject=&division=`. Edit: shown as read-only tags.
  2. **Title**: large borderless-feeling input (`text-title font-extrabold`), counter from 100 of 120.
  3. **Instructions**: textarea, 5 rows, grows, optional.
  4. **Unit**: list of the subject's units as radio rows (number + title) with "Whole subject" first; resets when the subject changes.
  5. **Due**: quick chips Tomorrow, In 3 days, In a week, plus native date and time inputs (default a week from today, 17:00, IST). Under it in words: "Friday, 25 December, 5:00 pm · in 2 days". Past → inline error.
  6. **Marks**: chips No marks, 10, 20, 50, Other (number input 1–100).
- **Side, sticky: "Students will see"**: the real `AssignmentCard` rendered live from the form (inert, `aria-hidden`), then hairline rows as in the student sheet (Subject, Unit, Given by, Max marks) and the instructions. Under it: "60 students
  get a notification." is NOT shown unless the number is known: say "CSIT-1 and CSIT-2 get a notification."
- Validation inline under each field on submit, focus moves to the first error; server errors show in an alert at the top of the form; the button shows a spinner and cannot double-submit; typed text is never lost on an error.
  Leaving with unsaved changes asks first (`beforeunload` + `ConfirmDialog` on Cancel/back).
- After posting: go to `/faculty/assignments`. Edit has a quiet "Delete assignment" at the end of the form → `ConfirmDialog` ("Delete this assignment? Students will no longer see it."); with marks the button is disabled with the reason beside it.

## Always
- Page file: sync default export, `metadata.title`, `<Suspense fallback={<…Skeleton />}>` around the async content, `getSessionFaculty()` → `redirect("/login?expired=1")`, `notFound()` for null data.
- Skeleton with the same layout, empty state, long text (60-character names, 120-character titles), 0 and 60 students.
- Works in light and dark (never assume white). No hex, no arbitrary values, no `any`, no new tokens (put a missing one under Requests), only files_allowed touched.
- Finish with REPORT.md, then print TASK COMPLETE.
