---
branch: feat/ai9-docs
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: docs/ai.md, docs/database_schema.md, docs/roadmap.md, docs/PROJECT_OVERVIEW.md, docs/changes/2026-12-24-ai-features.md, AGENTS.md, NOTES.md, .env.example
subagents: not-allowed
shell: no
---

# ai9 — Bring the docs in line with the built AI features

Read `AGENTS.md`, `tasks/ai-contract.md`, then the real code: `lib/ai/**`, `lib/db/schema/ai.ts`, `lib/progress/index.ts`, `app/api/tutor/route.ts`, `app/api/files/materials/**`, `lib/actions/{facultyMaterials,quizzes,tutor}.ts`. **The code is the truth**, not the contract and not the old docs. Simple English, short sentences, no marketing words. Do not claim that anything was tested with real AI keys, measured or load-tested: it was not yet.

1. `docs/ai.md`: rewrite to what exists: the three features, the path of a PDF (upload → read → chunks → vectors), the path of a question (limits → own notes indexed → search → answer with sources, or "Not covered" without a model call), quizzes (cache by material, 3 variants, scoring on the server), models and fallback (names from `config.ts`), limits, privacy (what is sent to Google and Groq; own notes only for the student's own question), error states, how to set it up (two keys, migration 0002), what is not built ("Analyze my note", "Gap finder" are cut) and what is still open (real-key checks, tuning `RETRIEVAL.minSimilarity`, free-tier size, Google's data terms before real students use it).
2. `docs/database_schema.md`: the new tables exactly as in the schema, delete behaviour, privacy column notes. Remove or correct planned AI tables that do not exist.
3. `docs/roadmap.md`, `docs/PROJECT_OVERVIEW.md`: AI tutor, quizzes and materials are built on branch `feat/ai`, **not live yet**. Change nothing else.
4. `AGENTS.md`: only the lines that are now wrong (stack table, structure, §9, `Phase 4` mentions of AI). Do not touch the generated Next.js block at the end.
5. `NOTES.md`: append the assumptions of this work (limits, similarity bars, chunk size, topic coverage with quizzes, notes indexed only when a question is asked, scanned PDFs stay readable for students, migration 0002, PR #27 must renumber its migration to 0003).
6. `docs/changes/2026-12-24-ai-features.md` in the format of `AGENTS.md` §13.
7. `.env.example`: the two keys with one comment line each, no values.

Finish with `REPORT.md` and `TASK COMPLETE`.
