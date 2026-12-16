# UI, Theme Switch, Home, Expanding Menu, and Desktop Notes Studio
- Date / tool + model / branch: 2026-12-16 · Antigravity (Gemini) · `feat/desktop-ui-theme-notes`

## What changed
- `app/globals.css`, `app/layout.tsx`, `components/ui/icons.tsx`, `components/nav/ThemeToggle.tsx`, `components/nav/useTheme.ts`, `components/nav/NavPill.tsx` — integrated `u1-theme-switch` (light/dark tokens via `data-theme` + OS preference, pre-paint `<head>` script, View Transitions circle-reveal animation, `MoonIcon`/`SunIcon`, and theme-aware `NavPill`). Also hid visible scrollbars globally inside `@layer base` and added `--cols-editor`, `--h-editor-sheet`, and `max-h-menu-body` tokens.
- `lib/db/queries/home.ts`, `lib/db/queries/index.ts`, `components/home/Countdown.tsx`, `components/home/HomeScreen.tsx`, `components/home/HomeSkeleton.tsx` — redesigned Home from hairline sections to tactile cards: dark `Due Next` hero card with minute-precision calm countdown (no seconds), Semester 5 progress summary card with tappable subject pills, deduplicated `Also This Week` rows, `Keep Writing` card + `+ New`, and tappable `AS` avatar linking to `/profile`.
- `components/nav/AppShell.tsx`, `components/nav/MenuPanel.tsx` — replaced the full-screen menu overlay with a unified upward-expanding rounded rectangle (`max-w-pill` on phone, `md:max-w-sheet` on desktop) that follows light/dark mode (`bg-surface border-line text-ink`), keeps the original numbered accordion rows (`01 Home`–`05 Profile`), and removes the semester switcher for now.
- `components/notes/NotesScreen.tsx` — expanded `/notes` to full width (`1 → 2 → 3 → 4` columns) with subject filter chips and variable-sized bento cards (`wide`, `tall`, `normal` via `grid-flow-dense`, grounded border hover with no lift).
- `components/notes/NoteEditorScreen.tsx`, `components/notes/markdown.tsx` — redesigned the open Note Editor as a 2-column desktop studio: wide left-center `bg-surface` document sheet (Title, Links, inline Markdown formatting toolbar with keyboard shortcuts, `Write / Split / Preview`, Body) and right-hand clickable `Table of Contents` (with heading IDs in `markdown.tsx`), backlinks, word stats, and delete.
- `HANDOFF.md`, `NOTES.md`, `public/team/data.js` — updated handoff, decision log, and team progress page (`PR #28` merged, desktop UI shipped, `PR #27` PYQs noted as next).

## Design decisions
- Menu rectangle follows the active light/dark theme (`bg-surface border-line text-ink`) rather than forcing `bg-night`; only `NotificationsPanel` stays full-screen `bg-night`.
- Note Editor defaults existing notes to `Preview` on mobile and supports `Write / Split / Preview` on desktop (`xl:`+), keeping `Title + Links + Body` together in the left-center sheet and `Table of Contents` in the right rail.
- Uncommitted academic paper/poster folders (`docs/academic/`) and completed task specs (`tasks/`) were kept local and untouched per owner choice.

## Assumptions
- Verified `npm run typecheck`, `npx eslint` on all changed app files, `npm run test` (70/70), and `npm run build` before merging to `main`.

## Not done / follow-ups
- Review and merge PR #27 (`feat/s2-sem5-pyqs`) and re-seed `main`, then adapt remaining screens (`Subjects`, `Assignments`, `Profile`, `Graph`) for desktop.
