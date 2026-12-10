# Team progress page
- Date / tool + model / branch: 2026-12-10 / agy gemini-4-hydrogen-xhigh (worker), Claude Code Opus 5.5 (review) / docs/team-progress

## What changed
- `public/team/index.html`: new static page for the team: progress by area, team + GitHub access, backend split, 7 "how it works" explainers, code map of all 182 files (each links to GitHub, with search), start-here steps, glossary.
- `public/team/data.js`: all page content as `window.WEAVE_TEAM`; edit this file to update the page.
- `docs/changes/2026-12-10-team-progress.md`: this file.

## Design decisions
- Same look as `public/deck/index.html`: paper background, ink, lime accent, Urbanist + JetBrains Mono, hairlines. Colours copied from `app/globals.css` into CSS variables at the top of the page.
- Static file in `public/`, so it is public at `/team/index.html` (no login), like the deck. Works from file:// too.

## Assumptions
- Backend split: Aashi Bindal = push + notifications, Aashi Sajjan = faculty tools, Farhin Khan = admin + data (proposed by the orchestrator, user to confirm).
- Aashi Sajjan and Farhin Khan shown as "invite pending" until their GitHub usernames are known.

## Not done / follow-ups
- Update `data.js` when usernames arrive and after each merge (lastUpdated, commit, statuses).
- Optional: a script that regenerates the file list and date from git.
