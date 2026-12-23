# Research paper: remove highlighted placeholders
- Date / tool + model / branch: 2026-12-15 / Claude Code, Opus 5.5 / main folder (uncommitted)
## What changed
- `docs/academic/paper/weave-paper.html`: removed every yellow `.todo` placeholder, the `.todo` style and the "draft for guide review" note.
  - Author block: `[College Name], [City], India` → "Acropolis Institute of Technology and Research, Indore, India"; `[email]` lines removed; the `[Guide Name]` author removed.
  - Abstract: removed the placeholder sentence about key results.
  - Introduction: `[College Name]` → Acropolis Institute of Technology and Research, Indore.
  - Evaluation: Table VI now shows only the target row ("Performance targets (mobile)"); removed the empty "Results: …" sentences in Scalability, Usability study and AI tutor; "[one/two] weeks (N = [ ], from [divisions])" → "one to two weeks"; "[50] questions" → "questions".
  - Acknowledgment: "[Guide Name] … [College Name]" → "their project guide and the Department of CSIT, Acropolis Institute of Technology and Research, Indore".
- `docs/academic/paper/Weave-Research-Paper.pdf`: re-rendered with `render.cjs`.
## Assumptions
- College name taken from HANDOFF (Acropolis Institute of Technology and Research, Indore). No result numbers were invented; the evaluation sections now describe the method only.
## Not done / follow-ups
- When real measurements exist (Lighthouse, k6, SUS, tutor test), add them back to Section IX.

## Update: reference numbering (same day)
- `weave-paper.html`: the 23 references are now numbered in order of first citation in the text (IEEE style): first cited = [1], then [2], and so on. Each in-text `[n]` was remapped and the reference list was reordered to match. Old to new: 15→1, 13→2, 19→3, 5→4, 17→5, 16→6, 9→7, 6→8, 7→9, 8→10, 14→11, 1→12, 4→13, 11→14, 12→15, 20→16, 21→17, 22→18, 18→19, 10→20, 23→21, 2→22, 3→23. Checked by script: citations first appear as 1, 2, 3 ... 23 with none missing. Abstract has no citations. PDF re-rendered.
- Still wrong in the paper (not changed): Section VIII says the reminder job runs "hourly"; no schedule is configured yet.
