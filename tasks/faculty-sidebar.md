Replaced on 2026-12-23 by the row panels (see docs/design_system.md). Kept for history.

# Teacher app: full width + right sidebar (user decision, 2026-12-23). Overrides `faculty-design.md` where they differ.

**Why:** the user saw wide empty margins left and right (centred 1344 px frame) and wants the right column shown in the marking screen on ALL pages, as the navigation sidebar.

## Layout from `xl` (>= 1280 px). Judge at 1440x900 and 1920x1080
- Content uses the FULL width: left gutter 32 px, no max width, no centring. Right: one fixed sidebar, 376 px wide, full height, flush with the screen edge, 1 px `border-line` on its left, same background as the page (`bg-app`), inner padding 28 px.
- Sidebar, top to bottom: (1) navigation block, drawn once by `FacultyShell`, identical on every page; (2) this page's info, scrolls on its own when too tall; (3) optional footer pinned to the bottom for the page's main button.
- The floating bottom pill and its menu do not exist at `xl`. Below `xl` nothing changes: pill + menu, single column.

## Contract (`components/faculty/ui/FacultyPage.tsx`, built in t16; other tasks code against it and never edit it)
```tsx
<FacultyPage
  side={<>...</>}            // page info for the sidebar (no <aside>, no border, no padding, no sticky: the frame does it)
  sideLabel="Marking summary" // aria-label of the <aside>
  sideFooter={<Button/>}     // optional, pinned at the sidebar bottom at xl
  sideBelow="stack"          // below xl: "stack" (default) = after the content; "hidden" = not shown
  saveBar busy label className  // as before
>
```
- `side` is rendered ONCE; CSS moves it. Never render it twice.
- `side` is a vertical stack of blocks: gap 24 px, blocks separated by a `border-t border-line` + 24 px padding, content width 320 px. Block titles: `text-row font-bold`. Look at `components/faculty/marking/MarkingSide.tsx`: that is the look the user pointed at. Big number first (`text-greet` display number + small muted label), then thin bars, then lists.
- Pages without info pass no `side`; the navigation still shows.

## Rules for page tasks
- Delete the page's own `grid-cols-faculty` two-column grid, `<aside>`, `sticky`, `lg:border-l`, `lg:pl-10`: main content becomes one full-width column, side content goes to `side`.
- Use the new width: wider columns, more grid columns at `2xl`. Never stretch one line of prose past ~80 characters (existing text widths / `max-w-prose` are fine), never leave a big empty hole on the right of a row.
- No new data, no new queries, no invented numbers: compute the info from the props the screen already has. Skeletons get the same shape (`side` skeleton too).
- No hex, no arbitrary `[...]` values, no `any`, no new tokens outside t16. Never reassign an outer variable inside a `.map` in render. Import `TextArea` with that exact casing. Light + dark, reduced motion, visible focus.
- Keep all behaviour, keyboard shortcuts, labels and texts.
