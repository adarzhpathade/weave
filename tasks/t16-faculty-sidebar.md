---
branch: feat/t16-faculty-sidebar
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/shell/**, components/faculty/ui/FacultyPage.tsx, components/faculty/ui/SaveBar.tsx, app/globals.css, AGENTS.md, NOTES.md, docs/design_system.md
subagents: not-allowed
shell: no
---

# t16 — Full-width frame and the right sidebar

Read `tasks/faculty-sidebar.md` first (the contract), then `AGENTS.md`, `components/faculty/shell/**`, `components/faculty/ui/FacultyPage.tsx`, `SaveBar.tsx`, `components/nav/{MenuPanel,NavPill,ThemeToggle,useTheme}.tsx|ts`, `app/globals.css`,
and `app/(faculty)/layout.tsx`. Do not edit `components/nav/**` (the student app uses it).

1. **Tokens** in `globals.css`, faculty block, with utilities in the file's own style: `--w-sidebar: 376px`, `--h-sidebar-nav` (height of the navigation block). Remove `--w-faculty` / `--container-faculty` once unused. Keep `--cols-faculty` (page tasks remove its uses in parallel).
2. **`FacultyPage`**: the contract props. At `xl`: `<main>` keeps clear of the sidebar (right padding = sidebar width + 32 px), left gutter 32 px, no max width, normal bottom padding (no pill to clear; more with `saveBar`). The `<aside aria-label={sideLabel}>` is a SIBLING of
   `<main>`, `fixed` under the navigation block down to the bottom edge, 376 px, `border-l border-line`, own scroll (`overscroll-contain`, scrollbar hidden as in the app), 28 px padding; `sideFooter` pinned at its bottom on `bg-app` with a top hairline. The left hairline must run the full
   screen height on every page, also with no `side`. Below `xl`: aside is a normal block after main with the same gutters (or `hidden` for `sideBelow="hidden"`), and the space for the floating pill sits under the LAST visible block. No transformed ancestor above the fixed aside. Keep the `@container` on the main content.
3. **Navigation block** (`components/faculty/shell/FacultySidebarNav.tsx`, rendered by `FacultyShell`, `hidden xl:flex`, fixed top right, never remounts between pages), about 230 px high so page info has room at 900 px:
   - Row 1 (44 px): teacher's name in bold, one line, truncated, links to `/faculty/profile` (current state when there); right: the theme toggle (reuse `ThemeToggle`).
   - Then four rows of 36 px: Today, Classes, Assignments, Announcements (take labels and links from `sections.ts`), rounded `rounded-pill`; current page = `bg-ink text-app` with `aria-current="page"`, others `text-muted`, hover `text-ink bg-surface`. On the right of "Classes" the number of classes in mono. The dark pill slides between rows
     (Motion `layoutId`, spring from `components/motion/tokens.ts`; instant with reduced motion).
   - Under it a hairline separates it from the page info. `<nav aria-label="Faculty">`. Sign out stays on the Profile page.
4. **Pill + menu**: `xl:hidden`. If the window grows past `xl` while the menu is open, close it (no `inert` page or locked scroll left behind).
5. **`SaveBar`** at `xl`: centred on the CONTENT area (left edge to sidebar), 24 px from the bottom. Below `xl` unchanged.
6. **Docs:** `AGENTS.md` §5 Navigation and §14: student app = pill, no sidebar; teacher app = right sidebar at desktop width (user decision 2026-12-23), pill below 1280 px. Same one-line note in `NOTES.md` (its format) and `docs/design_system.md`.

Finish with REPORT.md, then print TASK COMPLETE.
