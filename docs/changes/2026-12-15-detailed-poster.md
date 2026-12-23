# Detailed poster (launch look, more content, big type)
- Date / tool + model / branch: 2026-12-15 / Claude Code, Sonnet 5.5 (advisor consulted) / main folder (uncommitted)
## What changed
- `docs/academic/poster/weave-poster-detailed.html` (new): A1 landscape, 4 columns (violet hero | problem, features, progress model | screens, architecture, reminders | data model, tech, status). All diagrams are HTML boxes, so every label has a real size.
- `docs/academic/poster/render-detailed.cjs` (new): renders `Weave-Poster-Detailed-A1.pdf` and `Weave-Poster-Detailed-preview.png`, and checks that no text is under 24pt and that columns fit. Result: no text under 24pt, all columns fit.
- Earlier posters untouched: `weave-poster.html` (dense) and `weave-poster-launch.html` (minimal).
## Design decisions
- Text 28-36pt, headings 54pt, wordmark 152pt. About 300 words (dense poster about 450, launch poster about 70).
- Same launch look (violet, lime, black, cream), not the app tokens.
## Facts checked before printing
- 19 tables (schema), 44 subjects / 220 units / 1,103 topics / 270 students (live Neon `main`, read-only count), 70 tests pass (`vitest run`), Next.js 16.4.6, React 19.3.0, Tailwind 4.3.3 (`package.json`). After advisor review the status numbers were changed to Semester 5 only (8 subjects, 40 units, 203 topics for CSIT, read-only query) and "270 sample students"; the demo login line was added under the QR code (from HANDOFF, not tested on the login page).
- No `vercel.json` exists, so the reminder job has no schedule yet: the poster says "Reminder schedule and faculty tools" are in progress and does not say "hourly". Old poster and paper claim hourly: needs fixing when the schedule is set.
- Motion/GSAP are not in `package.json`, so they are not listed. `npm run lint` currently has 12 errors (`require()` in `.cjs` scripts), so no "0 lint errors" claim.
## Not done / follow-ups
- Not committed. Update the poster numbers and the "In progress" line once faculty tools and the schedule land.

## Update: minimal version (same day, user asked for less content and bigger type)
- `weave-poster-detailed.html` rewritten: about 120 words (was about 300). Removed: "Built with", the architecture detail, the long problem/feature sentences, the iPhone note, the Semester row, 3 of the 6 status numbers and the sample-students number. Reminders moved to the last column. 2 larger phones instead of 3.
- Type is bigger: body 36pt (was 30), feature/box titles 40-44pt, headings 64pt (was 54), numbers 76pt (was 56). `render-detailed.cjs` now fails any text under 28pt (was 24pt): none found.
- The previous detailed version is kept as `weave-poster-detailed-v1.html` and `Weave-Poster-Detailed-v1-A1.pdf`.
