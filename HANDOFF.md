# HANDOFF — start here (new session)

> Last updated 2026-12-16, after merging PR #28 (`docs/er-diagram-page`) and the desktop UI + theme PR (`feat/desktop-ui-theme-notes`).
> Read this, then `AGENTS.md`, `CLAUDE.md`, `NOTES.md` (decision log) and the newest files in `docs/changes/`. Update this file at the end of each session.

## Where we are
- **App:** **Weave**, a student PWA for the CSIT department: syllabus with progress, private linked notes, assignments with countdowns, notifications.
- **Current scope (user, 2026-12-10):** this version is **Semester 5 (RGPV), mock data only**. No real data import. CSV import, semester switcher, materials moved to "Later".
- **Live:** https://weave-sigma-sepia.vercel.app (public). Demo sign-in: `demo.student@weave.test` (Aarav Sharma, CSIT-2, sem 5, no code needed). `weave-adarz.vercel.app` is behind Vercel login; share only sigma-sepia.
- **Team progress page:** https://weave-sigma-sepia.vercel.app/team/index.html (static, `public/team/index.html` + `public/team/data.js`). **Update `data.js` after each merge** (statuses, `meta.commit`, `lastUpdated`).
- **Pitch deck:** https://weave-sigma-sepia.vercel.app/deck/index.html (source `public/deck/`).
- **ER diagram:** https://weave-sigma-sepia.vercel.app/er/index.html (source `public/er/index.html`, merged in PR #28).
- **Repo:** https://github.com/adarzhpathade/weave (public; squash-merge). Every merge to `main` auto-deploys (Vercel project `weave`, team `adarz`).
- **Built and working (student side):**
  - Email-code sign-in (`demo.student@weave.test` demo bypass).
  - **Theme switch (`u1`):** Light/dark toggle in `NavPill` with circle reveal (`app/globals.css`, `app/layout.tsx`, `ThemeToggle.tsx`, `useTheme.ts`), persisted in `localStorage["weave-theme"]`.
  - **Home (redesigned):** Dark `Due Next` hero card (minute-precision calm countdown, no seconds), Semester 5 progress summary card with tappable subject pills, deduplicated `Also This Week` rows, `Keep Writing` card + `+ New`, tappable avatar → `/profile`.
  - **Menu & shell:** Floating nav pill expands upward into a rounded rectangle on both phone (`366px`) and desktop (`480px`), following light/dark theme (`bg-surface border-line text-ink`) with original numbered accordion rows (`01 Home`–`05 Profile`), semester switcher removed for now, bell panel (`NotificationsPanel`), global scrollbars hidden (`app/globals.css`).
  - **Notes (desktop-ready):** Full-width variable-size bento grid on `/notes` with subject filter pills; 2-column desktop Note Editor (`NoteEditorScreen.tsx`) with wide left-center `bg-surface` sheet (Title, Links, inline Markdown toolbar, `Write / Split / Preview`, Body) and right-hand clickable `Table of Contents` + backlinks + delete.
  - **Other screens:** Subjects → units → topics (official RGPV Sem 5 syllabus live), Assignments (list, calendar, sheet), Profile, Graph (SVG tree), PWA (manifest, offline page, SW), push subscriptions + "Remind me" + deadline reminder cron (`/api/cron/push-reminders`).
