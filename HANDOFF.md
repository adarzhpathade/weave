# HANDOFF — start here (new session)

> Last updated 2026-12-23 (night). Previous handoff: 2026-12-18.
> Read this, then `AGENTS.md`, `CLAUDE.md`, `NOTES.md` (decision log) and
> `docs/changes/2026-12-23-faculty-app.md` + `docs/changes/2026-12-23-release-and-docs.md`.
> Update this file at the end of each session.

## Where we are
- **App:** **Weave**, a PWA for the CSIT department. Student side: syllabus with progress, private linked notes, assignments, notifications, graph. Teacher side: marking, assignments, announcements, class progress.
- **Scope (user, 2026-12-10):** Semester 5 (RGPV), mock data only.
- **Live:** https://weave-sigma-sepia.vercel.app (public). Demo student sign-in `demo.student@weave.test`, no code. Every merge to `main` deploys (Vercel project `weave`, team `adarz`). Share only the sigma-sepia address.
- **Static pages:** team `/team/index.html`, deck `/deck/index.html`, ER `/er/index.html`.
- **Repo:** https://github.com/adarzhpathade/weave (public; squash-merge).
- **Faculty credits (user rule):** every academic doc names Guide **Prof. Shweta Gupta** and Coordinators **Prof. Chanchal Bansal**, **Prof. Nidhi Nigam**.

## Released on 2026-12-23
| PR | What |
|---|---|
| #31 | Whole teacher app: UI + backend (tables, sign-in, access checks, marking, assignments, announcements, PDF upload) |
| #30 | Graph: desktop layout + student progress |
| #32 | Dark palette "Warm Charcoal" |
| #33 | Notes: masonry wall + By subject view |
| docs PR | Academic documents, task files, this handoff |

- Live database: migration `0001_useful_shriek` applied (adds `faculty_teaching` only; existing data unchanged).
- **Checked before merging, on one combined copy (dev database):** typecheck, lint (`app components lib proxy.ts`), 228 tests, production build, browser pass at 1440 px (dark + light) and 390 px.
- **Checked on the live site:** demo student sign-in, Home, Notes, Graph, Assignments, Subjects, Profile, new palette, By subject. `/faculty` sends signed-out visitors to login and a student to Home. Storage accepts browser uploads (preflight only).
- **Not checked on live:** a real email-code sign-in, any teacher page, a real PDF upload, push on a real phone. No load test exists.

## Teacher side: what is missing before a teacher can use it
**No teacher can use the live teacher side yet.** The live database has one seeded placeholder faculty user, no `faculty_teaching` rows, and there is no admin screen.
1. Get from the user, per teacher: name, email, subjects, divisions.
2. On live, insert one `users` row per teacher (`id` has no default: generate a UUID; `role = 'faculty'`; email in lower case) and one `faculty_teaching` row per (subject, division). Show the user the exact rows and get a yes first.
3. Sign in with a real code and check Today, one marking page and one PDF.
- **Never run `db:seed` on live** (it adds fake students and notes). **Keep `DEMO_FACULTY_EMAIL` unset in production** (that account signs in without a code).
- Announcing or adding an assignment on live can send a push to real devices.

### Rules of the teacher UI (user decisions, do not change)
- The floating pill that expands into the menu stays at every width. No sidebar.
- Pages use the full width. Clicking a row slides a panel out from the right (`components/faculty/ui/SidePanel.tsx`).
- Before a layout or nav change across several pages: restate it in 2–3 lines and wait for a yes.
- Desktop first; phones work but are not polished.

### Known gaps
- Signing out does not warn about unsaved marks (every link does: `useLeaveGuard`).
- "Read" on an announcement counts only after the student taps "Mark all read".
- No separate push switch for announcements in Profile. No admin tools.

