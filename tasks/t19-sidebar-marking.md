---
branch: feat/t19-sidebar-marking
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/marking/MarkingScreen.tsx, components/faculty/marking/MarkingSide.tsx, components/faculty/marking/MarkingRow.tsx, components/faculty/marking/MarkingSkeleton.tsx
subagents: not-allowed
shell: no
---

# t19 — Marking: full width + sidebar info

Read `tasks/faculty-sidebar.md` first (contract and rules), then `components/faculty/ui/FacultyPage.tsx` and the files you own.

- `side` ("Marking summary") at `xl`: papers left, `MarkBar`, average, Keys, Instructions, exactly the look it has now. `sideFooter`: "Mark the other N as submitted" (hidden when nothing is left), shown only at `xl`.
- Below `xl` keep what is there now: compact summary (number, bar, fill button) above the Find box; average, keys and instructions after the table. Blocks that differ between the two layouts use `xl:hidden` / `hidden xl:grid` so a button or number is never reachable twice.
- Main: Find box, chips and table over the full width. The remark column takes the extra space; header cells stay exactly above their columns. At 1440 px every student is ONE line; at 1280 px too if it fits.
- Keyboard behaviour, focus return, saving and unsaved-change protection do not change. Skeleton: same shape.

Finish with REPORT.md, then print TASK COMPLETE.
