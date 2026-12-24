# AI features: teacher materials, tutor server, practice quizzes
- Date / tool + model / branch: 2026-12-24. Code: tasks `ai1`–`ai6` and `ai8` (planned model in their task files: `gemini-4-hydrogen-high`), merged into `feat/ai`. Docs: Claude Code, Claude Sonnet 5.6, `feat/ai9-docs`.

Status: not live. No check with real AI keys, no measurement, no load test. The tutor screen (`ai7`) is not on this branch.

## What changed
The code list comes from reading the code and the task files, not from a git diff. It may miss a file.

Code, by area:
- `lib/storage/{validation,presign}.ts`: material file keys and signed links.
- `proxy.ts`: a signed-out request to `/api/tutor` gets a JSON error.
- `components/subjects/{SubjectDetailScreen.tsx,types.ts}`: quiz scores per topic, "Quiz this unit" and "Ask the tutor" links.
- `components/graph/{progress,types}.ts`: quiz scores in graph progress.
- `components/faculty/shell/sections.ts`: teacher menu entry for Materials.
- `lib/ai/config.ts`, `errors.ts`, `generate.ts`, `quota.ts`, `access.ts`: model choice and fallback, safe errors, daily limits, student access scope.
- `lib/ai/prompts/{tutor,quiz}.ts`, `lib/ai/schemas.ts`: prompts and quiz output check.
- `lib/ai/rag/{chunk,embed,extract,ingest,notes,retrieve}.ts`: PDF and note indexing and search.
- `lib/ai/tutor/**`, `app/api/tutor/route.ts`, `lib/actions/tutor.ts`, `lib/db/queries/tutor.ts`: tutor server side.
- `lib/ai/quiz/**`, `lib/actions/quizzes.ts`, `lib/db/queries/quizzes.ts`, `quizScores.ts`: quiz server side.
- `lib/db/schema/ai.ts`, migration `0002_dear_captain_britain`: 10 new tables.
- `lib/actions/facultyMaterials.ts`, `lib/db/queries/{materials,faculty/materials}.ts`, `app/api/files/materials/[resourceId]/route.ts`: upload, list and open PDFs.
- `lib/progress/**` and the subject, graph and teacher class queries: quiz scores count in progress.
- `app/(faculty)/faculty/materials/**`, `components/faculty/materials/**`: teacher materials screen.
- `app/(app)/materials/**`, `components/materials/**`: student materials screen.
- `app/(app)/quizzes/**`, `components/quizzes/**`: quiz screens.
- `components/nav/sections.ts`: menu links Materials, Quizzes, AI tutor.

Docs (this session):
- `docs/ai.md`: rewritten to match the code.
- `docs/database_schema.md`: 10 AI tables, delete behaviour, privacy notes; removed the "Later tables" plan.
- `docs/roadmap.md`: status of 4.1–4.3.
- `docs/PROJECT_OVERVIEW.md`: status of materials, tutor and quizzes.
- `AGENTS.md`: corrected the AI lines (stack, structure, limits, §9).
- `NOTES.md`: assumptions below.
- `.env.example`: comments for the two AI keys.
- `docs/changes/2026-12-24-ai-features.md`: this file.

## Design decisions
No tokens, spacing, type or motion values were reviewed or changed in the docs session.

## Assumptions
Also in `NOTES.md`: daily limits, similarity bars, chunk and answer sizes, topic coverage with quizzes, notes indexed only on a question, scanned PDFs stay readable, migration `0002`, PR #27 moves to `0003`.

## Not done / follow-ups
- Tutor screen (`ai7`); update `docs/ai.md`, `roadmap.md` and `PROJECT_OVERVIEW.md` when it is merged.
- Check with real keys; tune the similarity bars.
- Check free-tier limits against the daily caps.
- Check Google's and Groq's data terms before real students use it.
- Apply migration `0002` before deploying.
- "Analyze my note" and "Gap finder" are cut.
