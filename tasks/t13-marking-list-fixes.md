---
branch: feat/t13-marking-list-fixes
base: feat/faculty-app
model: gemini-4-neon-medium
files_allowed: components/faculty/marking/**, components/faculty/assignments/AssignmentsListScreen.tsx, app/(faculty)/faculty/assignments/*/error.tsx
subagents: not-allowed
shell: no
---

# t13 — Four defects found in review

1. **Roll search is too wide (failing test, the test is right).** `components/faculty/marking/state.ts` `rankStudentMatch`: a digits-only query of 1–3 digits
   must match only inside the LAST 3 characters of the enrollment number, never the shared prefix. Demo (seed) numbers look like `0827CI241001`, so typing `24`
   now lists the whole class. Keep the order: exact roll number, then suffix, then inside the last 3. A digits-only query longer than 3 keeps matching the whole number.
   Keep every existing test. Add one test: with rolls `0827CI241001`, `0827CI241024`, `0827CI241124`, the query `24` returns `...024`, `...124` and not `...001`.
2. **Column header not above its column.** `components/faculty/marking/MarkingScreen.tsx`: the head and each row are separate grids with `auto` columns, so
   "STATUS" sits at the right edge of the status picker instead of above its left edge. Give the Status header cell the same fixed width as the picker
   (the existing `w-status-picker` utility) and confirm Marks (`w-28`) matches the width of the marks cell in `MarkingRow.tsx`. No new tokens.
3. **Lint error** `react-hooks/immutability` in `components/faculty/assignments/AssignmentsListScreen.tsx` (~line 390): `staggerIndex += 1` runs inside a
   `.map` callback during render. Compute the row index without reassigning an outer variable (sum of the previous groups' lengths + the row's position). Same animation order.
4. **Error screen.** Create `app/(faculty)/faculty/assignments/[assignmentId]/error.tsx`, copying the pattern of
   `app/(faculty)/faculty/announcements/error.tsx`, title "Couldn't load this assignment".

Change nothing else. Finish with REPORT.md, then print TASK COMPLETE.
