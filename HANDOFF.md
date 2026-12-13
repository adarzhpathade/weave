# HANDOFF — start here (new Claude Code session)

> Last updated 2026-12-13, after merging PR #25 (s1 official Sem 5 syllabus) and PR #17 (b3 deadline reminders) at `efef292`, and re-seeding live `main`.
> Read this, then `AGENTS.md`, `CLAUDE.md`, `NOTES.md` (decision log) and the newest files in `docs/changes/`. Update this file at the end of each session.

## Where we are
- **App:** **Weave**, a student PWA for the CSIT department: syllabus with progress, private linked notes, assignments with countdowns, notifications.
- **Current scope (user, 2026-12-10):** this version is **Semester 5 (RGPV), mock data only**. No real data import. CSV import, semester switcher, materials moved to "Later".
- **Live:** https://weave-sigma-sepia.vercel.app (public). Demo sign-in: `demo.student@weave.test` (Aarav Sharma, CSIT-2, sem 5, no code needed). `weave-adarz.vercel.app` is behind Vercel login; share only sigma-sepia.
- **Team progress page:** https://weave-sigma-sepia.vercel.app/team/index.html (static, `public/team/index.html` + all content in `public/team/data.js`). Shows % done (computed: done = 1, in progress = ½, next = 0, later not counted), deadline countdown, everyone's tasks, how-to steps, code map of every file with GitHub links. **Update `data.js` after each merge** (statuses, `meta.commit`, `lastUpdated`, deadline).
- **Pitch deck:** https://weave-sigma-sepia.vercel.app/deck/index.html (source `public/deck/`).
- **Repo:** https://github.com/adarzhpathade/weave (public; squash-merge). Every merge to `main` auto-deploys (Vercel project `weave`, team `adarz`).
- **Built and working (student side):** email-code sign-in, Home, menu pill + full-screen menu, bell panel, Subjects → units → topics (official RGPV Sem 5 syllabus live), Notes (editor, auto-save, links, backlinks, search, filters), Assignments (list, calendar, sheet), Profile, Graph (SVG tree), PWA (manifest, offline page, SW), push subscriptions + "Remind me" + deadline reminder cron (`/api/cron/push-reminders`).
- **Student-side gaps (Adarsh / workers):** verify `u1-theme-switch` in browser (built in `../weave-wt/u1-theme-switch` and copied into main folder), onboarding "confirm your details" screen, Install button in Profile. PYQ screen (after s2) and faculty screens (after f2) are frontend work for us.

## Open PRs
- None open (`#25` s1 and `#17` b3 both squash-merged 2026-12-13; `#22`, `#21`, `#19`, `#23`, `#24` previously merged).

