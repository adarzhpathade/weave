---
branch: fix/t32-ann-phone
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/announcements/AnnouncementsScreen.tsx, components/faculty/classes/helpers.ts
subagents: not-allowed
shell: no
---

# t32 — Two tiny fixes. Change nothing else.

1. `AnnouncementsScreen.tsx`: at 390 px the list is 3 px wider than the screen, because implicit grid columns grow with their content. Add `grid-cols-1` to the list wrapper `grid min-w-0 gap-5`, to `grid gap-7`, and to each group's `<section className="grid">` and `<ul className="grid">`. Nothing else changes.
2. `classes/helpers.ts` (about line 144): the comment says "sidebar totals"; make it "summary strip totals".

Finish with REPORT.md, then print TASK COMPLETE.
