---
branch: feat/t9-faculty-announcements
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/announcements/**, app/(faculty)/faculty/announcements/**
subagents: not-allowed
shell: no
---

# t9 — Announcements (`/faculty/announcements`)

## Goal
Tell a class something in ten seconds and see how many have read it. Data: `getFacultyAnnouncements` (`lib/db/queries/faculty/announcements.ts`); classes come from the session's `teaching`; actions: `lib/actions/facultyAnnouncements.ts`.

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md` (desktop first: 1440x900 is what gets judged), `AGENTS.md` §5 §8 §10, every file in
`components/faculty/ui/`, `components/faculty/shell/` and `components/faculty/format.ts` (use these parts, never rebuild them), `components/faculty/types.ts`,
the query/action files named below, and the student components named in the design brief.
Also `components/nav/NotificationsPanel.tsx`: how students see an announcement.

## Layout at 1440×900
- `PageHead`: label "SENT TO YOUR STUDENTS' BELL", title "Announcements".
- `grid-cols-faculty` but here the **side is the composer**, always open and sticky; there is no "New" button on desktop. `?new=1` focuses its title field (and opens it as a sheet on phone, where a lime "New" button is in the header).
- **Main: what you posted**, newest first, grouped "Today", "This week", "Earlier" (IST): hairline rows with columns: time mono (like the bell panel), then kind + ClassTag in mono, title bold (`text-lead font-extrabold`), full body (max 3 lines, "Show more"), attached
  file name with a clip icon when `fileName` exists; right-aligned read count: "18 / 30" big tabular, "read" under it, with a thin bar. "Delete" text button on hover/focus → `ConfirmDialog` ("Delete this announcement? It disappears from students' bell.").
  Filter chips: All, Class, Exam, Material + subject chips. Empty: "Nothing posted yet. Your first announcement goes straight to your students' bell."
- **Side: composer**
  - "To": subject pastel `ChoiceChips` (single) + divisions multi, all selected by default.
  - "About": Class, Exam, Material (single chips, default Class).
  - Title input (placeholder changes with the kind: "No lecture on Monday" / "Class test on Friday" / "Unit 3 slides are up"), message textarea (optional, 4 rows, counter from 1800 of 2000).
  - Leave a clean slot between the message and the button for a file attachment (a later task adds it; do not render a placeholder).
  - Live preview on night background exactly like a bell row ("now", dot, title, body, "Class · CN").
  - Lime wide button "Post to CSIT-1 and CSIT-2" (the label names the selected classes). Ctrl/Cmd+Enter posts.
- Posting: the new rows appear at the top with `animate-lift` (refresh from the server, no optimistic ghost left behind on failure), the form clears but keeps the class, focus returns to the title, `aria-live` says "Posted.". Errors inline; typed text is never lost.

## Always
- Page file: sync default export, `metadata.title`, `<Suspense fallback={<…Skeleton />}>` around the async content, `getSessionFaculty()` → `redirect("/login?expired=1")`, `notFound()` for null data.
- Skeleton with the same layout, empty state, long text (60-character names, 120-character titles), 0 and 60 students.
- Works in light and dark (never assume white). No hex, no arbitrary values, no `any`, no new tokens (put a missing one under Requests), only files_allowed touched.
- Finish with REPORT.md, then print TASK COMPLETE.
