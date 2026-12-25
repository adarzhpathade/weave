# HANDOFF — start here (new session)

> Last updated 2026-12-26. Previous handoff: 2026-12-23.
> Read this, then `AGENTS.md`, `CLAUDE.md`, `NOTES.md` (decision log) and
> `docs/changes/2026-12-26-integration-and-note-fixes.md`.
> Update this file at the end of each session.

## Where we are
- **App:** **Weave**, a PWA for the CSIT department: student app, teacher app, admin app, AI features.
- **Scope (user, 2026-12-10):** Semester 5 (RGPV), mock data only.
- **Live:** https://weave-sigma-sepia.vercel.app (public) runs the release of 2026-12-23 plus the New note fix (PR #35, merged 2026-12-26, live pages checked). Demo student `demo.student@weave.test`, no code. Every merge to `main` deploys (Vercel project `weave`, team `adarz`).
- **Repo:** https://github.com/adarzhpathade/weave (public; squash-merge).
- **Faculty credits (user rule):** every academic doc names Guide **Prof. Shweta Gupta** and Coordinators **Prof. Chanchal Bansal**, **Prof. Nidhi Nigam**.

## Ready, not released: branch `feat/ai` (worktree `../weave-wt/faculty-app`)
One branch holds everything since the last release:
- **AI:** teacher Materials (PDF), tutor with sources, quizzes. Details: `docs/ai.md`.
- **Admin app** `/admin`: students, teachers, syllabus, classes, CSV import. Details: `docs/admin.md`.
- **Student finish:** onboarding with electives, offline notes, install and update messages, announcement switch, rate limits, security headers.
- **Graph:** pan and zoom.
- **Note fixes:** a second "New note" opened the previous note and overwrote it, and a new note jumped to reading view after its second save. Both are **fixed on the live app** since PR #35; `main` is merged into this branch.

**Checked on 2026-12-26 (dev database, production build, fake AI provider):** types, lint, 416 unit tests, 8 repo end-to-end tests (phone + desktop), and browser tests of onboarding, offline notes, conflicts, update toast, quiz, PDF upload, tutor and chats, admin work, teacher forms and marking.

**Not tested:** real AI answers (no keys), push on a real phone, install on iOS, load test, Lighthouse, a real email code.

### Release steps (each needs a yes from the user)
1. Live database: apply `0002_dear_captain_britain`, then `0003_student_finish`. Do this **before the push**: Vercel previews use the live database, and a preview without these tables shows errors. The current live app does not use the new tables.
2. Push `feat/ai`, open the PR.
3. Vercel: Groq and Gemini keys. Without them the AI pages say that AI is not set up; the rest works.
4. Merge (this deploys). Create the first admin with `lib/db/createAdmin.ts` (`docs/admin.md`).
5. The admin adds the teachers in `/admin/teachers`; test one marking page with a real code.
6. Reminder schedule for `/api/cron/push-reminders`, 8 AM Asia/Kolkata. It sends pushes to real devices.
- **Never run `db:seed` on live.** Keep `DEMO_FACULTY_EMAIL` and `DEMO_ADMIN_EMAIL` unset in Production **and Preview** on Vercel (those accounts sign in without a code).
- Existing students see the onboarding once after the release (`students.onboarded_at` is empty).

### Rules of the teacher UI (user decisions, do not change)
- The floating pill that expands into the menu stays at every width. No sidebar.
- Pages use the full width. Clicking a row slides a panel out from the right (`components/faculty/ui/SidePanel.tsx`).
- Before a layout or nav change across several pages: restate it in 2–3 lines and wait for a yes.
- Desktop first; phones work but are not polished.

## Other work
1. **PR #27 (PYQs, Farhin):** merge `main` in after the release, renumber its migration to `0004`, resolve `relations.ts`, `seed/index.ts`, `queries/index.ts`, `NOTES.md`. Its data must reach live through a targeted insert, not the full seed.
2. **Aashi Sajjan:** tasks f1, f2 and the admin import are built. Give a new task.

## Known gaps
- "Read" on an announcement counts only after the student taps "Mark all read".
- Reading a notification while writing a new note reloads that page into reading view. Nothing is lost.
- New pages with a form need `components/ui/FreshOnReturn.tsx` (Next keeps left pages alive).

## Open questions for the user
1. Teacher names, emails, subjects and divisions. Real submission date?
2. **Paper overclaims:** the paper and abstract claim a 200-user load test and a usability study. Neither was done. Reword as planned work? Do not submit the paper until then. Old numbers in the posters too.
3. Report chapter 3 says no formal student survey was done: true?
4. Keep the department name in all documents, or remove it as in paper III-A?
5. Desktop redesign of Subjects, Assignments and Profile: wanted?

## Next steps
1. User tries the build locally → release steps above.
2. Real keys → check answer quality, the off-topic limit (0.6), quiz quality, Groq to Gemini fallback.
3. Load test (`tests/load/`), Lighthouse, accessibility.
4. Paper and poster corrections. PR #27.

## Local setup
- **Run it:** worktree `../weave-wt/faculty-app` has its own `node_modules` and a `.env.local` for the **dev** database. `npx next build && npx next start -p 3147`. Sign in without a code: `demo.student@weave.test`, `demo.faculty@weave.test`, `demo.admin@weave.test`.
- **End-to-end tests:** `E2E_BASE_URL=http://localhost:3147` and the three `DEMO_…_EMAIL` variables, then `npx playwright test --workers=2`.
- **The root checkout's `.env.local` points at the LIVE database and storage**, and `spawn.sh` copies it into worker worktrees. Never run seed, tests that write, or experiments there. Vercel previews also use the live database.
- Pages look slow locally (1 to 5 s) because data comes from Singapore. The live app runs in the same region as the database.
- `git stash list` in the root checkout: "pre-release working copy 2026-12-23" is a safety copy. Drop it when the user agrees.
- `docs/academic/poster-technical/` and `docs/changes/2026-11-24-technical-poster.md` stay uncommitted on purpose: another team's poster.
- About 40 finished worktrees and their branches can be removed after a yes from the user. Several `node_modules` are junctions into `faculty-app`: remove them only with `cmd /c rmdir`. Keep `faculty-app`.

## How we work (user rules — don't re-ask)
- Simple English. Decide implementation details, log them in `NOTES.md`. Ask before public or irreversible actions.
- Claude plans, reviews and tests; workers write the code: `gemini-4-hydrogen-high` through agy (`subagents: not-allowed`), cheap Claude models when agy is out of quota. No subagents unless the user asks.
- Tokens in `app/globals.css` only. Hairline dividers, not white boxes, on desktop.
- `gh` through PowerShell. Claude CLI sign-in expires between 24 and 27 Dec 2026: the user runs `claude auth login`.

## Data and secrets
- Neon project in Singapore: `main` (live), dev branches for the team, backup `backup-pre-s1-2026-12-13`.
- `dev-teammate` still shares the live owner password: reset it and send Aashi Bindal a new env file.
- Secrets live only in git-ignored `.env.local` files and Vercel. Never print them.
