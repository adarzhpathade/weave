---
branch: feat/f2-faculty-assignments
base: origin/main   # start after f1 AND PR #17 (push reminders) are merged
owner: Aashi Sajjan
model: gemini (teammate, Antigravity IDE)
files_allowed: lib/actions/faculty.ts, lib/actions/faculty.test.ts, lib/db/queries/faculty.ts, lib/db/queries/index.ts, docs/changes/**, NOTES.md
subagents: not-allowed
shell: yes
---

# f2 — Faculty: assignments, marking and class progress (server side)

## Goal
A signed-in teacher can create, edit and delete assignments for the subjects/divisions they teach,
mark each student (Submitted / Late / Not submitted, optional marks and remark), and see class
progress **as totals only**. Students get pushes for new assignments and marks (helpers from PR #17).
**Backend only, no screens.** Semester 5, mock data.

## Contract (exact)
`lib/actions/faculty.ts` (`"use server"`), every action starts with `requireFaculty()` and checks `canTeach`:
```ts
createAssignment(input: { subjectId; divisionIds: string[]; unitId?: string; title; description?; dueAt: string /* ISO */; maxMarks?: number })
  : Promise<ActionResult<{ id: string }>>        // then call notifyNewAssignment(id)
updateAssignment(input: { id; title?; description?; dueAt?; maxMarks?: number | null; unitId?: string | null })
  : Promise<ActionResult<null>>
deleteAssignment(id: string): Promise<ActionResult<null>>   // refuse with code "HAS_MARKS" if any student is marked
markStudents(input: { assignmentId; marks: { studentId; status: "submitted" | "late" | "not_submitted"; marks?: number | null; remark?: string | null }[] })
  : Promise<ActionResult<{ saved: number }>>     // upsert; then notifyStatusMarked for each changed row
```
- Zod for every input: title 3–120 chars, description ≤ 2000, dueAt in the future on create, marks 0–maxMarks, remark ≤ 300.
- The teacher must teach the subject in **every** division they pick; students marked must belong to one of the assignment's divisions.
- Upserts with `onConflictDoUpdate` on the existing unique indexes. No `db.transaction` (neon-http). If a later step fails, return an error that says what was saved.
- After writes call `revalidatePath` for `/assignments` and `/home` (students see it).
- A push failing must **not** fail the action: log it server-side and still return ok (the mark is saved).

`lib/db/queries/faculty.ts` (add to f1's file):
```ts
getFacultyAssignments(userId): assignments the teacher created or teaches, with division codes and counts (marked / total)
getAssignmentRoster(userId, assignmentId): students of the assignment's divisions with current mark, marks, remark (sorted by enrollment no)
getClassProgress(userId, subjectId, divisionId): { students: number; averagePercent: number; bands: { not_started; low; in_progress; mastered } ; units: { unitId; title; averagePercent }[] }
```
- Class progress uses `lib/progress/` (the only place the formula lives). It returns **numbers only**:
  never note titles, note text, or which student wrote what (notes are private, AGENTS.md §4).
- One query per section, no query inside a per-student loop.

## Steps
1. Read `lib/push/reminders.ts` (from PR #17), `lib/db/queries/assignments.ts`, `lib/progress/index.ts`, `lib/db/queries/subjects.ts`.
2. Queries, then actions, following the contract.
3. Tests `lib/actions/faculty.test.ts`: Zod rules; `canTeach` refusal; delete refused with marks; progress result has no note fields.
4. Manual test on your branch with the demo teacher (f1): create an assignment for CSIT-2 CN, mark 3 students,
   then sign in as `demo.student@weave.test` and check the Assignments screen shows it.

## Done when
- [ ] typecheck, lint, test, build pass; no `any`; only `files_allowed` touched.
- [ ] A teacher cannot touch a subject/division they don't teach (tested).
- [ ] Class progress returns totals only.
