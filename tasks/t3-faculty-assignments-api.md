---
branch: feat/t3-faculty-assignments-api
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: lib/db/queries/faculty/assignments.ts, lib/db/queries/faculty/assignments.test.ts, lib/actions/facultyAssignments.ts, lib/actions/facultyAssignments.test.ts
subagents: not-allowed
shell: no
---

# t3 — Faculty assignments and marking (server side)

## Goal
Queries and actions behind the Assignments, New/Edit assignment and Marking screens. No UI.

## Read first
`tasks/faculty-contract.md` (exact signatures; `lib/auth/faculty.ts`, `lib/db/queries/faculty/shared.ts`, `components/faculty/types.ts` and
the `facultyTeaching` table are being written by other workers right now: import them, don't create them), `AGENTS.md` §3–4 and §10,
`lib/db/schema/assignments.ts`, `lib/db/queries/assignments.ts`, `lib/push/reminders.ts`, `lib/actions/notes.ts` + `lib/actions/push.test.ts`
(style of actions and tests), `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md` and `revalidatePath.md`.

## Rules
- **Scope:** an assignment is visible to a teacher if they teach its subject in at least one of its divisions. Counts, roster and marking cover
  only divisions they teach. `canEdit` (edit/delete) needs all of its divisions.
- **Counts** use `takesSubject()` for the audience; a mark row of a student who no longer takes the subject is not counted.
- One query per section (list + aggregated counts in at most 3 queries total, run in parallel). No query inside a loop.
- `createAssignment`: Zod per contract limits; at least one division, no duplicates; teacher teaches the subject in **every** chosen division; unit belongs
  to the subject; due time (IST via `istToDate`) in the future; invalid calendar dates refused. Generate the id in code and insert assignment + divisions with one
  `db.batch`, so a failure leaves nothing behind. Then `after(() => notifyNewAssignment(id))` with its own try/catch that logs.
- `updateAssignment`: `canEdit`; due time may stay in the past if unchanged, a changed one must be in the future; lowering `maxMarks` below an existing mark, or
  removing it while marks exist → code `MARKS_ABOVE_MAX`, message says the highest mark given.
- `deleteAssignment`: `canEdit`; refuse with `HAS_MARKS` "Some students are already marked. Clear their marks first." Make the check part of the
  delete statement (delete … where not exists marks), so a mark saved at the same moment is never lost.
- `saveMarks`: 1–200 rows, no duplicate students; every student must be in the teacher's roster for this assignment, else refuse the whole call
  (`NOT_YOUR_CLASS`). `not_submitted` always stores marks null. Marks only when the assignment has `maxMarks`, 0–max. Empty remark → null. Upsert in ONE
  statement on (assignment_id, student_id) with `marked_by`, `marked_at = now()`; clears (status null) in one delete; both in one `db.batch`. Skip rows that did not
  change. `saved` = rows changed. Then in `after()`: `notifyStatusMarked` for students whose status or marks changed, in small parallel groups of 5, errors logged, never thrown.
- After writes: `revalidatePath` for `/assignments`, `/home`, `/faculty` (layout level) so both sides refresh.
- User-facing messages in plain English; details only in `console.error`. Never return raw errors.

## Tests (vitest, mock db/session like the existing tests; put pure rules in small exported non-action helpers in the queries file or test through the actions)
Refusals: no session, class not taught (create, mark, delete), one of two divisions not taught, student outside the roster, marks above max, marks without max,
past due date, HAS_MARKS, MARKS_ABOVE_MAX. Success: create for two divisions uses one batch; not_submitted drops marks; clear removes the row; a push failure
still returns ok. (`"use server"` files may export only async functions.)

## Done when
- [ ] Contract signatures exact; no `any`; no `db.transaction`; only files_allowed touched; REPORT.md; TASK COMPLETE.
