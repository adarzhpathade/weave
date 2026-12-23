---
branch: feat/g1-graph-desktop-progress
base: origin/main
model: gemini-4-hydrogen-high
files_allowed: components/graph/**, app/(app)/graph/**, app/globals.css
subagents: allowed                 # you may split sub-parts (e.g. the hover card, the side panel) to cheaper subagents; you review every line
shell: no
---

# g1 — Graph page: desktop layout + student progress (woven lines, hover card, "Show what's left")

## Goal
On a laptop (≥ 1024 px, `lg:`) the Graph page uses the whole screen instead of a small fixed card, and on every
screen size the graph shows **how much of the syllabus the signed-in student has covered**:
1. **Woven lines:** the tree lines leading to covered topics turn solid lime; lines to uncovered topics stay thin grey.
2. **Hover card:** on desktop, hovering (or keyboard-focusing) a node shows a small floating card with its progress.
3. **"Show what's left" switch:** dims everything already covered so the uncovered topics stand out.
Plus a desktop **summary strip** and a **right-hand detail panel**. The phone layout keeps working as today.

## Read first
- `AGENTS.md` §4 (progress formula, status bands, "never show progress by colour alone"), §5 (tokens only), §8 (motion).
- `components/graph/GraphScreen.tsx`, `components/graph/layout.ts`, `components/graph/types.ts`,
  `components/graph/GraphSkeleton.tsx`, `components/graph/GraphError.tsx`, `app/(app)/graph/page.tsx`.
- `lib/progress/index.ts` — the ONLY place progress maths lives. It has no server imports, so client code may import
  `computeUnitProgress`, `computeSubjectPercent`, `getProgressStatusBand` from `@/lib/progress`. Never re-implement
  the formula. A topic's note count = how many `data.notes` have that topic in `topicIds`.
- `app/globals.css` — the graph section (`.g-edge`, `.g-node`, `.g-dot`, `--w-graph`, etc., around the
  "graph: tree of subject → units → topics" comment) and the existing tokens (lime, accent, line, muted, surface, ink,
  radii, durations, easings). Look at how other screens use them (e.g. `components/home/HomeScreen.tsx`) and copy that style.

## What to build

### A. Progress numbers (no new data needed)
- `GraphData` already has topics with `covered` and notes with `topicIds`. Compute per unit:
  covered topics, total topics, unit % (`computeUnitProgress` with per-topic note counts), and the subject %
  (`computeSubjectPercent`). Status word from `getProgressStatusBand`: `not_started` → "Not started",
  `low` → "Low", `in_progress` → "In progress", `mastered` → "Mastered". Put this in a small pure helper
  (e.g. `components/graph/progress.ts`) that only calls `@/lib/progress`.
- Percentages are shown as whole numbers ("57%") and ALWAYS next to the status word (never colour alone).

### B. Woven lines (idea 4) — all sizes
- Tree edge unit → topic: "woven" when the topic is covered. Edge subject → unit: woven when the unit has at least
  one covered topic.
- Woven edges: solid lime, slightly thicker than today (new token, e.g. `--g-stroke-woven`). Not-woven tree edges:
  thinner, `line`/muted colour. Note edges keep today's dashed accent look.
- Add the classes in the graph section of `app/globals.css` (e.g. `.g-edge.is-woven`). Respect the existing
  build-in animation and `prefers-reduced-motion` rules there.
- Update the legend: add "Covered path" (short solid lime line) next to the existing items.

### C. Hover card (idea 5) — desktop pointer + keyboard focus
- On `lg:` with a fine pointer, hovering a node (and focusing it with Tab — nodes are already focusable) shows a small
  floating card next to the node (above or right of it, kept inside the graph area). Hide on leave/blur/Escape.
- Content by kind:
  - Subject: name · "46% · In progress" · "14 of 30 topics covered".
  - Unit: "Unit 3 · <title>" · "57% · In progress" · "4 of 7 topics covered" · "3 notes".
  - Topic: title · "Covered" or "Not covered yet" · "2 notes" / "No notes yet".
  - Note: title · "Linked to 2 topics · 1 note".
- Style: `bg-surface border border-line rounded-sm shadow-float`, mono uppercase kind label like other cards,
  fade/scale in with the existing duration + easing tokens; no motion when reduced motion is on.
- `pointer-events: none` on the card so it never blocks the graph. Phone (touch) never shows it: tapping keeps using
  today's info sheet, whose text now includes the same progress line (e.g. unit line "57% · In progress · 4 of 7 covered").

### D. "Show what's left" switch (idea 6) — all sizes
- A toggle next to today's Notes/Syllabus mode toggle (same pill style, `aria-pressed`). When on: covered topics,
  woven edges and notes linked only to covered topics are dimmed (reuse `.is-dim` / `--o-dim`), uncovered topics keep
  full strength and their label turns `text-ink` bold. Units/subject stay visible.
- When everything is covered and the switch is on, show a calm line: "Nothing left in <subject> — every topic has a note."

### E. Desktop layout (`lg:` and up)
- Page uses the full width: replace `lg:max-w-graph` with a wide layout (add a token e.g. `--w-graph-wide: 1600px`
  and centre it), side padding from existing spacing scale.
- **Summary strip** above the graph: subject chips (existing nav), then a row with the big subject % (same type style
  as the Home "Semester progress" number), the status word, "14 of 30 topics covered", a thin progress bar (lime fill
  on `line` track, like Home), and **"Next up: <first uncovered topic in unit order>"** linking to
  `/notes/new?topic=<id>`. Hide "Next up" when all topics are covered.
- **Two columns:** graph area (flexible, takes the rest) + **detail panel** on the right (new token, e.g.
  `--w-graph-panel: 20rem`), sticky at the top while the page scrolls.
- The graph SVG scales to fill the graph column's width (keep the `viewBox`; let width be 100%, height auto) instead
  of being a fixed 900 px. Labels must stay readable: if the column is very wide, cap the SVG at a sensible max so text
  doesn't become huge (token). Horizontal scrolling only if the column is narrower than `--w-graph-min`.
- **Detail panel content** (replaces today's inline info row on desktop):
  - Nothing selected: the subject's overview — % + status word, then each unit as a row: "Unit n · title", mini bar,
    "x/y" and %; clicking a unit row selects that unit in the graph.
  - Unit selected: kind label, title, % + status word + bar, its topics as a list with a tick (covered) or empty
    circle (not covered) + text label "Covered"/"Not yet" for screen readers, then linked notes (links to
    `/notes/<id>`), then a button "Write a note on the next topic" → `/notes/new?topic=<first uncovered topic>`.
  - Topic selected: title, Covered / Not covered yet, its notes (links), button "Write a note on this" →
    `/notes/new?topic=<id>`.
  - Note selected: title, the topics and notes it links to, button "Open note".
  - Subject selected: same as the nothing-selected overview.
  - A small "Clear" button when something is selected; Escape also clears (already wired).
- Tablet 768 px: single column, summary strip on top, graph full width, panel content below the graph.
- Phone 390 px: keep today's layout (sideways-scrolling SVG + floating sheet), but with the woven lines, the
  "Show what's left" switch and the progress line in the sheet.

### F. States
- Loading: update `GraphSkeleton.tsx` so on `lg:` it shows the summary strip + two-column shape (grey blocks), phone unchanged.
- Empty (no units): keep today's message. Error: keep `GraphError.tsx`.
- 0% subject: summary reads "0% · Not started", "Next up" = first topic.

## Rules
- Tokens only: no hex codes, no arbitrary `[...]` values in components. New sizes/strokes/widths go in `app/globals.css`
  next to the existing graph tokens, each with a short comment. Only add to `app/globals.css` — do not change or
  reorder existing tokens, and do not touch the light/dark colour blocks.
- No `any`. Client component stays client; no imports from `lib/db`, `lib/auth/server` or `lib/ai` in components.
- Keyboard: every new control focusable with visible focus; the hover card also appears on focus; panel rows are buttons.
- Reduced motion: no transforms/fades when `prefers-reduced-motion: reduce`.
- Keep comments short and in plain English. Keep functions small; split `GraphScreen.tsx` into a few files in
  `components/graph/` if it grows past ~500 lines (e.g. `GraphPanel.tsx`, `GraphHoverCard.tsx`, `GraphSummary.tsx`).
- Do not change the data query (`lib/db/queries/graph.ts`) — everything needed is already in `GraphData`.
- No new dependencies.

## Steps
1. Read the files above. Write down in REPORT.md the current desktop measurements you are replacing.
2. A (progress helper) → B (woven lines + legend) → D (switch) → E (desktop layout + panel + summary) → C (hover card) → F (states).
3. Re-read your diff for: hex/arbitrary values, `any`, colour-only progress, missing focus styles, reduced motion.
4. Write `REPORT.md` (what you built, files changed, new tokens, any assumption, anything not done) and print TASK COMPLETE.

## Done when
- [ ] Desktop 1440 px: full-width two-column layout, summary strip with % + status word + "Next up", graph fills its column, detail panel works for every node kind.
- [ ] Woven lime lines on covered paths at every size; legend updated.
- [ ] Hover card on desktop (hover + keyboard focus), never on touch.
- [ ] "Show what's left" switch works on phone and desktop, with the all-covered message.
- [ ] Phone 390 px layout still works (sideways scroll, floating sheet shows the progress line).
- [ ] Skeleton updated; empty + error states kept; reduced motion respected.
- [ ] Tokens only, no `any`, only files_allowed touched. REPORT.md written, TASK COMPLETE printed.
