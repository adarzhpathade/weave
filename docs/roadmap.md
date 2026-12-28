# Roadmap

Rule: one screen at a time, finished completely (UI from reference + real data + all states + motion + mobile + test)
before the next one starts. Scope is the **core** in `PROJECT_OVERVIEW.md`; extras wait for Phase 4.

## Phase 0 — Foundation
- [x] 0.1 Repo, AGENTS.md, CLAUDE.md, worker rules, orchestration scripts, project + academic docs
- [x] 0.2 GitHub repo: https://github.com/adarzhpathade/weave (public, squash-merge only)
- [x] 0.3 Scaffold Next.js + TS strict + Tailwind 4 + shadcn + ESLint/Prettier + Vitest/Playwright; scripts from AGENTS.md §11
- [x] 0.4 New Neon project (Singapore): Postgres + pgvector, Auth, storage; `.env.example`; env validation (`lib/env.ts`)
- [x] 0.5 Drizzle schema (`lib/db/schema/`), migrations (`0000`–`0003`), and seed (`lib/db/seed/index.ts`: CSIT + CY programs, divisions for years 2–4, official Sem 5 RGPV syllabus + drafted outlines for other sems, 270 students, demo logins)
- [x] 0.6 Auth: Neon Auth email OTP + student-list gate, signed role cookies, guards (`getSessionStudent()`, `proxy.ts`), and onboarding flow
- [x] 0.7 PWA base: manifest, icons, service worker (`public/sw.js`), `/offline` page, install row and iOS instructions
- [x] 0.8 Vercel project + live deploy (`weave-sigma-sepia.vercel.app`)

## Phase 1 — Design system (needs references)
- [x] 1.1 Reference index in `design/README.md`; measurements in `docs/design_system.md` and `design/ui-kit/index.html`
- [x] 1.2 Tokens (color, type, spacing, radius, motion) in `app/globals.css` + fonts (Urbanist, JetBrains Mono)
- [x] 1.3 Core UI kit and components in `design/ui-kit/index.html` and `components/ui/` (no `/lab` route)
- [x] 1.4 App shell: floating menu pill with the expanding menu (`AppShell`, `FacultyShell`, `AdminShell`), notifications panel, and page/theme transitions
- [x] 1.5 **User approval of UI kit and core design on phone + desktop** (approved via `design/ui-kit/index.html`; no `/lab` route)

## Phase 2 — Core student app
- [x] 2.1 Login + onboarding (`/login` email code + demo login, `/onboarding` 3-step details, electives, reminders/install)
- [x] 2.2 Home (Today view: deadlines, this week, keep writing, semester progress summary) with progress engine (`lib/progress`) + tests
- [x] 2.3 Subjects → Unit → Topic
- [x] 2.4 Notes: own section (`/notes`) with search, Markdown editor, topic/note links, backlinks, auto-save, and delete confirmation
- [x] 2.5 Assignments (list, calendar, detail sheet, countdown, status, marks)
- [x] 2.6 Web push reminders (`/api/cron/push-reminders`) + on/off settings (cron schedule and real-phone push test not verified yet)
- [x] 2.7 Profile (details, electives, notification switches, install row, sign out; semester switcher not wired yet)

## Phase 3 — Department-ready
- [x] 3.1 Admin app (`/admin`) + CSV import (students, teachers, syllabus) + move divisions to the next semester
- [x] 3.2 Faculty web panel: create assignments, mark status + marks, upload material, announcements, class progress
- [ ] 3.3 Hardening: rate limits (`lib/rateLimit.ts`) and security headers added; full security review, error logging, and backup plan still open
- [ ] 3.4 Load test (k6, 200 VUs) + Lighthouse + a11y pass (k6 script exists in `tests/load/`, load test not run; Lighthouse and a11y pass not run)
- [ ] 3.5 Pilot with one division; collect feedback

## Phase 4 — Extras (only if Phases 2–3 are finished)
- [x] 4.1 Material ingestion (faculty PDFs → chunks → embeddings) — built, tested with a fake provider only, real keys missing
- [x] 4.2 AI tutor (RAG, streaming, citations, quotas) — built, tested with a fake provider only, real keys missing
- [x] 4.3 Practice quizzes (feed into progress) — built, tested with a fake provider only, real keys missing
- [x] 4.4 Graph view (interactive SVG tree with notes as diamonds + desktop pan/zoom canvas; React Flow not used)
- [x] 4.5 Offline note editing (IndexedDB queue + sequential sync + conflict copies)

## Phase 5 — Academic deliverables
- [ ] 5.1 Report (from `academic/report_outline.md`) with diagrams and test results
- [ ] 5.2 PPT + demo script + viva prep
