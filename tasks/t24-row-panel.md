---
branch: feat/t24-row-panel
base: feat/faculty-app
model: claude-sonnet-5-6
files_allowed: components/faculty/shell/**, components/faculty/ui/**, components/faculty/assignments/AssignmentsList*.tsx, components/faculty/assignments/AssignmentPanel.tsx, components/faculty/types.ts, lib/db/queries/faculty/assignments.ts, app/globals.css
subagents: not-allowed
shell: no
---

# t24 — Bring the expanding nav back; clicking a row slides a panel out from the right

**User decision (overrides `tasks/faculty-sidebar.md`):** no permanent sidebar navigation. The floating pill that expands into the menu returns on desktop. Clicking any row pulls out a right-side panel, the way the nav opens, with that row's info and actions.
This task does the nav and the **Assignments list** only. Other pages follow after the user has seen it, so they must keep working unchanged in between.

Read first: `AGENTS.md` §5, §8, §10, `components/faculty/shell/**`, `components/faculty/ui/{FacultyPage,SaveBar,DataRow,MarkBar,Section,ClassTag,ConfirmDialog}.tsx`, `components/nav/{MenuPanel,NavPill}.tsx`, `components/nav/useFocusTrap.ts`,
`components/faculty/marking/MarkingSide.tsx` (the look of the info), `components/faculty/assignments/AssignmentsList*.tsx`, the faculty block in `app/globals.css`.

## 1. Nav (`shell/**`)
Pill and expanding menu at EVERY width, exactly as below 1280 px today: remove `xl:hidden` and the effect that closes the menu at `xl`; delete `FacultySidebarNav.tsx` and what only it used (`FACULTY_SIDEBAR_NAV`, `FACULTY_PROFILE_HREF`, `--h-sidebar-nav` and its utilities).

## 2. Frame (`ui/FacultyPage.tsx`, `ui/SaveBar.tsx`)
- No `side`: content uses the full width (32 px gutters at `xl`), nothing on the right. Bottom padding clears the pill at every width again.
- With `side` (pages not converted yet): keep the fixed right column at `xl`, now from the top edge to the bottom edge. Props and behaviour otherwise unchanged.
- `SaveBar`: sits above the pill at every width (same bottom offset as below `xl`); it stays centred on the content area when the page has a right column.

## 3. `ui/SidePanel.tsx` (new, reusable by later tasks)
Props: `open`, `onClose`, `label`, `title`, `eyebrow?`, `footer?`, `children`.
- Look = the nav's sibling: floating, 12 px from the top, right and bottom edges, about 420 px wide, `rounded-lg border border-line bg-surface shadow-float`; header with title and a round close button, scrolling body (`overscroll-contain`, scrollbar hidden), pinned `footer` with the main actions. Below `md`: full width minus 12 px on each side.
- Motion: slides in from the right (transform + opacity only) with the nav's duration and easing tokens, slides out the same way, instant with reduced motion. When the content changes while open (another row), it must NOT slide again: only the content fades.
- Behaviour: `role="dialog"`, not modal from `md` up, so the list stays usable and clicking another row swaps the content. Closes on Esc, the close button, and a click outside that is not on an element with `data-panel-trigger`. The nav pill and its menu stay usable; opening the menu closes the panel or sits cleanly above it.
  Below `md` it is modal: scrim like the nav, focus trap (`useFocusTrap`), no page scroll. Focus goes to the panel when it opens and returns to the row when it closes. Closed = `inert` and not reachable.
- z-index: above page content and `SaveBar`, never covering an open nav menu.

## 4. Assignments list
- Remove `side` from the page (and from the skeleton) and delete `AssignmentsListSide.tsx`. The table uses the full width.
- The whole row is one `<button data-panel-trigger aria-expanded aria-controls>` target (the title is the button; its `after:` layer covers the row as the link does today), replacing the link to marking. The open row stays highlighted (`bg-surface`). "Edit" stays a link above the layer. The lime "Mark" chip becomes a real link to `/faculty/assignments/<id>`, above the layer, for a one-click way to marking.
- `AssignmentPanel.tsx`: eyebrow = class tags; title; due date with relative text; big "papers left" number (or "All marked") with `MarkBar` and legend; average ("Average 7.4 / 10", "16 marks") only when there are marks; unit; max marks; full instructions (`whitespace-pre-line`, "No instructions" when empty).
  Footer: main lime link "Start marking" / "Continue marking" / "Open marks" (nothing marked / some / all) to the marking page; quiet "Edit" link when `canEdit`.
- The open row lives in the URL as `?open=<id>` via `window.history.replaceState` (no server round trip), so reload and Back from marking bring it back; an unknown id opens nothing. Filtering the row away closes the panel.
- Up/Down arrow keys move to the previous/next visible row while the panel is open and focus is on a row or the panel body (not in inputs).
- Data: add `description: string`, `averageMarks: number | null` and `marksCount: number` to `FacultyAssignmentRow`, filled in `getFacultyAssignments` within the existing three queries (no fourth query; the average covers only this teacher's divisions, like the counts). Any other builder of that type must still compile: search for it and list files outside `files_allowed` under Requests.

## Rules
Tokens only (new ones go in the faculty block of `globals.css`), no hex, no arbitrary `[...]` values, no `any`, no new dependency. No setState directly in an effect body, no reassigning outer variables inside a `.map` (ESLint fails both). `import` casing exact. Light and dark. Finish with REPORT.md, then print TASK COMPLETE.
