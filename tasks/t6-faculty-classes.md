---
branch: feat/t6-faculty-classes
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/classes/**, app/(faculty)/faculty/classes/**
subagents: not-allowed
shell: no
---

# t6 — Classes and Class detail

## Goal
See how each class is doing with the syllabus, in totals only, and what to teach again. Data: `getFacultyClasses`, `getFacultyClassDetail` (`lib/db/queries/faculty/classes.ts`).

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md` (desktop first: 1440x900 is what gets judged), `AGENTS.md` §5 §8 §10, every file in
`components/faculty/ui/`, `components/faculty/shell/` and `components/faculty/format.ts` (use these parts, never rebuild them), `components/faculty/types.ts`,
the query/action files named below, and the student components named in the design brief.

## A. `/faculty/classes` at 1440×900
- `PageHead`: label "SEMESTER 5 · 4 CLASSES", title "Your" ink + "classes" grey.
- The student app stacks subject cards like a wallet; here they stand **side by side like folders on a desk**: a grid of 4 equal columns (3 at 1024, 1 on phone), 16px gaps, each
  a tall pastel card (`rounded-scard`, min height about 440px, subject colour, `text-on-sub`). Inside, top to bottom: mono "CSIT-501 · CN"; subject name (`text-card-name font-extrabold`); at the bottom the
  division as the big word ("CSIT-2", `text-h1 font-black tracking-display`), a hairline in current colour, then a 2×2 of stat pairs: Average "57%" + status word, Students "30",
  Open "2", To mark "12". Hover/focus: the card rises 8px (`transition-transform`, spring) and a night circle with an arrow appears top right. Whole card is one link. Enter with `animate-lift delay-list`.
- Empty: "You don't teach any classes yet. Ask the department to add you."

## B. `/faculty/classes/[subjectId]/[divisionId]` at 1440×900
- **Hero band**: full content width, subject pastel, `rounded-hero`: back button + mono code left, right "New assignment" night pill (`/faculty/assignments/new?subject=…&division=…`). Title: subject name,
  then the division in the same size at 60% opacity. One row of four stat pairs split by vertical hairlines (as in SubjectDetailScreen): Class average, Students, Open, To mark. Total height ≤ 260px.
- `SegmentedToggle` under it: Progress · Assignments · Students (kept in `?tab=`, default Progress).
- **Progress tab**, main + side:
  - Main "Units": one row per unit: number, title, wide 8px bar, "64%" right-aligned, chevron. Opens to its topics: title, thin bar, "41% of the class". Topics under 30% carry the mono tag "TEACH AGAIN?" (text, not only colour).
    First unit open by default.
  - Above the units one sentence that answers the teacher's question: "Least covered: **Deadlock detection** (12% of the class)". Hide if every topic is ≥ 60%.
  - Side "Where the class stands": the four bands as rows: word, count, horizontal bar of its share: Mastered, In progress, Low, Not started. Under it, muted: "Totals only. Students' notes stay private."
- **Assignments tab**: `DataRow` table: title + unit, due, MarkBar + "18 / 30", state word, → marking. Empty: "No assignments for this class yet." + New assignment.
- **Students tab**: table: enrollment no. (mono), name, Submitted, Late, Not submitted, Not marked (numbers right-aligned, zero in muted). Search by name or number and a toggle "Missing work" (only students with
  notSubmitted > 0). No syllabus progress per student anywhere. Rows are not links. Count line "30 students". Empty: "No students in this class yet."

## Always
- Page file: sync default export, `metadata.title`, `<Suspense fallback={<…Skeleton />}>` around the async content, `getSessionFaculty()` → `redirect("/login?expired=1")`, `notFound()` for null data.
- Skeleton with the same layout, empty state, long text (60-character names, 120-character titles), 0 and 60 students.
- Works in light and dark (never assume white). No hex, no arbitrary values, no `any`, no new tokens (put a missing one under Requests), only files_allowed touched.
- Finish with REPORT.md, then print TASK COMPLETE.
