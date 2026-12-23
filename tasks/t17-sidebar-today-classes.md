---
branch: feat/t17-sidebar-today-classes
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/today/**, components/faculty/classes/**, components/faculty/profile/**
subagents: not-allowed
shell: no
---

# t17 — Today, Classes, Class detail, Profile: full width + sidebar info

Read `tasks/faculty-sidebar.md` first (contract and rules; `FacultyPage` props are being built in t16 at the same time), then `tasks/faculty-design.md`, `components/faculty/marking/MarkingSide.tsx` (the look) and the files you own.

- **Today** — `side`: Classes tiles + Last announcement (as now). Main: greeting, hero and "Due this week" over the full width; the two header buttons stay top right of the content.
- **Classes** — `side` ("Classes summary"): big number of papers to mark over all classes ("papers to mark", or "All marked" when 0); then one row per class that has papers left (`ClassTag` + count, links to the class with `?tab=assignments`); then students and open assignments totals. Several divisions of one subject have different students, but the SAME division can
  take two subjects: count students once per division id. Main: cards fill the width (4 columns at `xl`, with 4 classes they fill the row exactly; use `minmax` auto-fit through existing utilities if possible, no arbitrary values).
- **Class detail** — `side` on all three tabs: the block "Where the class stands" with its bars and the privacy line, then "Least covered" topic. Main: colour hero and tables over the full width.
- **Profile** — `side`: what its aside holds now. Main: the rest over the full width; if a block gets too wide put blocks side by side.
- All four skeletons: same shape.

Finish with REPORT.md, then print TASK COMPLETE.
