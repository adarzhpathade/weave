---
branch: feat/ai8-quiz-ui
base: feat/ai
model: gemini-4-hydrogen-high
files_allowed: app/(app)/quizzes/**, components/quizzes/**, components/subjects/SubjectDetailScreen.tsx
subagents: not-allowed
shell: no
---

# ai8 — Quiz screens and entry points

Quality bar as Home and Notes: calm, typographic, clearly Weave. Hairlines, not boxes.

**`/quizzes`** (full width, head like Notes: eyebrow "3 of 5 new quizzes left today", h1 "Quizzes", subject chips, `?subject=` preselects): per subject a heading, then unit rows: number and title, best score with words ("80% · Passed", "40% · Try again", "Not taken"), attempts, a button "Start quiz" / "Try again". Units without material: quiet text "No material yet" and no button. Clicking the row opens the right `SidePanel` with the unit's topics, each with its best score and its own "Start". Score ≥ 50 is passed. One line explains: "A topic counts as covered when you have a note and score at least 50% on its quiz, if you took one."
- Starting can take 5–20 s: the button shows "Making your quiz…", other start buttons are disabled, a live region says it, the student can leave. Then go to `/quizzes/<id>`. Errors from the action appear next to the row.
- `configured: false`: a line "New quizzes aren't set up yet", the rest of the page works.

**`/quizzes/[quizId]`** — one question at a time in a readable centre column: top line with subject tag, unit or topic, "2 of 6" and a thin progress line; large question; four full-width options (letter A–D, hairline border, selected = ink border + filled letter, at least 44 px); Back / Next, last one "Finish". Keyboard: 1–4 or A–D choose, Enter next, arrow keys inside the options (real radio group). Answers can be changed until Finish. Skipping is not possible: Next stays disabled until something is picked. Leaving with answers given asks first: reuse `components/faculty/ui/useLeaveGuard.ts` and `ConfirmDialog.tsx`.
- **Result** on the same page after submitting: big score %, "4 of 6 right", passed or not in words, one sentence about what it means for progress, then every question with the student's answer, the right answer (tick/cross icon and words, not only colour) and the explanation. Actions: "Another quiz" (`startQuiz({ another: true })`), "Ask the tutor" → `/tutor?subject=…`, "Back to quizzes". Focus moves to the result heading. If submitting fails the answers stay and "Try again" works.
- Skeletons, empty and error states, `notFound()` for null.

**Subject page** (`SubjectDetailScreen.tsx`): inside each open unit, after the topics, one hairline line with two quiet links: "Quiz this unit" → `/quizzes?subject=<id>` and "Ask the tutor" → `/tutor?subject=<id>`. Nothing else changes there.

Read `AGENTS.md` and `tasks/ai-contract.md` completely first: its names, types, access rules and screen rules are binding. The foundation (`lib/ai/**`, tables, types) and quiz-aware progress are already in this branch: use them, do not change them. Other workers build the neighbouring parts right now; import what the contract names even if the file is not there yet.
