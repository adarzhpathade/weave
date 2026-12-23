---
branch: feat/t26-panel-announcements
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/announcements/**, app/(faculty)/faculty/announcements/page.tsx
subagents: not-allowed
shell: no
---

# t26 — Announcements: full width, message panel and composer from the right

1. **Page**: full-width list. PageHead gets the lime "New announcement" button at every width (remove `xl:hidden` here and in the empty state).
2. **Composer panel**: "New announcement" and `?new=1` open the composer in `SidePanel` at every width. This replaces both the fixed column and the bottom sheet: remove `AnnouncementComposerSheet.tsx`, the `isDesktop` store and the second title ref. Title "New announcement"; body = `AnnouncementComposer` with `hideSubmit`; footer = `AnnouncementComposerSubmit` (visible at every width). The button that opens it is a `data-panel-trigger`.
   - Focus goes to the title field once it is open. The draft and an attached PDF survive closing and reopening. While posting it cannot be closed. After posting: panel closes, "Posted." is announced, the new row shows its fresh highlight, focus returns to the "New announcement" button. Errors keep it open. Ctrl+Enter still posts.
   - After opening from `?new=1`, remove `new` from the address with `window.history.replaceState`, so a reload does not open it again.
   - Remove `embedded` and other props of `AnnouncementComposer` nobody uses any more.
3. **`AnnouncementPanel.tsx`** (new, reused by the Today page later, so props = `id, open, announcement, now, returnFocusId, onClose, onDelete?`): eyebrow = kind and class tag; title; posted time (relative and full date with time in IST); full message with `whitespace-pre-line`; "Open PDF" pill with the file name when there is one (same link as in the row: `/api/files/<id>`, new tab); big read number "19 of 30 read" with the bar and percent; hint "Counted when a student marks notifications as read". Footer: quiet red "Delete" (only with `onDelete`), which opens the existing `ConfirmDialog`.
   - After deleting, the panel closes. Cancelling the dialog leaves the panel open (`SidePanel` is getting a rule in another task to ignore clicks and Esc while a modal dialog is open; build for that, do not edit `SidePanel`).
4. **Rows**: the whole row opens the panel (title is the button, its `after:` layer covers the row). The PDF pill stays a link above the layer. The inline Delete button in the row goes away (it is in the panel). Message text in the row at most 2 lines.
5. Only one panel at a time: opening the composer closes the message panel and the other way round.
6. Skeleton matches the new layout.

## Shared rules (same in every row-panel task)
**User decision, approved after seeing the Assignments list:** no fixed right column anywhere. Pages use the full width. Clicking a row slides out `SidePanel` from the right with that row's info and actions. The floating pill menu stays as it is.
- Copy the pattern of `components/faculty/assignments/{AssignmentsListScreen,AssignmentPanel}.tsx` and `components/faculty/ui/SidePanel.tsx`: read all three completely first. The opening element is a real `<button data-panel-trigger aria-expanded aria-controls>`; the open row stays `bg-surface`; clicking the open row again closes it; another row swaps the content (`contentKey`); keep the last item in state so the panel keeps its content while it slides out; pass `returnFocusId`. Render the panel outside `<FacultyPage>`.
- Panel look = `AssignmentPanel`: groups separated by `border-t border-line pt-4`, one big number at most, `Fact`-style label/value lines, main action in the pinned `footer`.
- Remove `side`, `sideLabel`, `sideFooter`, `sideBelow` from your pages and their skeletons. Nothing that was in the old column may disappear without a place: this task says where each part goes.
- Desktop first: judge at 1440x900, then 1280, 1024; at 390 one column, nothing wider than the screen. Do not leave a big empty right half: spread content over the width as described.
- Read `AGENTS.md` §5, §8, §10. Tokens and existing utilities only: no hex, no arbitrary `[...]` values, no new CSS (`app/globals.css` is not yours; ask under Requests). No `any`, no new dependency. Reuse existing components. ESLint fails on setState directly in an effect body, on reading/writing refs during render, and on reassigning an outer variable inside `.map`. Import casing exact (`TextArea`, not `Textarea`). Light and dark both.
- Touch only `files_allowed`. Delete a file you make unused by emptying it to `export {};` and listing it under Requests. Needs outside your files go under Requests in REPORT.md, never worked around silently.
- Finish with REPORT.md (done, files, assumptions, requests), then print TASK COMPLETE.