## Team (Team DevZ) and backend split
| Who | GitHub | Owns | Tasks (in order) | Neon branch |
|---|---|---|---|---|
| Adarsh Pathade | `adarzhpathade` (owner) | Lead, design, frontend, review | — | `main` |
| Aashi Bindal | `AashiBindal` (has access) | Push + notifications | b1 ✅, b2 ✅, b3 ✅ (PR #17 merged), next: announcements in the bell (task file not written yet) | `dev-teammate` |
| Aashi Sajjan | `aashi421` (invited) | Faculty tools | **f1 faculty demo sign-in + `faculty_teaching`**, then f2 assignments/marking/class progress (after f1) | `dev-aashi-sajjan` (`br-dark-hat-biepsdpd`) |
| Farhin Khan | `farhinkhan22` (has access) | Sem 5 syllabus + PYQs | s1 ✅ (PR #25 merged, live seeded), next: **s2 PYQs (`pyq_questions`, last 5 exams, unit-tagged)** | `dev-farhin` (`br-patient-surf-bio4n349`) |
- Teammates work in **Antigravity IDE** (Gemini) with the prompt in `tasks/BACKEND_START_HERE.md`. They open PRs; Adarsh/Claude review and merge.
- **Env files** for Aashi Sajjan and Farhin: `E:\Projects\College  Hackathons\weave-share\aashi-sajjan.env.local`, `farhin.env.local` (outside the repo; own DB passwords, generated session/cookie secrets, dummy AWS values). Tested: env schema passes, DB connects. The user sends them privately.
- Decisions logged: all 6 Sem 5 electives covered until the college's offered electives are known; PYQs don't count toward progress; PYQs show inside Subject → Unit; faculty sign-in is demo-only for now (`demo.faculty@weave.test`).

## How we work (user rules — don't re-ask)
- **Today's mode (2026-12-10):** (1) Adarsh + Claude decide style and approach together; Claude recommends. (2) Implementation goes to **agy workers** or cheap subagents. (3) Bulk work = agy workers in parallel, then Claude verifies (diff, checks, Playwright screenshots at 390 / 1280 px).
- **agy models available on this account: only `gemini-4-hydrogen-{low,medium,high,xhigh}`** (no Argon/Neon). Use `hydrogen-xhigh` for big/visual work, `hydrogen-high` for medium. Both page tasks today went well first try (~4 min each).
- Launch: `nohup ./spawn.sh agy <task> &`; wait: `./watch.sh wait 600` (run in background); review: `./watch.sh check <task>`. Workers have no shell: Claude runs checks/screenshots. Playwright from scratch scripts needs `NODE_PATH=<repo>/node_modules`.
- Worktree `../weave-wt/team-progress` and `../weave-wt/team-page-tasks` still exist (page work, done). Remove with `cmd /c rmdir <wt>\node_modules` then `git worktree remove <wt>`.
- `gh` via the PowerShell tool. Opening PRs is fine; **merging needs the user** (classifier).
- Design source of truth = `design/ui-kit/index.html` + `app/globals.css`. No dot-matrix numbers, no italic/coloured second words, no playful shapes, no cards on Home.
- Reply in simple English. Decide implementation details, log them in `NOTES.md`. Ask before public or irreversible actions.

## Data and secrets
- **Neon** project `proud-sky-40049407` (Singapore). Branches: `main` (live), `backup-pre-s1-2026-12-13` (safety backup created 2026-12-13 before s1 re-seed), `dev-teammate`, `dev-aashi-sajjan`, `dev-farhin`. Each branch has its own Neon Auth.
- **Security:** `dev-teammate` still has the **same `neondb_owner` password as `main`** (inherited). Recommended: reset it and send Aashi Bindal a new env file (asked the user, no answer yet). The two new branches already have their own passwords.
- Secrets only in git-ignored `.env.local` and on Vercel. Never print secret values.
- `main` was re-seeded 2026-12-13 after s1 merged (10 old extra topics pruned, 0 linked kept). Re-seed `main` again (`npm run db:seed`) after s2 merges so the live app gets Sem 5 PYQs.

## Academic (from 2026-11-24 / 12-08 sessions)
- Paper `docs/academic/paper/` (author block still placeholders: use the 4 DevZ names; college = Acropolis Institute of Technology and Research, Indore). Results (Lighthouse, k6, SUS) still placeholders; never invent numbers.
- Poster redesigned 2026-12-08 (`docs/academic/poster/`, Acropolis logo, 9 sections): **uncommitted** in the main folder.
- `docs/academic/poster-technical/` (another team's poster, "Bro X Code") and `docs/academic/flow/` (unknown origin): **uncommitted, ask the user** before committing or deleting.

## Next steps
1. Fix ESLint ignoring `docs/academic/*.cjs` (`@typescript-eslint/no-require-imports`), verify `u1-theme-switch` in the browser (390 / 1280 px), clean up the duplicate uncommitted copy in the main folder, and open its PR.
2. Set up a recurring trigger for `/api/cron/push-reminders` (`Authorization: Bearer <CRON_SECRET>` — `CRON_SECRET` is already configured on Vercel; Hobby plan allows daily crons in `vercel.json`, so hourly/30-min needs Pro or an external cron service).
3. Review f1 (Aashi Sajjan) and s2 (Farhin) PRs when they arrive. Update `public/team/data.js` statuses after each merge.
4. Write the task file for Aashi Bindal's next task (teacher announcements into the bell panel).
5. Frontend (agy workers): onboarding confirm screen, Install button in Profile; later PYQ list in Subject → Unit and faculty screens.
6. Decide with the user: uncommitted academic files (`docs/academic/poster/` redesign, `poster-technical/`, `flow/`); `dev-teammate` password reset; which Sem 5 electives the college offers (cuts Farhin's s2 work).
