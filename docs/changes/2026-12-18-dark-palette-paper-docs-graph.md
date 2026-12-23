# Dark palette, paper edits, faculty credits, implementation doc, graph g1 worker
- Date / tool + model / branch: 2026-12-18 · Claude Code (Opus 5.5) orchestrator + Claude subagents (paper humanize, faculty credits, implementation doc) + agy gemini-4-hydrogen-high (g1) · main working tree (uncommitted) and `feat/g1-graph-desktop-progress` (worktree, uncommitted)

## What changed
- `app/globals.css` — dark tokens → "Warm Charcoal": bg #121110, app #1A1917, surface #252320, ink #F4F1EA, muted #A9A39A, line #383530; dark `--c-night` #0E0D0C + `--c-night-line` #302D29 so the Home hero card and notifications sit one step below the page (before, the hero card was the same black as the page).
- `components/pwa/brand.ts`, `app/layout.tsx` — new `BRAND.appDark`; dark `theme-color` uses it (was `BRAND.night`).
- `docs/academic/paper/weave-paper.html` + PDF — guide Prof. Shweta Gupta and coordinators Prof. Chanchal Bansal, Prof. Nidhi Nigam on the front page and in the acknowledgment; III-A "Users and context" made a generic example (Program A/B, no department name); all prose humanized with the blader/humanizer skill (citations, facts, figures, tables, references unchanged; still 6 pages).
- `docs/academic/paper/weave-abstract.html` + PDF, `docs/academic/poster/weave-poster*.html` (5 posters) + PDFs/previews, `docs/academic/{synopsis,report_outline,viva_prep}.md`, `public/deck/index.html`, `public/er/index.html`, `docs/academic/diagrams/weave-flow-er.html`, `docs/academic/flow/index.html` — Guide + Coordinators credit added.
- `docs/academic/implementation/` (new) — implementation document HTML + render script + 32-page PDF (built / in progress / planned, checked against code).
- `tasks/g1-graph-desktop-progress.md` (new) — task for the graph desktop layout + progress (woven lines, hover card, "Show what's left", summary strip, detail panel). Worker output sits uncommitted in `../weave-wt/g1-graph-desktop-progress`; typecheck + lint pass; visual review pending.

## Design decisions
- Dark palette "Warm Charcoal" chosen by the user from 7 options (warm grey matches the warm paper of light mode).
- Graph progress: user picked woven lines + hover card + "Show what's left" (no progress rings, no bubble sizing); status words always next to %.

## Assumptions
- "mix 4, 5 and 6" = rows 4–6 of the graph ideas table (woven lines, hover card, what's-left switch).

## Not done / follow-ups
- g1: screenshots at 1440/390, commit, PR. Turbopack can't follow the worktree node_modules junction; `next dev --webpack` works there.
- Paper abstract still states the AI tutor, load test and usability study in present tense while Table V says "Designed; in development"; Section VIII says 55 tests (now 70); push reminders listed "In progress" (merged). Ask the user.
- Department name still in paper Sections I, IV-B, VIII, acknowledgment, posters and the implementation doc — user to decide.
- Commit the academic folders, dark palette and Notes rework on their own branches.

## Later the same day
- PR #30 opened for `feat/g1-graph-desktop-progress` (commit d7ee9fc), then `fix(graph)` f516b8d: hairline dividers instead of cards on desktop, `--w-graph-svg-max` 1120px → 820px. Branch diff also applied (uncommitted) to the local `main` working copy for viewing on :3001.
- `tasks/g1b-graph-canvas.md` (new): fixed md+ page, pan/zoom canvas, slim header, panel only on selection. agy worker finished on `feat/g1b-graph-canvas` (first run failed: subagent wait); committed b028be5 and pushed; typecheck + lint pass; visual review pending.
- `docs/academic/report/` (new): 60-page college project report (two-pass render with TOC page numbers, 12 screenshots).
- `docs/academic/diagrams/Weave-ER-Diagram.pdf`, `Weave-Workflow-ER.pdf`, `render-diagrams.cjs` (new); `weave-flow-er.html` "21" → "23 relationships"; Division attribute → `current_semester` (also `public/er/index.html`).
- `HANDOFF.md` rewritten for the next session.
