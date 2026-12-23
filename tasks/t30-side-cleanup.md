---
branch: chore/t30-side-cleanup
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/ui/FacultyPage.tsx, components/faculty/ui/SaveBar.tsx, components/faculty/marking/MarkingScreen.tsx, components/faculty/marking/MarkingSide.tsx, components/faculty/assignments/AssignmentFormScreen.tsx, app/globals.css
subagents: not-allowed
shell: no
---

# t30 — Remove the old right column; three small fixes. Nothing else changes.

1. `ui/FacultyPage.tsx`: remove `side`, `sideLabel`, `sideFooter`, `sideBelow`, the `<aside>`, `data-side`, `group/page` and their comments. It becomes: full-width `<main>` with the current gutters and pill clearance, plus `saveBar`, `busy`, `label`, `className`, `children` as they are now. (Today still passes `side` in your copy; another task removes it. Do not touch Today.)
2. `app/globals.css`, faculty block: add
   `@utility right-side-panel { right: calc(var(--w-side-panel) + 2 * var(--s-dock)); }`
   and use `xl:right-side-panel` instead of `xl:right-sidebar` in `SaveBar.tsx` (`besidePanel`) and in the "Saved" notice in `MarkingScreen.tsx`. Then delete the sidebar tokens and utilities nobody uses any more (`--w-sidebar`, `w-sidebar`, `right-sidebar`, `pr-sidebar`, ...): search the whole repo for each name first and keep any that is still used outside `components/faculty/today/`. Update the block's comment. Remove the `group-data-side` classes from `SaveBar.tsx`.
3. `AssignmentFormScreen.tsx`: the "Preview" button is styled like a status chip (dot, mono, uppercase). Make it a normal outline button, same height and font as "Cancel", label "Preview", no dot. Keep `data-panel-trigger` and the aria attributes.
4. `MarkingSide.tsx`: the "Keys" heading is an `h2` inside the panel; make it `h3` with the same look as "Instructions". Fix comments that still speak of a sidebar.

Tokens only, no `any`. Finish with REPORT.md, then print TASK COMPLETE.
