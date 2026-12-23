---
branch: feat/t27-panel-classes
base: feat/faculty-app
model: gemini-4-hydrogen-high
files_allowed: components/faculty/classes/**, components/faculty/types.ts, lib/db/queries/faculty/classes.ts, lib/db/queries/faculty/classes.test.ts, app/(faculty)/faculty/classes/**
subagents: not-allowed
shell: no
---

# t27 — Classes and class detail: full width, class and student panels from the right

**Data** (`lib/db/queries/faculty/classes.ts`, no additional queries, no student's notes or personal progress may ever leave the server):
- `FacultyClassCard` gets `bands: Record<ProgressStatusBand, number>` and `lowestTopic: { title: string; coveredPercent: number } | null`, from the same `computeClassProgress` result `getFacultyClasses` already computes (add the topic title to the existing units/topics query). `lowestTopic` follows the rule of `findLowestTopic` (move the rule to one shared place, do not copy it). `FacultyClassDetail` already has `bands`; keep the types consistent.
- `ClassRosterRow` gets `work: { assignmentId: string; title: string; dueAt: string; status: MarkStatus | null }[]`: this class's past-due assignments, newest first, from the mark rows `getFacultyClassDetail` already loads. The counts must stay equal to it. Update the tests and add one for each new field.

**`/faculty/classes`**
- Under PageHead one hairline strip across the full width with the old summary: Papers to mark, Students, Open assignments (large numbers, mono labels). Remove the side column.
- Four coloured cards as now. Clicking a card opens **`ClassPanel.tsx`** (new, reused by Today later: props `id, open, cls, returnFocusId, onClose`). The round arrow on the card becomes a real link straight to the class page, above the button layer, visible at all times.
- `ClassPanel`: eyebrow = class tag and code; title = subject name + division; big average % with its band word; papers to mark, open assignments, students; "Where the class stands" (the four band bars); "Least covered" topic with percent and the "Teach again?" tag. Footer: lime "Open class" and, when papers are waiting, a quiet "N to mark" link to `?tab=assignments`.

**`/faculty/classes/[subjectId]/[divisionId]`**
- Remove the side column. On the **Progress** tab, above the units: "Where the class stands" as four columns across the width (2x2 below `md`) and "Least covered" next to or under it, with the privacy sentence. The other tabs don't show it.
- **Assignments tab**: rows open the existing `AssignmentPanel` (from `components/faculty/assignments/`, do not change it). Note its counts then cover only this class, which is right here.
- **Students tab**: rows open **`StudentWorkPanel.tsx`** (new): eyebrow = enrollment no.; title = name; submitted / late / not submitted / not marked counts; list of `work` with date and status in words and colour, each a link to that assignment's marking page; empty text "No past assignments yet". No progress and no notes: teachers must not see those per student.
- Changing the tab, the search or the filter so the row is gone closes the panel. Class band bars exist once as a component, used by both the tab and `ClassPanel`; empty `ClassDetailSide.tsx`.
- Skeletons match.

## Shared rules (same in every row-panel task)
**User decision, approved after seeing the Assignments list:** no fixed right column anywhere. Pages use the full width. Clicking a row slides out `SidePanel` from the right with that row's info and actions. The floating pill menu stays as it is.
- Copy the pattern of `components/faculty/assignments/{AssignmentsListScreen,AssignmentPanel}.tsx` and `components/faculty/ui/SidePanel.tsx`: read all three completely first. The opening element is a real `<button data-panel-trigger aria-expanded aria-controls>`; the open row stays `bg-surface`; clicking the open row again closes it; another row swaps the content (`contentKey`); keep the last item in state so the panel keeps its content while it slides out; pass `returnFocusId`. Render the panel outside `<FacultyPage>`.
- Panel look = `AssignmentPanel`: groups separated by `border-t border-line pt-4`, one big number at most, `Fact`-style label/value lines, main action in the pinned `footer`.
- Remove `side`, `sideLabel`, `sideFooter`, `sideBelow` from your pages and their skeletons. Nothing that was in the old column may disappear without a place: this task says where each part goes.
- Desktop first: judge at 1440x900, then 1280, 1024; at 390 one column, nothing wider than the screen. Do not leave a big empty right half: spread content over the width as described.
- Read `AGENTS.md` §5, §8, §10. Tokens and existing utilities only: no hex, no arbitrary `[...]` values, no new CSS (`app/globals.css` is not yours; ask under Requests). No `any`, no new dependency. Reuse existing components. ESLint fails on setState directly in an effect body, on reading/writing refs during render, and on reassigning an outer variable inside `.map`. Import casing exact (`TextArea`, not `Textarea`). Light and dark both.
- Touch only `files_allowed`. Delete a file you make unused by emptying it to `export {};` and listing it under Requests. Needs outside your files go under Requests in REPORT.md, never worked around silently.
- Finish with REPORT.md (done, files, assumptions, requests), then print TASK COMPLETE.
