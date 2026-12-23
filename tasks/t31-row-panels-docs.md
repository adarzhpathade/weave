---
branch: docs/t31-row-panels
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: AGENTS.md, NOTES.md, docs/design_system.md, docs/changes/2026-12-23-faculty-app.md, tasks/faculty-sidebar.md
subagents: not-allowed
shell: no
---

# t31 — Docs: the teacher app has no sidebar any more (facts only, simple English)

New rule, user decision of 2026-12-23: the teacher app uses the same floating pill and expanding menu as the student app at every width. Pages use the full width, without a fixed column. Clicking a row slides out a floating panel from the right (`components/faculty/ui/SidePanel.tsx`, 420 px, 12 px from the edges, not modal from 768 px, modal below) with that row's info and actions. Esc, the close button or a click outside closes it.

1. `AGENTS.md`: every place that describes the teacher right sidebar (§3 tree, §5 navigation, §14) → the new rule. "No sidebar" applies to both apps again. Change nothing else.
2. `NOTES.md`: do not delete old lines. Add one line dated 2026-12-23 that says the right-sidebar decision is replaced by this rule, and why (user decision: keep the expanding nav, show details only when a row is clicked).
3. `docs/design_system.md`: replace the sidebar description with the panel (size, position, motion = the nav's duration and easing, content fades when another row is picked, footer holds the main action).
4. `docs/changes/2026-12-23-faculty-app.md`: update "What changed" and "Design decisions" to the current state. Read the files first. New: `ui/SidePanel.tsx`, `assignments/AssignmentPanel.tsx`, `marking/StudentPanel.tsx`, `announcements/AnnouncementPanel.tsx`, `announcements/AnnouncementScope.tsx`, `classes/{ClassPanel,StudentWorkPanel,ClassBandBars,LeastCoveredTopic}.tsx`. Gone: `shell/FacultySidebarNav.tsx`, `assignments/AssignmentsListSide.tsx`, `classes/ClassDetailSide.tsx`, `announcements/AnnouncementComposerSheet.tsx`, and `FacultyPage`'s `side*` props. New data: `description`, `averageMarks`, `marksCount` on assignments; `bands`, `lowestTopic` on class cards; `work` on the class roster. Today also uses the panels.
5. `tasks/faculty-sidebar.md`: put one line at the top: "Replaced on 2026-12-23 by the row panels (see docs/design_system.md). Kept for history."

Finish with REPORT.md, then print TASK COMPLETE.
