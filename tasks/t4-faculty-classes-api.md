---
branch: feat/t4-faculty-classes-api
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: lib/db/queries/faculty/classes.ts, lib/db/queries/faculty/classes.test.ts, lib/db/queries/faculty/today.ts, lib/db/queries/faculty/announcements.ts, lib/actions/facultyAnnouncements.ts, lib/actions/facultyAnnouncements.test.ts, lib/push/announcements.ts, lib/push/announcements.test.ts, lib/progress/class.ts, lib/progress/class.test.ts
subagents: not-allowed
shell: no
---

# t4 — Class progress, Today and announcements (server side)

## Goal
Queries and actions behind Today, Classes, Class detail and Announcements. No UI.

## Read first
`tasks/faculty-contract.md` (exact signatures; `lib/auth/faculty.ts`, `lib/db/queries/faculty/shared.ts`, `lib/db/queries/faculty/assignments.ts`,
`components/faculty/types.ts` and the `facultyTeaching` table are being written by other workers right now: import them, don't create them),
`AGENTS.md` §3–4 (progress formula, note privacy) and §10, `lib/progress/index.ts` + test, `lib/db/queries/subjects.ts`, `lib/db/queries/notifications.ts`,
`lib/push/reminders.ts`, `lib/push/send.ts`, `lib/db/queries/push.ts`, `lib/actions/push.test.ts`.

## Rules
- **Class maths** lives in `lib/progress/class.ts` (pure, tested), built on the existing functions of `lib/progress`: input = units with topic ids, student ids,
  and the set of covered (student, topic) pairs; output = averagePercent, bands (count of students per band), unit averages, topic coveredPercent. A student
  without a login or notes counts as 0%. No students → zeros, never NaN.
- **Privacy:** SQL may only select (student id, topic id) coverage pairs from `note_links`/`notes`, grouped. Never select note titles, content or note ids. The returned
  objects contain no per-student progress (the roster has assignment counts only).
- `getFacultyClasses`: all classes in a fixed number of queries (≤ 5, parallel), never one per class. Order as in `f.teaching`.
- `getFacultyClassDetail`: null when not `canTeach` or ids are not UUIDs. `assignments` = rows of `getFacultyAssignments(f)` for this subject and division, with counts
  limited to this division if the row spans more than one: compute the counts for this division in this file's query instead of reusing wrong totals.
  Roster per contract, students from `takesSubject()`.
- `getFacultyToday`: compose from `getFacultyAssignments`, `getFacultyClasses` and the latest own announcement, in parallel. 7-day window from now.
- `getFacultyAnnouncements`: own rows (`author_user_id`), `audienceCount` = active students of that division (who take the subject when set), `readCount` = reads by
  those students only. `fileName` = last path segment of `file_key`.
- `createAnnouncement`: Zod per contract; teaches the subject in every division; no duplicate divisions; ONE insert with one row per division; then
  `after(() => notifyAnnouncement(ids))` (see `node_modules/next/dist/docs/.../after.md`) with its own try/catch. `revalidatePath` for `/home` and `/faculty` (layout level).
- `deleteAnnouncement`: own rows only (`where id and author`), else code `NOT_FOUND`.
- `lib/push/announcements.ts`: `notifyAnnouncement(ids: string[])`: recipients = active students of the division who take the subject and have a push
  subscription (one query); payload title "CN · Class test moved", body = first ~120 characters, url `/home`, tag `announcement-<id>`; send in parallel groups of 5 with `sendPushToStudent`;
  log failures, never throw. There is no announcement switch in the student's settings yet: note it under Assumptions.

## Tests
Class maths (empty class, one student, all bands, rounding), action refusals (no session, class not taught, one of two divisions not taught, bad kind, short title),
delete only own, push failure still ok, and a test that the class detail result has no key containing "note".

## Done when
- [ ] Contract signatures exact; no `any`; no N+1; only files_allowed touched; REPORT.md; TASK COMPLETE.