## Work in flight
1. **Graph canvas (pan/zoom)** — `feat/g1b-graph-canvas` (b028be5), pushed, worker done, **not reviewed visually**. It was stacked on #30, which is now squashed, so move it first: `git rebase --onto origin/main f516b8d feat/g1b-graph-canvas`. Spec: `tasks/g1b-graph-canvas.md`. Expect conflicts in `app/globals.css`. Let the user try pan/zoom before merging.
2. **PR #27 (PYQs, Farhin)** — conflicts with `main`. Its migration is also numbered `0001`: merge `main` in, drop its `0001_messy_patriot.sql` + snapshot + journal entry, run `npm run db:generate` to get `0002`, resolve `relations.ts`, `seed/index.ts`, `queries/index.ts`, `NOTES.md`. Apply the migration on live **before** merging. Its data must reach live through a targeted insert, not the full seed.
3. **Team page** `public/team/data.js` — still says 16 Dec; needs the PRs above, 228 tests and the faculty panel as done.
4. **Aashi Sajjan** — tasks f1/f2 (faculty sign-in, marking) are covered by #31: tell them to stop, give a new task (admin import of teachers and students fits).

## Open questions for the user (asked, not answered)
1. Teacher names, emails, subjects and divisions (see above).
2. Real submission date?
3. **Paper overclaims:** the paper and abstract say the AI tutor works and that a 200-user load test and a usability study were done. None exist. Reword as planned work? Until then do not submit the paper. Old numbers in the docs too: posters say 70 tests, 19 tables and "Faculty tools next"; now 228 tests, 20 tables and a built teacher app.
4. Report chapter 3 says no formal student survey was done: true?
5. Keep the department name in all documents, or remove it as in paper III-A?

## Next steps (in order)
1. Add the real teachers on live and test with one of them.
2. Paper and poster corrections once question 3 is answered.
3. Graph canvas review → PR. PR #27 → migrate → merge → PYQ view in Subject → Unit.
4. Team page update; new task for Aashi Sajjan; announcements task for Aashi Bindal.
5. Reminder schedule for `/api/cron/push-reminders` (none set yet).
6. Load test, accessibility and Lighthouse runs (needed for the paper's numbers).
7. Phone polish of the teacher side; desktop polish of Subjects, Assignments, Profile.

## Local setup
- **Teacher app locally:** worktree `../weave-wt/faculty-app` has its own real `node_modules` and a `.env.local` pointing at the **dev** database (it has `DEMO_FACULTY_EMAIL`). `npx next dev -p 3147`, sign in as `demo.faculty@weave.test`. Low on memory: `npx next build && npx next start -p 3147`.
- **The root checkout's `.env.local` points at the LIVE database and storage**, and `spawn.sh` copies it into worker worktrees. Never run seed, tests that write, or experiments there. Vercel previews also use the live database.
- `git stash list` in the root checkout: "pre-release working copy 2026-12-23" is a safety copy of what was committed in #30, #32, #33 and the docs PR. Drop it when the user agrees.
- `docs/academic/poster-technical/` and `docs/changes/2026-11-24-technical-poster.md` stay uncommitted on purpose: another team's poster.
- About 35 finished worktrees (`../weave-wt/t*`) and their branches can be removed after a yes from the user. `faculty-trial/node_modules` is a junction into `faculty-app`: remove it only with `cmd /c rmdir`. Keep `faculty-app` and `g1b-graph-canvas`.

## How we work (user rules — don't re-ask)
- Simple English. Decide implementation details, log them in `NOTES.md`. Ask before public or irreversible actions.
- Claude plans, reviews and tests; workers write the code: `gemini-4-hydrogen-high` through agy (`subagents: not-allowed`), cheap Claude models when agy is out of quota. No subagents unless the user asks.
- Tokens in `app/globals.css` only. Hairline dividers, not white boxes, on desktop.
- `gh` through PowerShell. Claude CLI sign-in expires between 24 and 27 Dec 2026: the user runs `claude auth login`.

## Data and secrets
- Neon project in Singapore: `main` (live), dev branches for the team, backup `backup-pre-s1-2026-12-13`.
- `dev-teammate` still shares the live owner password: reset it and send Aashi Bindal a new env file.
- Secrets live only in git-ignored `.env.local` files and Vercel. Never print them.
