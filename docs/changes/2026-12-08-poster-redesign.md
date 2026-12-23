# Poster redesign (minimal, Acropolis logo)
- Date / tool + model / branch: 2026-12-08 / Claude Code (Opus 5.5) / docs/handoff-2026-11-24-evening (uncommitted)

## What changed
- `docs/academic/poster/weave-poster.html`: redesigned A1 poster. 14 sections → 9. Removed Security & privacy, Stakeholders, Methodology, Sign-in sequence, Grounded AI tutor (planned), testing targets table and the 01–14 section numbers. Added the institution strip with the Acropolis logo. 3 columns (1 : 1.62 : 1) instead of 4; 5 phone screens (added Assignments); simpler architecture diagram (phone → Next.js on Vercel → Neon / Neon Auth / push services); data model reduced to 10 key tables; deadline reminders as a 4-step flow; "Where it stands" with real numbers only.
- `docs/academic/poster/acropolis-logo.png`: 2048 × 405 transparent logo from acropolis.in (the copy in the resume folder is only 189 px wide, too blurry for A1).
- `docs/academic/poster/render-poster.cjs`: prints per-column content vs box height to catch overflow.
- `docs/academic/poster/Weave-Poster-A1.pdf`, `Weave-Poster-preview.png`: re-rendered.

## Design decisions
- Followed impeccable (pbakaus/impeccable) rules: no section numbers or eyebrow labels, fewer type roles, mono only for code/table names, one strong accent (lime) used for the key items, more space between groups than inside them, no claims without data (no Lighthouse/k6 numbers until measured).
- Body type 21 pt, headings 37 pt, wordmark 150 pt; spacing scale 1.5/3/5/8/12/18 mm.
- Progress model shows the formula as it works today (no quizzes yet: unit = covered ÷ total).

## Assumptions
- College name written as "Acropolis Institute of Technology and Research, Indore".

## Not done / follow-ups
- Left column has more white space than the others; fine for a minimal poster, could take a larger data model if wanted.
