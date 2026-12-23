---
branch: feat/t29-panel-today
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/today/**
subagents: not-allowed
shell: no
---

# t29 — Today: full width, rows open panels from the right

Read `FacultyTodayScreen.tsx` and everything it renders, plus the three finished panels: `components/faculty/assignments/AssignmentPanel.tsx`, `components/faculty/classes/ClassPanel.tsx`, `components/faculty/announcements/AnnouncementPanel.tsx`. Reuse them unchanged.

1. No side column. Order at `xl`: header row and greeting; the dark marking hero across the full width; "Your classes" as a row of coloured tiles across the full width (4 columns, 2 from `sm`, 1 below); then one row with "Due this week" (about two thirds) and "Last announcement" (one third) next to each other, one column below `lg`. With no hero content or no items keep today's empty states.
2. "Due this week" rows open `AssignmentPanel`; class tiles open `ClassPanel`; the last announcement opens `AnnouncementPanel` without `onDelete`. Each opener is a `<button data-panel-trigger aria-expanded aria-controls>`. The hero's own buttons and links stay links.
3. One panel at a time: a single state value like `{ kind, id } | null` in a small client component; opening one closes the others, and going from one kind to another must look right (one slides out, the other in). `FacultyTodayScreen` may become a client component only if its props are plain data; prefer a client child that receives the lists.
4. "New announcement" and "New assignment" links stay as they are.
5. The skeleton matches the new layout.

## Shared rules (same in every row-panel task)
**User decision, approved after seeing the Assignments list:** no fixed right column anywhere. Pages use the full width. Clicking a row slides out `SidePanel` from the right with that row's info and actions. The floating pill menu stays as it is.
- Copy the pattern of `components/faculty/assignments/{AssignmentsListScreen,AssignmentPanel}.tsx` and `components/faculty/ui/SidePanel.tsx`: read all three completely first. The opening element is a real `<button data-panel-trigger aria-expanded aria-controls>`; the open row stays `bg-surface`; clicking the open row again closes it; another row swaps the content (`contentKey`); keep the last item in state so the panel keeps its content while it slides out; pass `returnFocusId`. Render the panel outside `<FacultyPage>`.
- Panel look = `AssignmentPanel`: groups separated by `border-t border-line pt-4`, one big number at most, `Fact`-style label/value lines, main action in the pinned `footer`.
- Remove `side`, `sideLabel`, `sideFooter`, `sideBelow` from your pages and their skeletons. Nothing that was in the old column may disappear without a place: this task says where each part goes.
- Desktop first: judge at 1440x900, then 1280, 1024; at 390 one column, nothing wider than the screen. Do not leave a big empty right half: spread content over the width as described.
- Read `AGENTS.md` §5, §8, §10. Tokens and existing utilities only: no hex, no arbitrary `[...]` values, no new CSS (`app/globals.css` is not yours; ask under Requests). No `any`, no new dependency. Reuse existing components. ESLint fails on setState directly in an effect body, on reading/writing refs during render, and on reassigning an outer variable inside `.map`. Import casing exact (`TextArea`, not `Textarea`). Light and dark both.
- Touch only `files_allowed`. Delete a file you make unused by emptying it to `export {};` and listing it under Requests. Needs outside your files go under Requests in REPORT.md, never worked around silently.
- Finish with REPORT.md (done, files, assumptions, requests), then print TASK COMPLETE.
