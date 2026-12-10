---
branch: feat/s1-sem5-syllabus
base: origin/main
owner: Farhin Khan
model: gemini (teammate, Antigravity IDE)
files_allowed: lib/db/seed/data/units-topics.json, lib/db/seed/index.ts, lib/db/seed/demoContent.ts, docs/changes/**, NOTES.md
subagents: not-allowed
shell: yes
---

# s1 — Official RGPV Semester 5 syllabus (CSIT)

## Goal
Every Semester 5 CSIT subject in Weave shows the **official RGPV units and topics**, not the drafted ones.
Students see the real syllabus under Subjects → Unit → Topic.

## Subjects (8)
| Code | Subject |
|---|---|
| CSIT-501 | Computer Networking |
| CSIT-502 | Operating System |
| CSIT-503A / B / C | Theory of Computation · Microprocessor & Interfacing · Principles of Programming Languages |
| CSIT-504A / B / C | Cyber Security · Artificial Intelligence · Web Technology & E-Commerce |

## Where the data comes from
- The **official RGPV B.Tech CSIT syllabus PDF** (rgpv.ac.in → Syllabus, the current grading scheme).
  If you can't find the CSIT one, use the CSE/IT PDF with the same subject code and say so in NOTES.md.
- Copy units and topics as written in the PDF. Do not invent or "improve" topics. Shorten a very long
  line into 2–3 topics only where the PDF lists several things with commas.
- If the official PDF doesn't match a subject name in Weave, write it under "Known issues"; don't rename subjects.

## Data format (keep the existing shape of `units-topics.json`)
For each of the 8 codes: `shortName`, `units` (RGPV has 5 units per subject) → each `title` + `topics` (array of strings).
Add to each of these 8 subjects: `"verified": true` and `"source": "<PDF URL>"`.
Other semesters stay as they are (still drafted).

## Seed rules
- The seed upserts units/topics by (subject, order). If the new syllabus has **fewer** topics in a unit
  than before, delete the extra topics **only if no note links to them**; otherwise keep them and print a warning.
  Never delete notes (AGENTS.md §10).
- Check `demoContent.ts`: the demo student's notes link to Sem 5 topics by unit/topic order. After your change,
  those links must still point to a sensible topic; adjust the order numbers in `demoContent.ts` if needed.
- `npm run db:seed` twice: the second run changes nothing.

## Steps
1. Find and read the PDF; for each subject write units + topics into the JSON.
2. Seed rule above in `lib/db/seed/index.ts`; run the seed on your branch.
3. `npm run dev`, sign in as `demo.student@weave.test`, open each Sem 5 subject and check units and topics.
4. In the PR, list the PDF link and, per subject, "5 units, N topics".

## Done when
- [ ] All 8 subjects: 5 units, topics exactly from the PDF, `verified` + `source` set.
- [ ] Seed idempotent; no note deleted; demo notes still linked.
- [ ] typecheck, lint, test, build pass.
