---
branch: feat/t21-sidebar-polish
base: feat/faculty-app
model: claude-haiku-5-5
files_allowed: components/faculty/shell/FacultyShell.tsx, components/faculty/announcements/AnnouncementComposer.tsx, components/faculty/assignments/AssignmentsListScreen.tsx, components/faculty/assignments/AssignmentsListSkeleton.tsx
subagents: not-allowed
shell: no
---

# t21 — Three small fixes after review. Change nothing else.

1. `components/faculty/shell/FacultyShell.tsx`: in the effect that closes the menu when the window grows past `xl`, delete the block `if (media.matches) { setMenuOpen(false); return; }`
   (ESLint `react-hooks/set-state-in-effect`; the menu button is not visible at `xl`, so the menu can't open there). Keep the `change` listener and its cleanup.
2. `components/faculty/announcements/AnnouncementComposer.tsx`: when `embedded` is false the composer now sits first in the sidebar, right under the navigation's hairline, so its own `border-t border-line pt-6` draws a second line. Remove those classes in both places (the empty state wrapper and the `<form>`).
3. `components/faculty/assignments/AssignmentsListScreen.tsx`: `COL_CLASS` from `2xl:w-44` to `2xl:w-60`, so "OS CSIT-1 CSIT-2" stays on one line on wide screens. Same change for the class column in `AssignmentsListSkeleton.tsx`.

Finish with REPORT.md, then print TASK COMPLETE.
