# Backend tasks for the team (Sem 5, mock data)
- Date / tool + model / branch: 2026-12-10 / Claude Code (Opus 5.5) / docs/team-tasks

## What changed
- `tasks/f1-faculty-signin.md`: Aashi Sajjan, demo faculty sign-in, `faculty_teaching` table, `requireFaculty()`.
- `tasks/f2-faculty-assignments.md`: Aashi Sajjan, create/edit/delete assignments, marking, class progress (totals only).
- `tasks/s1-sem5-syllabus.md`: Farhin Khan, official RGPV Sem 5 units and topics for 8 subjects.
- `tasks/s2-sem5-pyqs.md`: Farhin Khan, `pyq_questions` table, last 5 exams per subject, unit-tagged, queries.
- `tasks/BACKEND_START_HERE.md`: table of everyone's tasks, generic env-file name, teammate branch list.

## Assumptions
- All 6 Sem 5 electives are covered until the college's offered electives are known.
- PYQs: last 5 exams, tagged to a unit, shown in Subject → Unit (screen built by Adarsh); they don't count toward progress.
- Faculty sign-in is demo-only for now (mock data); real email-code sign-in for teachers comes later.

## Not done / follow-ups
- PYQ and faculty screens (frontend, Adarsh's workers) after s2 / f2.
