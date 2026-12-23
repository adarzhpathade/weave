---
branch: feat/t14-marking-narrow
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/marking/MarkingScreen.tsx, components/faculty/marking/MarkingSide.tsx, components/faculty/marking/MarkingSkeleton.tsx
subagents: not-allowed
shell: no
---

# t14 — Marking below 1280 px: the Find box must be on the first screen

## Problem
At >= 1280 px (`xl`) the page is right: do not change it. Below `xl`, the whole side panel (papers left, bar, fill button, average, keys, instructions) stacks ABOVE the
Find box, so at 1024x768 the Find box is under the fold and on phones the teacher scrolls past everything on every visit.

## Wanted below `xl`
1. Above the Find box only a compact summary: papers left (smaller display number + "papers left"), the `MarkBar` with legend, and the "Mark the other N as submitted" button.
   At `md` and up these sit in ONE row (number · bar grows · button), about 64 px tall; on phones: number and button on one row, bar under it.
2. Average, Keys and Instructions come AFTER the student table (Keys stay hidden on phones as now).
3. At 1024x768 the Find box and at least two student rows are visible without scrolling.
4. One source of truth: same stats and same `onFillRemaining` handler, no duplicated logic. A duplicated block hidden by CSS must use `hidden`/`xl:hidden` (display none), so
   screen readers and keyboard never meet the same button twice.
5. Update `MarkingSkeleton.tsx` to the same shape. No new tokens, no hex, no arbitrary values, no `any`. Keyboard behaviour and state logic stay untouched.

Finish with REPORT.md, then print TASK COMPLETE.
