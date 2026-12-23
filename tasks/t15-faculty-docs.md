---
branch: docs/t15-faculty-docs
base: feat/faculty-app
model: gemini-4-hydrogen-medium
files_allowed: docs/changes/2026-12-23-faculty-app.md, NOTES.md, docs/roadmap.md, docs/database_schema.md, AGENTS.md
subagents: not-allowed
shell: no
---

# t15 — Document the teacher app (simple English, facts only)

Read `AGENTS.md` §13, `tasks/faculty-contract.md`, `tasks/faculty-design.md`, `app/(faculty)/**`, `components/faculty/**` (file names and doc comments), `lib/auth/faculty*.ts`,
`lib/actions/faculty*.ts`, `lib/db/queries/faculty/**`, `lib/db/schema/people.ts`, `lib/db/migrations/0001_useful_shriek.sql`. Do not invent numbers, features or test results.

1. `docs/changes/2026-12-23-faculty-app.md`, format of AGENTS.md §13. Tool/model: Claude Code (orchestrator) + Gemini Neon/Hydrogen via agy. Branch `feat/faculty-app`. Group files by area.
   Design decisions: desktop first (1440), 1344 px frame, thin lines instead of cards, one dark hero, class colours, keyboard-first marking.
   Follow-ups to list: production needs migration 0001 and real rows in `faculty_teaching`; leave `DEMO_FACULTY_EMAIL` empty in production; students have no on/off setting for announcement pushes;
   "read" counts only after a student presses "Mark all read"; PR #27 also adds a migration 0001, so whichever merges second regenerates it; phone layout works but is not polished; admin tools are not built.
   PDF attachments for announcements are built in a separate task (t10) on the same branch: name them in one line.
2. `NOTES.md`: append the assumptions in the file's existing format, dated 2026-12-23 (one line each, max 10): one shared login for both roles; classes come from `faculty_teaching`; teachers see only
   class totals and never notes; a teacher edits an assignment only if they teach every division on it; an assignment with marks can't be deleted; announcements create one row per division; desktop first by the user's request.
3. `docs/roadmap.md`: tick only Phase 3 items that exist in the code; leave the rest.
4. `docs/database_schema.md`: add `faculty_teaching` (columns, unique key, index, delete rules) in the file's style.
5. `AGENTS.md`: only in §3's tree, add `(faculty)/` under `app/` ("teacher app: today, classes, assignments, marking, announcements"). Nothing else.

Finish with REPORT.md, then print TASK COMPLETE.
