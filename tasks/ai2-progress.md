---
branch: feat/ai2-progress
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: lib/progress/**, lib/db/queries/quizScores.ts, lib/db/queries/home.ts, lib/db/queries/subjects.ts, lib/db/queries/graph.ts, lib/db/queries/faculty/classes.ts, lib/db/queries/faculty/classes.test.ts, components/graph/**, components/subjects/**, components/home/**
subagents: not-allowed
shell: no
---

# ai2 — Quiz scores count towards progress, everywhere at once

Read `tasks/ai-contract.md` sections 1, 3 (`quizAttempts`) and 6. The table `quizAttempts` in `@/lib/db/schema` is being created by another worker right now with exactly that shape: import it, do not create it.

1. `lib/progress/index.ts`: implement section 6. `isTopicCovered(noteCount, bestQuizScore = null)`; `UnitProgressInput` gets an optional `quizAverage: number | null`; `computeUnitProgress(topicNoteCounts, quiz?)` with `quiz = { topicBestScores: (number | null)[]; unitQuizAverage: number | null }`; `computeSubjectPercent` uses the unrounded unit ratio including quizzes; one helper that turns scope bests into `{ topicBest, unitAverage }`. Without attempts every number stays exactly as today: all existing tests keep passing unchanged. Add tests: note but failed quiz = not covered; quiz ≥ 50 without a note = not covered; average over several scopes; 0.7/0.3 mix; clamping; class averages.
2. `lib/progress/class.ts`: accept quiz scope bests per student and use the same functions, so a class average equals the average of what the students see. Still aggregates only.
3. `lib/db/queries/quizScores.ts` (server-only): one grouped query (`max(score)` by user, unit, topic) for given user ids and subject ids. No N+1. Class queries stay scoped to the class's students.
4. Use it in `home.ts`, `subjects.ts` (page and detail), `graph.ts`, `faculty/classes.ts`, and in `components/graph/progress.ts` (graph data must carry what it needs). Find every other place that derives "covered" or a percentage from note counts and fix it too.
5. `components/subjects`: `TopicRow` gets `covered: boolean` and `bestQuizScore: number | null`; `UnitBlock` gets `percent` and `quizAverage: number | null`. In `SubjectDetailScreen` the tick follows `covered`, the bar follows `percent`, and a topic with notes but a failed quiz shows "Quiz 40%" in words (not covered). The link target of a topic still depends on `noteCount`. Look and layout stay as they are.
6. List in REPORT.md every file that computed progress and how it changed.
