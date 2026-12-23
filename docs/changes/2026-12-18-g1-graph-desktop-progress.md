# g1 — Graph page: desktop layout and student progress
- Date / tool + model / branch: 2026-12-18 · agy gemini-4-hydrogen-high (worker), Claude Code Opus 5.5 (task + review) · `feat/g1-graph-desktop-progress`

## What changed
- `components/graph/progress.ts` (new) — unit/subject progress, status words, next uncovered topic; calls only `@/lib/progress`.
- `components/graph/layout.ts` — edges carry `woven` (unit→topic when covered; subject→unit when the unit has a covered topic).
- `components/graph/GraphScreen.tsx` — woven lines, "Show what's left" switch, desktop two-column layout, hover card wiring, phone sheet progress line.
- `components/graph/GraphSummary.tsx`, `GraphPanel.tsx`, `GraphHoverCard.tsx`, `utils.ts` (new) — summary strip with % + status + "Next up", right detail panel, desktop hover/focus card, shared helpers.
- `components/graph/GraphSkeleton.tsx` — desktop/tablet skeleton shape.
- `app/globals.css` — graph tokens (`--w-graph-wide`, `--w-graph-panel`, `--w-graph-svg-max`, `--cols-graph`, `--w-gcard`, `--g-stroke-woven`), `.g-edge.is-woven`, `.g-topic.is-left`, `gcard-in`.

## Design decisions
- Progress shown by woven lime lines + hover card + "Show what's left"; % always next to a status word. No rings or bubble sizing (user choice).

## Assumptions
- Breakpoints: phone < 768 px unchanged layout; `md` single column; `lg` two columns + hover card (fine pointer only).

## Not done / follow-ups
- Pan/zoom on the desktop graph; React Flow layout (Phase 4).
