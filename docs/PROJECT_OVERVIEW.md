# Weave — Project Overview

## One line
Weave puts your syllabus, your notes and your deadlines in one app, and shows how much of each subject you have covered.

## The problem
1. **Forgotten assignments.** Assignments are announced in class; students miss deadlines because there is no single reminder system.
2. **Disconnected notes.** Students' notes live in notebooks and random apps, with no link to the syllabus, so nobody can see which topics are still untouched before an exam.
3. **Scattered material.** Faculty notes and slides are spread over WhatsApp groups, Drive links and email.

## The solution
| Layer | Who | What |
|---|---|---|
| **Official** | Department / faculty | Syllabus (Subject → Unit → Topic) per program and semester, assignments with due dates and marks |
| **Personal** | Student | Private notes linked to syllabus topics and other notes |
| **Progress** | System | Topic / unit / subject / semester progress calculated from the student's notes (and quiz scores; quizzes are built, tested with a fake provider only, real keys missing) |

### Core loop
```
Open app → see today's deadlines and teacher notifications → write a note linked to a topic
→ topic turns covered → subject progress rises → push reminders keep deadlines in front of you
```

## Department structure (first user: CSIT)
```
Department: Computer Science and Information Technology (CSIT)
├── Program CSIT ── divisions CSIT-1, CSIT-2   (same syllabus)
└── Program CY (Cyber Security) ── division CY
Years: 2nd, 3rd, 4th → semesters 3–8 (1st year is common to all branches and not in the app)
```
- CSIT-1 and CSIT-2 follow the same syllabus; they differ in faculty, assignments and deadlines.
- CY shares most subjects with CSIT, has **some extra subjects**, and some shared subjects come in **a different semester**.
  So a subject (with its units and topics) is defined **once** and placed into each program's semester plan.

## Users
| User | Phase | Needs |
|---|---|---|
| **Student** | 2 (first) | Never miss a deadline, write notes against the syllabus, see what is covered |
| **Faculty** | 3 | Create assignments, mark offline submissions, upload material, see class progress |
| **Admin (department)** | 3 | Import the student list and the syllabus (CSV), move divisions to the next semester |

## Student app — core (built first, finished completely)
Navigation: floating **menu pill** (opens a full-screen menu with all sections and semester switcher) + **bell** (opens notifications panel). No bottom tab bar; no sidebar.
1. **Login + onboarding** — sign in with the college email; only students on the department's list get in; confirm the details from the list.
2. **Home** — Today view: greeting, due next with live countdown, this week, keep writing (jump back to last note), split by hairlines. Bell icon opens notifications panel (teacher announcements, marks, deadline reminders).
3. **Subjects → Unit → Topic** — the syllabus with progress (topic turns green when a note links to it); subject coverage percentages.
4. **Notes** — separate Notes section with list, search, filters; editor with auto-save, links to topics and other notes (`[[Note title]]`), and backlinks.
5. **Assignments** — list and calendar with countdown, details sheet, status marked by faculty (Pending / Submitted / Late / Not submitted) and marks/remarks. **Push reminders** (2 days before, on the day, new assignment, status marked). Submission stays on paper.
6. **Profile** — own details, semester switcher (past open, future locked), notification switches, install app, sign out.
7. **Graph** — syllabus tree view (simple SVG tree) with topics and notes as diamonds (tap to highlight connections).

## Later (only after the core is finished and the faculty side exists)
- **Teacher materials** (PDF upload and reading): built, not live with real AI keys yet.
- **AI tutor** answering only from faculty material + own notes: built, tested with a fake provider only, real keys missing.
- **Practice quizzes** per unit/topic (feed into progress): built, tested with a fake provider only, real keys missing.
- **Advanced graph view** (React Flow interactive layout; SVG syllabus tree and desktop pan/zoom canvas are built).
- **Editing notes offline** (IndexedDB queue, sync, and conflict copies): built alongside offline reading.

## Cut (not planned)
Announcements dedicated page (teacher notifications appear in the bell panel instead), streaks, activity heatmap, "weak topics", gap finder,
"analyze my note", activity history, timetable, attendance, results, fees/ERP, online submission, student uploads, chat between students.

## What makes it "department-ready"
- Installable PWA, fast on mid-range Android phones and campus Wi-Fi; last-seen data readable offline.
- Handles 100+ students concurrently (k6 load-test script exists, not run yet), runs on free/low-cost cloud tiers.
- Private by design: notes are never visible to anyone else; faculty see only progress and assignment status.
- Minimal personal data (see `database_schema.md`); real data enters through the department's CSV lists.

## Technology (summary)
Next.js + React + TypeScript, Tailwind CSS, Motion/GSAP, Neon Postgres, Drizzle ORM, Neon Auth, hand-written service worker (`public/sw.js`) + Web Push,
hosted on Vercel. AI features (built, tested with a fake provider only, real keys missing): Vercel AI SDK with Groq + Google Gemini and pgvector. Details in `architecture.md` and `ai.md`.
