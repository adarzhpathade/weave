---
branch: feat/ai5-quiz-api
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: lib/ai/quiz/**, lib/actions/quizzes.ts, lib/actions/quizzes.test.ts, lib/db/queries/quizzes.ts
subagents: not-allowed
shell: no
---

# ai5 — Practice quizzes server: generation, cache, scoring

`lib/ai/quiz/` holds the logic, the actions stay thin.
1. `startQuiz(scope)`: student session; Zod; subject visible, unit in subject, topic in unit. `getEligibleResourceIds(scope, subjectId, unitId)`; empty → `NO_MATERIAL` "Your teacher hasn't shared material for this unit yet." `sourceHash` = sha256 of the sorted resource ids.
   - Reuse first: the newest quiz of this scope and hash that this student has not attempted → return it, costs nothing. If all are attempted: with `another` true and fewer than `QUIZ_VARIANTS_PER_SCOPE` → make a new one; otherwise the one this student attempted longest ago.
   - Making one: `isAiConfigured`, `consumeQuota(userId, "quiz")`, `embedQuery` of unit title + topic titles (topic scope: the topic title), `searchMaterial` with `unitId`, up to 6 chunks and a lower similarity bar than the tutor (0.45, constant next to the logic); nothing → `NO_MATERIAL`. `generateStructured` with task `quiz`, `QUIZ_QUESTION_COUNT` questions, `avoidQuestions` from the other variants, about 3000 output tokens; `toStoredQuiz`; null → one retry, then `AI_FAILED`. Every failure after `consumeQuota` refunds once.
   - Codes: `UNAUTHORIZED, INVALID_INPUT, NOT_FOUND, NO_MATERIAL, AI_NOT_CONFIGURED, LIMIT_REACHED, AI_BUSY, AI_FAILED`.
2. Access to an existing quiz (`getQuizPlay`, `submitQuiz`): subject visible, and either the student's current `sourceHash` for that scope matches the quiz or the student already attempted it. Otherwise not found.
3. `getQuizPlay` never contains `correctIndex` or `explanation`, not even in an unused field.
4. `submitQuiz`: one answer 0–3 per question; scored on the server; insert the attempt; result with every question, best score of the scope, `passed` = score ≥ `QUIZ_PASS_SCORE`; `revalidatePath` for `/quizzes`, `/home`, `/subjects`, `/subjects/[subjectId]` (page), `/graph`. A second submit of the same quiz is a new attempt, that is allowed.
5. `getQuizzesPage`: current-semester visible subjects in plan order with `colorIndex`, units, topics, best score per scope, attempts, `hasMaterial` per unit (unit or whole-subject material that is ready and shared with the division), usage. A handful of grouped queries, no N+1. A unit's `bestScore` is its whole-unit scope.
6. Tests with mocks: reuse order, variants, refund, no answer leak in `QuizPlayData`, scoring, access by hash.

Read `AGENTS.md` and `tasks/ai-contract.md` completely first: its names, types, access rules and screen rules are binding. The foundation (`lib/ai/**`, tables, types) and quiz-aware progress are already in this branch: use them, do not change them. Other workers build the neighbouring parts right now; import what the contract names even if the file is not there yet.
