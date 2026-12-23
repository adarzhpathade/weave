---
branch: feat/t18-sidebar-assignments
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/assignments/**
subagents: not-allowed
shell: no
---

# t18 — Assignments list and form: full width + sidebar info

Read `tasks/faculty-sidebar.md` first (contract and rules; `FacultyPage` props are being built in t16 at the same time), then `tasks/faculty-design.md`, `components/faculty/marking/MarkingSide.tsx` (the look) and the files you own.

- **List** — `side` ("Assignments summary"), computed from ALL rows (not the filtered ones): big number of papers left in the "To mark" group ("papers left", or "All marked"), one `MarkBar` with the totals of that group; "Up next": the next 3 open assignments by due date (title, `ClassTag`, due date), each a link to its page; empty: "Nothing due".
  Main: the table over the full width; title column gets the extra space, columns stay aligned with the header.
- **New / Edit form** — `side` ("Student preview"): the live "Students will see" preview (as now). `sideFooter`: the main button (Post assignment / Save changes) full width and, in edit, Delete under it as the quiet button. The same buttons at the top right of the page must not exist twice at `xl`: top ones `xl:hidden`, footer ones only at `xl` (the frame stacks the
  footer below `xl`, so wrap its content in `hidden xl:grid`). The submit button outside the form keeps working through the `form` attribute. Cancel stays at the top.
  Main: questions over the full width; Instructions and Unit side by side at `2xl` if it looks better; inputs never wider than they are useful.
- Both skeletons: same shape.

Finish with REPORT.md, then print TASK COMPLETE.
