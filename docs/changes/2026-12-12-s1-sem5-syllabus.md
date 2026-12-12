# s1 — Official RGPV Semester 5 syllabus (CSIT)
- Date / tool + model / branch: 2026-12-12 · Antigravity (Gemini 4 Hydrogen High) · `feat/s1-sem5-syllabus`

## What changed
- `lib/db/seed/data/units-topics.json` — replaced drafted units/topics for all 8 Semester 5 CSIT subjects (`CSIT-501`, `CSIT-502`, `CSIT-503A`, `CSIT-503B`, `CSIT-503C`, `CSIT-504A`, `CSIT-504B`, `CSIT-504C`) with the official RGPV B.Tech CSIT V-Semester syllabus PDF content and added `"verified": true` + `"source"` PDF URL to each.
- `lib/db/seed/index.ts` — typed `verified`/`source` on `UnitsTopicsFile`, synced stale deterministic (`seedUuid` v5) demo `note_links` before topic pruning while preserving user-created notes/links, and added extra-topic cleanup (`order > unit.topics.length`) that deletes unlinked extra topics and keeps linked ones with a warning.
- `lib/db/seed/demoContent.ts` — updated `DEMO_STUDENT_NOTES` `topicLinks` (`unitOrder` / `topicOrder`) so every Sem 5 demo note continues to point to the matching official syllabus topic.
- `NOTES.md` — recorded assumptions and source details for the Sem 5 syllabus update.

## Design decisions
None (backend/seed data task only; no UI or schema changes).

## Assumptions
- Because the official RGPV V-Semester CSIT syllabus PDF (`V_Sem_CSIT_Syllabus230920124333.pdf`) presents each unit as a comma-separated paragraph rather than separate unit headings + individual topic lines, each unit's `title` summarizes the unit's leading theme from the PDF and each unit paragraph is split at comma/clause boundaries into concise topics without inventing material.
- Preserved minor spelling/code variations from the official PDF where technical terms appear (e.g., `AIU`, `8251 VSART`, `80836`, `803875x`, `Evaluation of OS`), while fixing missing spaces from PDF extraction (e.g. `concept of`, `application of`, `e-money`, `message passing`).
- Stale seeded `note_links` are identified by UUIDv5 (`seedUuid()`, version nibble `5`) on `DEMO_STUDENT_NOTES` so updating `demoContent.ts` removes obsolete demo topic links without ever deleting user-created notes or user-created `note_links` (UUIDv4).

## Not done / follow-ups
- Pre-existing `npm run lint` errors in `docs/academic/paper/render.cjs` and `docs/academic/poster/render-poster.cjs` (`@typescript-eslint/no-require-imports`) are outside `files_allowed` and untouched.
- Minor subject name punctuation differences vs `lib/db/seed/data/csit-subjects.json` (`Microprocessor & Interfacing` vs `Microprocessor and Interfacing` for `CSIT-503B`; `Web Technology & E-Commerce` vs `Web Technology & E Commerce` for `CSIT-504C`; `CS IT501` / `CSIT502` spacing) left unrenamed per task rules.
