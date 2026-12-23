---
branch: docs/team-page-tasks
base: origin/docs/team-sem5
model: gemini-4-hydrogen-high
files_allowed: public/team/**
subagents: not-allowed
shell: no
---

# team-page-tasks — Tasks, instructions, deadline and % done on the team page

## Goal
A teammate opens https://weave-sigma-sepia.vercel.app/team/index.html and sees at once:
how much of Weave is done (a percentage), **their own tasks** with a short description,
**what to do step by step**, and the **deadline (tomorrow)**.

## Keep
Same look and code style as the current `public/team/index.html` + `data.js` (read both fully first).
All content in `data.js`; rendering in `index.html`. Colours only from the existing CSS variables. Works at 390 px and 1280 px,
reduced motion respected, no new libraries. Simple English.

## 1. Percent done (computed, never typed)
- Rule (show it in small text under the number): **Done = 1, In progress = ½, Next = 0**. "Later" items are not counted.
- **Overall %** from the `areas` items (done / in_progress / next). With today's data: (10 + 0.5) / 15 = **70%**.
- **Per member %** from that member's tasks in `backendOwners`.
- Show the overall % big in "At a glance" with a simple horizontal bar (a `div` with width = %), and the per-member %
  with a small bar in each member's block. The number is always printed as text (never the bar alone).

## 2. Deadline
- `meta.deadline = { date: "2026-12-11", label: "Thu 11 Dec 2026" }`.
- A deadline strip near the top: "Deadline for current tasks: Thu 11 Dec 2026", plus a live "x days / hours left"
  countdown (vanilla JS, updates every minute; after the date shows "Deadline passed"). Time zone Asia/Kolkata, end of day 23:59.
- Each member's **current** task shows "Due Thu 11 Dec". Their second task shows "Starts after <first task> is merged".

## 3. Tasks with descriptions (replace the task lists in `backendOwners`)
Each task: `id`, `title`, `status`, `desc` (1–2 sentences), `file` (task file path → GitHub link like the code map),
`due` ("2026-12-11" or null), `after` (text or null).

**Aashi Bindal — Push and notifications**
- b1 Real sign-in — done — "Email code sign-in with Neon Auth; only students on the list get in." file `tasks/b1-real-signin.md`
- b2 Push backend — done — "Saves each phone's push subscription and sends pushes; removes expired ones." file `tasks/b2-push-backend.md`
- b3 Deadline reminders — in_progress — due 2026-12-11 — "Pushes 2 days before and on the due day, plus helpers for 'new assignment' and 'status marked'. PR #17 is open: fix review comments and get it merged." file `tasks/b3-push-reminders.md`
- Announcements in the bell — next — after "b3 is merged" — "Teacher announcements show in the bell panel (task file coming)." file null

**Aashi Sajjan — Faculty tools**
- f1 Faculty sign-in — next — due 2026-12-11 — "Demo teacher login (demo.faculty@weave.test), mock teachers for Sem 5, and a record of who teaches which subject in which division." file `tasks/f1-faculty-signin.md`
- f2 Assignments and marking — next — after "f1 and b3 are merged" — "Teachers create, edit and delete assignments, mark each student Submitted / Late / Not submitted, and see class progress as totals only." file `tasks/f2-faculty-assignments.md`

**Farhin Khan — Syllabus and PYQs (Sem 5, RGPV)**
- s1 Official Sem 5 syllabus — next — due 2026-12-11 — "Copy the official RGPV units and topics for all 8 Sem 5 subjects from the RGPV PDF into the seed data." file `tasks/s1-sem5-syllabus.md`
- s2 Previous year questions — next — after "s1 is merged" — "Questions from the last 5 RGPV exams for each Sem 5 subject, each tagged to its unit, plus the table and queries." file `tasks/s2-sem5-pyqs.md`

Also update `areas` → "Next": keep the items, but change "Sem 5 syllabus and PYQs" note to "Farhin: s1 official syllabus, s2 previous year questions".

## 4. Instructions ("How to do your task" section, right after "Who does what")
Numbered steps, short, for all three:
1. Accept the GitHub invite from adarzhpathade (check your email or github.com/notifications). Aashi Bindal already has access.
2. Get your env file from Adarsh **privately** (never in the group). Save it in Downloads. Never share or commit it.
   It points to your own copy of the database, so you can't break the live app.
3. Open Antigravity in an empty folder (e.g. `D:\code`).
4. Open `tasks/BACKEND_START_HERE.md` (link), copy the prompt, change the two lines: your task file and your branch name
   (the `branch:` line at the top of your task file).
5. Paste it into the Antigravity agent. It installs tools, gets the code, does the task and opens a pull request.
   You only click "Yes" on install pop-ups and log in to GitHub when it asks.
6. Sign in to the app on your computer with `demo.student@weave.test` (no code) to check your work.
7. When the PR is open, send the link in the group. **Don't merge it**: Adarsh reviews and merges.
8. Stuck for more than 30 minutes? Message Adarsh with a screenshot of the error.
Add a small "Rules" list: one task at a time · only change files your task allows · never commit `.env.local` · no made-up data
(syllabus and PYQs must come from real RGPV papers).

## 5. Meta
`meta.commit` → `7bc4a55`, `commitUrl` → `https://github.com/adarzhpathade/weave/commit/7bc4a55`. Keep `lastUpdated: "10 Dec 2026"`.
Update the comment at the top of `data.js` to mention `deadline` and the task fields.

## Done when
- [ ] Overall 70%, Aashi Bindal 63% ((2 + 0.5) / 4), Aashi Sajjan 0%, Farhin 0%, all computed by JS from data.
- [ ] Deadline strip + countdown; due / after labels on every task; task file links open on GitHub.
- [ ] Instructions section present; page still works at 390 px and 1280 px; search in the code map still works.
- [ ] Write REPORT.md, print TASK COMPLETE.
