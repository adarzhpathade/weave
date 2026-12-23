---
branch: docs/team-progress
base: origin/main
model: gemini-4-hydrogen-xhigh
files_allowed: public/team/**
subagents: allowed                 # e.g. let Hydrogen/Flash draft file descriptions per folder; you review every line
shell: no
---

# team-progress — Team progress page (static HTML)

## Goal
A single static page the team lead (Adarsh) sends to his 4 teammates. In 2 minutes a teammate understands:
how much of Weave is done, how each part works, what every file in the repo does (click → opens it on GitHub),
who owns which backend work, and when the page was last updated. Served on the live site at `/team/index.html`
(static files in `public/` skip the login gate, like `/deck/index.html`).

## Look
- Copy the look of `public/deck/index.html` (light paper background, ink text, lime accent, Urbanist + JetBrains Mono
  from Google Fonts, hairlines instead of heavy cards) and the colour/type values in `app/globals.css`.
  Define them once as CSS variables at the top of `index.html`; no other colours.
- Plain HTML + CSS + a little vanilla JS. No frameworks, no build step, no CDN JS. Must also work when opened
  from disk (file://), so data is a script file, not fetch().
- Mobile first: must read well at 390 px and at 1280 px. Respect `prefers-reduced-motion`. Keyboard focus visible.
- Simple English, short sentences (teammates are 2nd–3rd year students). No section numbers, no emoji.

## Files
- `public/team/index.html` — markup, styles, rendering script.
- `public/team/data.js` — `window.WEAVE_TEAM = { ... }` with ALL content (so updating = editing this file only).
  Put a comment at the top: how to update it (change `lastUpdated`, `commit`, add/remove files and statuses).

## Facts to use (do not invent others)
- Last updated: **10 Dec 2026**, built from `main` at commit **9fe6a65** (link `https://github.com/adarzhpathade/weave/commit/9fe6a65`).
- Live app: https://weave-sigma-sepia.vercel.app — demo login `demo.student@weave.test` (no code needed).
- Repo: https://github.com/adarzhpathade/weave · Pitch deck: https://weave-sigma-sepia.vercel.app/deck/index.html
- File link format: `https://github.com/adarzhpathade/weave/blob/main/<path>` with each path segment passed
  through `encodeURIComponent` (paths contain `(app)` and `[...soon]`). Open in a new tab.
- Team DevZ:
  | Member | Role | GitHub |
  |---|---|---|
  | Adarsh Pathade | Lead · design, frontend, review and merges | `adarzhpathade` (owner) |
  | Aashi Bindal | Backend · push and notifications | `AashiBindal` (has access) |
  | Aashi Sajjan | Backend · faculty tools | invite pending (username needed) |
  | Farhin Khan | Backend · admin and data | invite pending (username needed) |
  Show the invite state as a small text label (never colour alone).
- Backend work split (status: Done / In progress / Next):
  - **Aashi Bindal — push and notifications:** b1 real sign-in (Done) · b2 push subscriptions + sender (Done) ·
    b3 deadline reminders, new-assignment and status-marked pushes, PR #17 (In progress) · reminder cron schedule (Next) ·
    teacher announcements into the bell panel (Next).
  - **Aashi Sajjan — faculty tools:** faculty role + server guards (Next) · create / edit assignments (Next) ·
    mark each student Submitted / Late / Not submitted + marks + remark (Next) · class progress, aggregated only (Next).
  - **Farhin Khan — admin and data:** CSV import of student list + syllabus + semester plan (Next) ·
    move divisions to next semester (Next) · material uploads to Neon object storage (Next) ·
    semester switch backend (Next) · onboarding "confirm your details" step (Next).
- Progress by area (Done / In progress / Next):
  Done: sign-in with email code, Home, menu + bell panel, Subjects → units → topics, Notes (editor, auto-save, links,
  backlinks, search), Assignments (list, calendar, detail sheet), Profile, Graph (SVG tree), PWA install + offline page,
  push subscriptions + "Remind me".
  In progress: deadline reminders (PR #17).
  Next: semester switcher (visual only today), onboarding confirm, install button in Profile, faculty panel, admin import, materials.
  Later (Phase 4): AI tutor, quizzes, advanced graph, offline note editing.
  Show a simple count summary (e.g. "10 done · 1 in progress · 6 next") computed from the data, not typed by hand.
- Checks at last merge: typecheck, lint, 55 Vitest tests and production build pass.

## Sections (in this order)
1. **Header:** Weave wordmark, "Team progress", last updated + commit link, links to live app / repo / deck.
2. **At a glance:** the count summary + the area list grouped Done / In progress / Next / Later.
3. **Team:** the 4 members, role, GitHub / invite state.
4. **Who does what (backend):** one block per backend member with their tasks and status.
5. **How it works:** 7 short explainers, 3–5 sentences each, each naming the 1–3 key files (linked).
   Read the code before writing: sign-in (`lib/actions/auth.ts`, `lib/auth/`, `proxy.ts`) · how a screen gets data
   (Server Component → `lib/db/queries` → Neon; writes go through `lib/actions`) · database (`lib/db/schema/`, Drizzle, Neon) ·
   progress formula (`lib/progress/`, quote the formula from AGENTS.md §4) · notes and `[[links]]` ·
   assignments + push (`lib/actions/push.ts`, `lib/push/send.ts`, `public/sw.js`) · PWA + deploy (manifest, service
   worker, every merge to main auto-deploys on Vercel).
6. **Code map:** every file listed below, grouped by folder (collapsible `<details>`, top folders open),
   each row = file path (link) + one line, max ~15 words, saying what it does in plain words. Read each file first;
   never guess from the name. A search box at the top filters rows by path or description; show "No files match" when empty.
7. **Start here (for new teammates):** clone → `npm install` → ask Adarsh for `.env.local` (never commit it) →
   `npm run dev` · one branch per task, open a PR, Adarsh reviews and merges · read `AGENTS.md` and
   `tasks/BACKEND_START_HERE.md` (link to the GitHub file).
8. **Glossary:** 8–10 terms in one line each (PWA, Server Component, server action, Drizzle, Neon, VAPID / web push, cron, PR).

## Rules
- Public page: no secrets, no env values, no Neon/Vercel IDs, no emails other than the demo login, no student data.
- Do not claim anything that is not in the code or in the facts above. If a file's purpose is unclear, say what it
  contains rather than guessing why.
- Only the files in the list below go in the code map (no `.env.local`, `node_modules`, images, fonts or PDFs).

## Done when
- [ ] Both files exist, the page renders all 8 sections from `data.js`, every code-map path from the list below appears exactly once.
- [ ] All links point to the right GitHub path (spot-check paths with `(app)` and `[...soon]`).
- [ ] Reads well at 390 px and 1280 px; reduced motion respected; search works; empty search state shown.
- [ ] Write REPORT.md, print TASK COMPLETE.

## Files for the code map (from main @ 9fe6a65)
```
.env.example
.gitattributes
.gitignore
.prettierignore
.prettierrc.json
AGENTS.md
CLAUDE.md
HANDOFF.md
NOTES.md
README.md
WORKER_RULES.md
app/(app)/[...soon]/page.tsx
app/(app)/assignments/page.tsx
app/(app)/graph/page.tsx
app/(app)/home/page.tsx
app/(app)/layout.tsx
app/(app)/notes/[noteId]/page.tsx
app/(app)/notes/new/page.tsx
app/(app)/notes/page.tsx
app/(app)/profile/page.tsx
app/(app)/subjects/[subjectId]/page.tsx
app/(app)/subjects/page.tsx
app/(public)/login/CodeStep.tsx
app/(public)/login/EmailStep.tsx
app/(public)/login/LoginClient.tsx
app/(public)/login/page.tsx
app/apple-icon.tsx
app/globals.css
app/icon.tsx
app/layout.tsx
app/manifest.ts
app/offline/page.tsx
app/page.tsx
components.json
components/assignments/AssignmentCard.tsx
components/assignments/AssignmentSheet.tsx
components/assignments/AssignmentsError.tsx
components/assignments/AssignmentsScreen.tsx
components/assignments/AssignmentsSkeleton.tsx
components/assignments/CalendarView.tsx
components/assignments/Countdown.tsx
components/assignments/StatusChip.tsx
components/assignments/classes.ts
components/assignments/format.ts
components/assignments/icons.tsx
components/assignments/types.ts
components/assignments/useNow.ts
components/auth/LoginForm.tsx
components/graph/GraphError.tsx
components/graph/GraphScreen.tsx
components/graph/GraphSkeleton.tsx
components/graph/layout.ts
components/graph/types.ts
components/home/Countdown.tsx
components/home/HomeError.tsx
components/home/HomeScreen.tsx
components/home/HomeSkeleton.tsx
components/nav/AppShell.tsx
components/nav/MenuPanel.tsx
components/nav/NavPill.tsx
components/nav/NotificationsPanel.tsx
components/nav/sections.ts
components/nav/time.ts
components/nav/types.ts
components/nav/useFocusTrap.ts
components/notes/LinkChip.tsx
components/notes/LinkPicker.tsx
components/notes/NoteEditorScreen.tsx
components/notes/NotesError.tsx
components/notes/NotesScreen.tsx
components/notes/icons.tsx
components/notes/markdown.tsx
components/notes/styles.ts
components/notes/time.ts
components/notes/types.ts
components/profile/ProfileError.tsx
components/profile/ProfileScreen.tsx
components/profile/ProfileSkeleton.tsx
components/profile/types.ts
components/pwa/AppIconArt.tsx
components/pwa/PushToggle.tsx
components/pwa/ServiceWorkerRegister.tsx
components/pwa/brand.ts
components/pwa/usePush.ts
components/subjects/SubjectDetailScreen.tsx
components/subjects/SubjectsError.tsx
components/subjects/SubjectsScreen.tsx
components/subjects/SubjectsSkeleton.tsx
components/subjects/format.ts
components/subjects/icons.tsx
components/subjects/types.ts
components/ui/button.tsx
components/ui/icons.tsx
components/ui/input.tsx
design/README.md
design/ui-kit/index.html
docs/PROJECT_OVERVIEW.md
docs/ai.md
docs/architecture.md
docs/changes/2026-11-23-ai-groq-gemini.md
docs/changes/2026-11-23-csit-syllabus.md
docs/changes/2026-11-23-mvp-scope.md
docs/changes/2026-11-23-project-reset-docs.md
docs/changes/2026-11-23-scaffold-and-neon.md
docs/changes/2026-11-24-b1-real-signin.md
docs/changes/2026-11-24-b2-push-backend.md
docs/changes/2026-11-24-core-screens.md
docs/changes/2026-11-24-login-code-push-ui.md
docs/database_schema.md
docs/design_system.md
docs/pwa.md
docs/requirements.md
docs/roadmap.md
docs/scalability.md
docs/testing.md
drizzle.config.ts
e2e/smoke.spec.ts
eslint.config.mjs
lib/actions/auth.test.ts
lib/actions/auth.ts
lib/actions/notes.ts
lib/actions/notifications.ts
lib/actions/profile.ts
lib/actions/push.test.ts
lib/actions/push.ts
lib/actions/types.ts
lib/auth/cookie.test.ts
lib/auth/cookie.ts
lib/auth/server.ts
lib/auth/session.ts
lib/db/index.ts
lib/db/migrations/0000_vengeful_sunspot.sql
lib/db/migrations/meta/0000_snapshot.json
lib/db/migrations/meta/_journal.json
lib/db/queries/assignments.ts
lib/db/queries/graph.ts
lib/db/queries/home.ts
lib/db/queries/index.ts
lib/db/queries/notes.ts
lib/db/queries/notifications.ts
lib/db/queries/profile.ts
lib/db/queries/push.ts
lib/db/queries/students.ts
lib/db/queries/subjects.ts
lib/db/queries/visibleSubjects.ts
lib/db/schema/announcements.ts
lib/db/schema/assignments.ts
lib/db/schema/college.ts
lib/db/schema/common.ts
lib/db/schema/index.ts
lib/db/schema/notes.ts
lib/db/schema/people.ts
lib/db/schema/push.ts
lib/db/schema/relations.ts
lib/db/schema/syllabus.ts
lib/db/seed/data/csit-subjects.json
lib/db/seed/data/units-topics.json
lib/db/seed/demoContent.ts
lib/db/seed/helpers.ts
lib/db/seed/index.ts
lib/env.ts
lib/envSchema.test.ts
lib/envSchema.ts
lib/progress/index.test.ts
lib/progress/index.ts
lib/push/config.ts
lib/push/send.ts
lib/utils.test.ts
lib/utils.ts
next.config.ts
package.json
playwright.config.ts
proxy.ts
public/deck/index.html
public/sw.js
spawn.sh
tasks/BACKEND_START_HERE.md
tasks/_TEMPLATE.md
tasks/b3-push-reminders.md
tsconfig.json
vitest.config.ts
watch.sh
```
