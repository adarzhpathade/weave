# Release of the teacher app, graph, dark palette and Notes; academic documents
- Date / tool + model / branch: 2026-12-23 · Claude Code (Opus 5.6) · `docs/academic-and-handoff-2026-12-23`

## What changed
- Merged and deployed: #31 (teacher app), #30 (graph), #32 (dark palette), #33 (Notes wall).
- Live database: migration `0001_useful_shriek` applied before the merge.
- `docs/academic/**` — paper, abstract, posters, diagrams, flow page, implementation document and project report, committed as they were (work of 2026-12-08 to 2026-12-18, see those change files).
- `public/deck/index.html`, `public/er/index.html` — guide and coordinator credits; ER attribute `current_semester`.
- `tasks/*.md` — task files of the teacher app and the graph canvas.
- `eslint.config.mjs` — ignores `docs/academic/**` (render scripts, not app code).
- `HANDOFF.md` rewritten; `NOTES.md` has the 18 Dec and 23 Dec decisions.

## Design decisions
- None new in this branch.

## Assumptions
- See `NOTES.md`, 2026-12-23.

## Not done / follow-ups
- Paper claims (AI tutor, load test, usability study) are unchanged and wrong today; waiting for the user.
- Real teachers and their classes are not on live.
- `public/team/data.js` is not updated.