- **Student-side / desktop gaps:**
  - **Desktop responsiveness still to do:** `Subjects`, `Assignments`, `Profile`, and `Graph` still need desktop layout polish (we started with Menu + Notes + Editor).
  - Onboarding "confirm your details" screen, Install button in Profile, semester switcher design (figuring out later).
  - PYQ screen inside Subject → Unit (after PR #27 merges) and faculty screens (after `f1`/`f2`).

## Open PRs
- **#27** `feat/s2-sem5-pyqs` (Farhin Khan): Semester 5 PYQ table (`pyq_questions`), seed data, and queries (`getUnitPyqs`, `getSubjectPyqCounts`). `MERGEABLE`, Vercel checks green — **review and squash-merge next session, then run `npm run db:seed` on `main`**.

## Team (Team DevZ) and backend split
| Who | GitHub | Owns | Tasks (in order) | Neon branch |
|---|---|---|---|---|
| Adarsh Pathade | `adarzhpathade` (owner) | Lead, design, frontend, review | — | `main` |
| Aashi Bindal | `AashiBindal` (has access) | Push + notifications | b1 ✅, b2 ✅, b3 ✅ (PR #17 merged), next: announcements in the bell (task file not written yet) | `dev-teammate` |
| Aashi Sajjan | `aashi421` (invited) | Faculty tools | **f1 faculty demo sign-in + `faculty_teaching`**, then f2 assignments/marking/class progress (after f1) | `dev-aashi-sajjan` (`br-dark-hat-biepsdpd`) |
| Farhin Khan | `farhinkhan22` (has access) | Sem 5 syllabus + PYQs | s1 ✅ (PR #25 merged, live seeded), **s2 PR #27 open for review** | `dev-farhin` (`br-patient-surf-bio4n349`) |
- Teammates work in **Antigravity IDE** (Gemini) with the prompt in `tasks/BACKEND_START_HERE.md`. They open PRs; Adarsh reviews and merges.
- **Env files** for Aashi Sajjan and Farhin: `E:\Projects\College  Hackathons\weave-share\aashi-sajjan.env.local`, `farhin.env.local` (outside the repo).

## How we work (user rules — don't re-ask)
- Work fast during interactive UI iteration: don't run full check loops after every small tweak — run `typecheck` / `eslint` / `test` / `build` when ready to verify/commit.
- Reply in simple English. Decide implementation details, log them in `NOTES.md`. Ask before public or irreversible actions.
- Keep `app/globals.css` tokens as the source of truth (no hex codes or arbitrary `[...]` values in components).
- `gh` via PowerShell; squash-merge PRs to `main`.

## Data and secrets
- **Neon** project `proud-sky-40049407` (Singapore). Branches: `main` (live), `backup-pre-s1-2026-12-13` (safety backup), `dev-teammate`, `dev-aashi-sajjan`, `dev-farhin`.
- **Security:** `dev-teammate` still has the **same `neondb_owner` password as `main`** (inherited). Recommended: reset it and send Aashi Bindal a new env file.
- Secrets only in git-ignored `.env.local` and on Vercel. Never print secret values.
- **After PR #27 merges:** re-seed `main` (`npm run db:seed`, idempotent) so the live app gets Sem 5 PYQs.

## Uncommitted local files (left untouched intentionally)
- `docs/academic/paper/*` (15 Dec placeholder cleanup + IEEE ref numbering) & `docs/academic/poster/*` (08 Dec + 15 Dec detailed/launch posters) & `docs/academic/diagrams/` & `docs/changes/2026-12-15-*.md` — kept local for Adarsh to review/commit separately.
- `docs/academic/poster-technical/` (another team's poster, "Bro X Code") and `docs/academic/flow/` — kept local; ask before committing or deleting.
- `tasks/team-page-tasks.md`, `tasks/team-progress.md`, `tasks/u1-theme-switch.md` — completed task specs kept local.

## Next steps
1. **Review & merge PR #27** (`s2` Sem 5 PYQs from Farhin), then re-seed live Neon `main` (`npm run db:seed`) and build the PYQ view inside Subject → Unit.
2. **Continue desktop responsiveness:** adapt `Subjects`, `Assignments`, `Profile`, and `Graph` for wide desktop viewports cleanly.
3. **Cron schedule:** set up a recurring trigger for `/api/cron/push-reminders` (`Authorization: Bearer <CRON_SECRET>` — `CRON_SECRET` is set on Vercel; Hobby allows daily crons in `vercel.json`, hourly/30-min needs Pro or an external cron ping).
4. **Faculty & notifications:** check on Aashi Sajjan (`f1`/`f2`) and write Aashi Bindal's next task file (teacher announcements in the bell panel).
5. **Repo housekeeping:** ignore `docs/academic/**` in `eslint.config.mjs` (pre-existing `.cjs` `require()` errors), decide on committing/deleting local `docs/academic/` files, and decide on `dev-teammate` password reset.
