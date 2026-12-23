---
branch: feat/t5-faculty-today
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/today/**, app/(faculty)/faculty/page.tsx
subagents: not-allowed
shell: no
---

# t5 — Today (`/faculty`)

## Goal
The teacher opens Weave and knows in two seconds what is left to mark and what is coming. Data: `getFacultyToday` (`lib/db/queries/faculty/today.ts`).

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md` (desktop first: 1440x900 is what gets judged), `AGENTS.md` §5 §8 §10, every file in
`components/faculty/ui/`, `components/faculty/shell/` and `components/faculty/format.ts` (use these parts, never rebuild them), `components/faculty/types.ts`,
the query/action files named below, and the student components named in the design brief.

## Layout at 1440×900 (everything below fits in the first view with the demo data)
- **Header row:** mono "WED, 23 DEC · SEMESTER 5" left; right: ghost "New announcement" (`/faculty/announcements?new=1`) and ink "New assignment" with plus icon.
- `grid-cols-faculty`: main and side with the vertical hairline.
- **Main**
  1. Greeting, same type as Home (`text-greet font-extrabold tracking-display`): grey "Evening," then ink "Prof. Joshi" on the second line. Use `greetingWord` and `greetingName`.
  2. **The dark hero** (the only filled surface in main; `bg-night text-on-night rounded-md shadow-float`, 28px padding). Left: mono "TO MARK · OS" with the lime dot, the
     assignment title (`text-h2 font-extrabold`, max 2 lines), division tags, "Was due Tue, 22 Dec". Right: a very large tabular number (papers left on this assignment,
     `text-greet`) with "papers left" under it. Bottom row above a night hairline: a segmented bar of what is already marked with its mono legend (on night the
     unmarked part uses `bg-night-line`), and the lime pill "Start marking →" ("Keep marking →" when some are marked). The whole hero links to the marking screen.
     Below it, only when more assignments wait: a quiet text link "3 more assignments to mark →" (`/faculty/assignments`).
     Nothing to mark: title "All marked", line "Every paper you collected is marked.", and the next due assignment as the small line; pill "Assignments →".
  3. **Due this week** (`Section`, link "All assignments →"): hairline rows: date block (weekday mono + day number, like Home), title, ClassTags, time right-aligned, sliding arrow →
     marking screen. Empty: "Nothing due in the next 7 days."
- **Side**
  1. **Classes** (`Section`, link "See all →"): one pastel tile per class, stacked with 8px gaps, ~84px high: "CN" big + division mono on the left, class average "57%" big on the right with
     its status word, and "12 to mark" in mono only when > 0. Hover: tile moves 4px right. Links to the class.
  2. **Last announcement** (`Section`, action "New"): kind + class + relative time in mono, title bold, body two lines, "18 of 30 read". Empty: "You haven't posted anything yet."
- **No classes at all:** greeting plus one `EmptyState`: "You don't teach any classes yet. Ask the department to add you."
- Entrance: header, greeting, hero, sections in `stagger` steps; numbers do not count up.
- 1024px: side column narrows; below 768px everything stacks in the order hero, due this week, classes, announcement.

## Always
- Page file: sync default export, `metadata.title`, `<Suspense fallback={<…Skeleton />}>` around the async content, `getSessionFaculty()` → `redirect("/login?expired=1")`, `notFound()` for null data.
- Skeleton with the same layout, empty state, long text (60-character names, 120-character titles), 0 and 60 students.
- Works in light and dark (never assume white). No hex, no arbitrary values, no `any`, no new tokens (put a missing one under Requests), only files_allowed touched.
- Finish with REPORT.md, then print TASK COMPLETE.
