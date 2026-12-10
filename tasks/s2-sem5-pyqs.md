---
branch: feat/s2-sem5-pyqs
base: origin/main   # start after s1 is merged (questions are tagged to the official units)
owner: Farhin Khan
model: gemini (teammate, Antigravity IDE)
files_allowed: lib/db/schema/pyqs.ts, lib/db/schema/index.ts, lib/db/schema/relations.ts, lib/db/migrations/**, lib/db/seed/**, lib/db/queries/pyqs.ts, lib/db/queries/pyqs.test.ts, lib/db/queries/index.ts, docs/changes/**, NOTES.md
subagents: not-allowed
shell: yes
---

# s2 — Previous year questions (PYQs), Semester 5

## Goal
For every Semester 5 subject, Weave has the questions asked in the **last 5 RGPV exams**, each tagged
to its **unit**, so a student opening a unit sees "asked in Dec 2023 (7 marks)" and which units come up most.
**Backend only (table, data, queries).** Adarsh builds the screen from your queries.

## Data
- Source: real RGPV question papers for these subject codes (e.g. rgpv.ac.in / rgpvonline.com papers).
  Type them carefully; **never make up a question**. If a paper is missing, skip it and list it in the PR.
- File `lib/db/seed/data/pyqs-sem5.json`:
```json
{ "subjects": { "CSIT-501": { "papers": [ { "exam": "Dec 2023", "year": 2023, "source": "<url>",
  "questions": [ { "no": "Q3(a)", "text": "Explain the sliding window protocol.", "marks": 7, "unit": 2 } ] } ] } } }
```
  `unit` = 1–5 from the official syllabus (s1). If a question really fits two units, use the first; note it in NOTES.md.
- Same 8 subjects as s1. Core subjects first (CSIT-501, CSIT-502), then electives.

## Contract (exact)
Table `pyq_questions` (`lib/db/schema/pyqs.ts`, `...timestamps`): `id uuid pk`, `subject_id → subjects.id (cascade)`,
`unit_id → units.id (set null)`, `exam text` ("Dec 2023"), `year integer`, `question_no text`, `text text`,
`marks integer null`, `source_url text null`. Unique index (subject_id, exam, question_no); index (unit_id).

`lib/db/queries/pyqs.ts`:
```ts
getUnitPyqs(studentId: string, unitId: string): Promise<{ exam: string; year: number; questionNo: string; text: string; marks: number | null }[]>  // newest first
getSubjectPyqCounts(studentId: string, subjectId: string): Promise<{ unitId: string; count: number }[]>
```
- Scope: only subjects the student can see (use `getVisibleSubjectIds` from `lib/db/queries/visibleSubjects.ts`); otherwise return [].
- One query each, no loops with queries inside.

## Steps
1. Table + relation; `npm run db:generate` (only the new table) and `npm run db:migrate` on your branch.
2. JSON data, then a seed step (deterministic ids with `seedUuid`, upsert; second run changes nothing).
3. Queries + tests `pyqs.test.ts` (sorting newest first; a subject the student can't see returns []).
4. In the PR: per subject, which exams you added and how many questions.

## Done when
- [ ] ≥ 5 exams for CSIT-501 and CSIT-502; as many as available for electives.
- [ ] Every question has a unit; seed idempotent; typecheck, lint, test, build pass.
