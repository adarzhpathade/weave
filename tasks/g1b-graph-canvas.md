---
branch: feat/g1b-graph-canvas
base: origin/feat/g1-graph-desktop-progress
model: gemini-4-hydrogen-high
files_allowed: components/graph/**, app/globals.css
subagents: not-allowed   # headless agy exits while waiting on subagents
shell: no
---

# g1b — Graph on desktop: fixed page + pan/zoom canvas (Obsidian-style), graph gets the space

## Goal
On tablet and desktop (`md:` and up) the Graph page no longer scrolls. It fills the window: a slim header on top and
the graph as a **canvas you move around** below it, like the graph view in Obsidian: drag to pan, scroll wheel / trackpad
pinch to zoom at the cursor, buttons for zoom in / zoom out / fit. Details take as little room as possible; the graph
gets almost all of the screen. Phone (< 768 px) stays exactly as it is now.

## Context (read first)
- `AGENTS.md` §5 (tokens only, no hex / arbitrary `[...]` values), §8 (motion, reduced motion).
- The current code in `components/graph/` (this branch already has: summary strip `GraphSummary.tsx`, right panel
  `GraphPanel.tsx`, hover card `GraphHoverCard.tsx`, progress helper `progress.ts`, woven edges, "Show what's left").
  Desktop currently uses hairlines (no white card boxes) — keep that style: **no boxed cards on md+**; divide with
  `border-line` hairlines only. The only floating surfaces allowed are the hover card and the small zoom control pill.
- Read (do not edit) `app/(app)/layout.tsx` and `components/nav/AppShell.tsx` to see how the page sits in the shell
  (floating nav pill at the bottom, safe-area padding), so the fixed-height page fits the window exactly with no outer
  scrollbar.

## Build

### 1. Fixed page (md+)
- The graph page's `main` becomes exactly the viewport height on md+ (`h-dvh` / existing safe-area utilities), `overflow-hidden`,
  flex column. No page scroll at any desktop/tablet size. The floating nav pill keeps floating over the bottom of the canvas.
- Remove the big `h1 "Graph"` and the separate summary strip section on md+ (phone keeps its current header).

### 2. Slim header (md+), one row on `lg`, may wrap to two on `md`, hairline below it
Left → right:
- mono label `GRAPH` + subject name as the title (use an existing medium title size like `text-title`, not the big display size);
- subject chips (existing `SubjectChips`), horizontally scrollable in one line, no wrapping;
- compact progress: `46% · In progress · 14/30 topics` + a thin bar (fixed short width token, e.g. `--w-gbar: 6rem`);
- `Next up: <topic>` as a text link with arrow (hide when all covered), truncated;
- the Notes/Syllabus toggle and the "Show what's left" toggle (existing pill toggles).
Keep text sizes from existing tokens. Keep `%` always next to the status word.

### 3. Canvas (md+)
- Fills the rest of the page (`flex-1 min-h-0`), full width, `relative overflow-hidden`, `touch-action: none`,
  cursor `grab` (and `grabbing` while dragging). The SVG fills the canvas 100% × 100%; all graph content is inside one
  `<g transform="translate(tx ty) scale(k)">` that uses the existing WIDE layout coordinates. Background stays the page
  colour; label halo must match the page background (`--g-bg` = app colour, not surface).
- **Zoom:** mouse wheel and trackpad pinch (wheel events, incl. `ctrlKey` pinch) zoom around the cursor point, smooth
  but immediate (no lag). Clamp scale to tokens/constants, e.g. 0.3 … 2.5. Call `preventDefault` on wheel (non-passive
  listener) so the page never scrolls.
- **Pan:** pointer-drag on empty canvas or on edges pans (pointer capture). A drag that started on a node pans too once it
  moves more than ~4 px, and then must NOT select the node on release. A click without movement keeps today's behaviour
  (node click selects; empty-canvas click clears).
- **Keyboard:** when the canvas (focusable, `tabIndex=0`, visible focus ring, `aria-label`) has focus: arrow keys pan,
  `+`/`=` zoom in, `-` zoom out, `0` fit. Node focus/Enter selection still works (nodes are focusable already).
- **Initial view and Fit:** on first render and when the subject or Notes/Syllabus mode changes, fit the graph: scale so the
  whole graph fits with padding, but never larger than 1 and never smaller than 0.7 (if it's taller than that allows,
  top-align it with padding so the user drags down). The **Fit** button fits the whole graph with no 0.7 floor.
- **Zoom controls:** a small floating pill bottom-right of the canvas, above the nav pill area (use existing spacing
  tokens): `−`, current zoom as `%` (mono, tabular), `+`, Fit. Same pill style as the existing toggles
  (`rounded-pill border border-line bg-surface`). Buttons have `aria-label`s.
- **Select from the panel** (e.g. clicking a unit or topic row) centres that node in the canvas (animated with the
  existing duration/easing tokens; instant when `prefers-reduced-motion: reduce`).
- Resize: keep the current view centre when the canvas size changes (ResizeObserver).

### 4. Hover card
- Position from the transform: canvas-relative x = `tx + node.x * k`, y = `ty + node.y * k`; clamp inside the canvas.
  Hide while panning/zooming. Still never on touch.

### 5. Detail panel (md+)
- Shown **only when something is selected**, as a right column inside the canvas row: width token `--w-graph-panel`,
  full canvas height, separated by a left hairline, its own vertical scroll (`overflow-y-auto`, scrollbar hidden as
  elsewhere), Clear button + Escape close it. When nothing is selected the canvas uses the full width.
- Selecting the subject node shows the subject overview (unit rows) as today.
- On `md` (tablet) the panel may overlay the right side of the canvas instead of shrinking it — your choice, keep it
  hairline-separated with the page background.

### 6. States
- Loading skeleton on md+: slim header line + one large canvas block (grey), no page scroll.
- Empty (no units) and error states as today. "Show what's left" all-covered message: show it as one line in the header area or
  top-left of the canvas, not as a box.

## Rules
- Tokens only (add new ones next to the graph tokens in `app/globals.css`, each with a short comment; don't change the
  light/dark colour blocks or reorder existing tokens). No `any`. No new dependencies. Small functions; put the pan/zoom
  logic in its own hook file, e.g. `components/graph/useCanvasView.ts`, and keep it pure/simple and commented.
- Respect `prefers-reduced-motion` (no animated pan/zoom transitions).
- Phone (< md) behaviour and look must not change.
- Remove code that becomes unused (e.g. the old summary strip on md+, the old min/max SVG width tokens if no longer used).

## Done when
- [ ] md+ page never scrolls; header is one slim row on lg; graph canvas takes the rest.
- [ ] Wheel/pinch zooms at cursor, drag pans, keys work, zoom pill (− % + Fit) works; initial fit rule followed.
- [ ] Node click/hover/select still work; drag never selects; panel only when selected and scrolls internally.
- [ ] No boxed cards on md+ (hairlines only); phone unchanged; reduced motion respected; tokens only, no `any`.
- [ ] REPORT.md written (what you built, decisions, anything not done), print TASK COMPLETE.
