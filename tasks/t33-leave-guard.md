---
branch: fix/t33-leave-guard
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/ui/useLeaveGuard.ts, components/faculty/marking/MarkingScreen.tsx, components/faculty/assignments/AssignmentFormScreen.tsx, lib/db/queries/faculty/classes.ts, lib/db/queries/faculty/classes.test.ts, docs/changes/2026-12-23-faculty-app.md
subagents: not-allowed
shell: no
---

# t33 — Two bugs found in review

## 1. Unsaved work is lost when leaving through the Menu
The leave guard on the marking page and on New/Edit assignment is an `onClickCapture` on the page header only. A link in the floating menu (`components/nav/MenuPanel.tsx`, rendered by `FacultyShell`, outside the page) navigates away and drops unsaved marks or a half-written assignment without a question.

New hook `components/faculty/ui/useLeaveGuard.ts`, used by both screens instead of their header `onClickCapture` handlers:
- Input: `active: boolean` (there are unsaved changes and nothing is bypassed), `onAttempt: (href: string) => void`.
- While active: one `click` listener on `document` in the capture phase. For a plain left click (`button === 0`, no ctrl/meta/shift/alt, not `defaultPrevented`) on an `<a href>` with an internal path (same origin), without `target="_blank"` or `download`, and pointing to another page than the current one: `event.preventDefault()` and `onAttempt(href)`. Do NOT stop propagation, so the menu still closes itself. `next/link` skips navigation when the event is `defaultPrevented`; check that in `node_modules/next/dist/client/app-dir/link.js`.
- Keep `beforeunload` and all existing rules (saving, discard, bypass after a successful save or post) exactly as they are. "Discard and leave" navigates to the clicked link.
- The confirm dialog is inside the page content, which is `inert` while the menu is open. The menu closes on the same click; the dialog must end up open, focusable and with focus on its Cancel button. `ConfirmDialog` focuses Cancel in an effect on open: if that can run while the content is still `inert`, open the dialog one animation frame later (in the callback, not with setState directly in an effect body).
- The student panel or preview may be open: the dialog must appear above it.

## 2. Wrong average on the class page
In `getFacultyClassDetail` (`lib/db/queries/faculty/classes.ts`), `classAssignments` takes over `averageMarks` and `marksCount` from `getFacultyAssignments`, which cover all divisions of this teacher. The class page now shows them next to this division's counts. Add `marks` to the existing mark-rows select (no new query) and compute both for this division only: papers with status submitted or late that have marks; average `null` when there are none.
Test: an assignment in two divisions with different marks must show only this division's average and count.

## 3. Change file
Add `ui/useLeaveGuard.ts` and one line for each fix.

No `any`, no new dependency; ESLint fails on setState directly in an effect body and on using refs during render. Finish with REPORT.md, then print TASK COMPLETE.
