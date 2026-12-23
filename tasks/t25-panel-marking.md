---
branch: feat/t25-panel-marking
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/marking/**, components/faculty/ui/SidePanel.tsx, components/faculty/ui/SaveBar.tsx
subagents: not-allowed
shell: no
---

# t25 — Marking: full width, student panel from the right

Keyboard marking is the heart of this page and must keep working exactly as now, with the panel closed AND open. Do not change `state.ts` logic or any shortcut.

1. **`ui/SidePanel.tsx`** (small additions, defaults keep today's behaviour):
   - `takeFocus?: boolean` (default true). When false, opening from `md` up does not move focus into the panel. Below `md` it always does.
   - Outside clicks and Esc are ignored while another modal is open: a `[role="dialog"][aria-modal="true"]:not([inert])` element that is not this panel. (The nav menu is always in the DOM with `aria-modal`, but `inert` when closed, so test for its presence carefully: an element inside an `[inert]` ancestor does not count.)
2. **`ui/SaveBar.tsx`**: optional `besidePanel?: boolean`; when true, from `xl` the bar is centred in the space left of the open panel so they never overlap. Use existing utilities (`xl:right-sidebar` is close enough to the panel's width; check the arithmetic: panel 420 px + 12 px, bar must end left of it with a gap; if no existing utility fits, ask for one under Requests and name its exact definition). The "Saved. Students are notified." notice in `MarkingScreen` follows the same position.
3. **Page**: `MarkingCompactSummary` becomes the summary at every width (remove `xl:hidden`), one line from `md`: papers left, `MarkBar` with legend, average (when there are marks), the fill button. Delete `MarkingSide` and what only it used, keep the pieces the panel needs.
4. **`StudentPanel.tsx`** (new): opens when the teacher clicks the student's name or an empty part of the row (not the status buttons, marks or remark fields: those keep working in place and do not open it). The name cell becomes the `<button data-panel-trigger>`; clicking the empty part of a row does the same.
   - Open with `takeFocus={false}`: the row stays the active row and keeps focus, so S / L / N, digits, Enter, arrows keep working. While open, the panel always shows the ACTIVE student: moving with arrows, Enter or a click swaps the content. If the active student is filtered away or there is none, the panel closes.
   - Content: eyebrow = roll number (and division if several); title = name; `StatusPicker`; marks field with "/ max" (only if the assignment has marks) using the same validation and error text as the row; remark as a `TextArea` (same max length); a line "Not saved yet" when that student has unsaved changes. Then "Instructions" (full, `whitespace-pre-line`) and "Keys" (the existing key list, hidden below `md`). It uses the same handlers and drafts as the row: one source of truth, no second copy of state.
   - Footer: "Previous" and "Next" buttons (visible order, disabled at the ends) and, when papers are left, the quiet fill button "Mark the other N as submitted".
   - Esc with the panel open closes the panel first and leaves the row active; the next Esc does what it does today. Typing in the panel's fields must not trigger row shortcuts. Ctrl+S still saves from anywhere.
   - The leave-without-saving dialog must keep working (`handleHeaderLinkClick`).
5. Skeleton matches the new layout.

## Shared rules (same in every row-panel task)
**User decision, approved after seeing the Assignments list:** no fixed right column anywhere. Pages use the full width. Clicking a row slides out `SidePanel` from the right with that row's info and actions. The floating pill menu stays as it is.
- Copy the pattern of `components/faculty/assignments/{AssignmentsListScreen,AssignmentPanel}.tsx` and `components/faculty/ui/SidePanel.tsx`: read all three completely first. The opening element is a real `<button data-panel-trigger aria-expanded aria-controls>`; the open row stays `bg-surface`; clicking the open row again closes it; another row swaps the content (`contentKey`); keep the last item in state so the panel keeps its content while it slides out; pass `returnFocusId`. Render the panel outside `<FacultyPage>`.
- Panel look = `AssignmentPanel`: groups separated by `border-t border-line pt-4`, one big number at most, `Fact`-style label/value lines, main action in the pinned `footer`.
- Remove `side`, `sideLabel`, `sideFooter`, `sideBelow` from your pages and their skeletons. Nothing that was in the old column may disappear without a place: this task says where each part goes.
- Desktop first: judge at 1440x900, then 1280, 1024; at 390 one column, nothing wider than the screen. Do not leave a big empty right half: spread content over the width as described.
- Read `AGENTS.md` §5, §8, §10. Tokens and existing utilities only: no hex, no arbitrary `[...]` values, no new CSS (`app/globals.css` is not yours; ask under Requests). No `any`, no new dependency. Reuse existing components. ESLint fails on setState directly in an effect body, on reading/writing refs during render, and on reassigning an outer variable inside `.map`. Import casing exact (`TextArea`, not `Textarea`). Light and dark both.
- Touch only `files_allowed`. Delete a file you make unused by emptying it to `export {};` and listing it under Requests. Needs outside your files go under Requests in REPORT.md, never worked around silently.
- Finish with REPORT.md (done, files, assumptions, requests), then print TASK COMPLETE.
