---
branch: feat/t2-faculty-shell
base: feat/faculty-app
model: gemini-4-neon-high
files_allowed: components/faculty/types.ts, components/faculty/format.ts, components/faculty/format.test.ts, components/faculty/ui/**, components/faculty/shell/**, components/faculty/profile/**, app/(faculty)/layout.tsx, app/(faculty)/error.tsx, app/(faculty)/faculty/profile/**, app/globals.css, components/nav/MenuPanel.tsx, components/nav/sections.ts
subagents: not-allowed
shell: no
---

# t2 — Faculty shell, shared parts and Profile

## Goal
The frame every teacher screen sits in, and the small set of shared parts that make the screens look like one product.
Other workers build five screens on top of this at the next step, so the parts must be finished, documented and beautiful.

**Desktop first:** 1440×900 is the size that gets judged; phone only must not break. See the Layout section of the design brief.

## Read first
`tasks/faculty-contract.md`, `tasks/faculty-design.md`, `AGENTS.md` §5 and §8, `app/globals.css`, everything in `components/nav/`,
`components/home/HomeScreen.tsx`, `components/subjects/SubjectsScreen.tsx`, `components/assignments/{AssignmentSheet,StatusChip,classes}`,
`components/profile/ProfileScreen.tsx`, `components/ui/*`, `app/(app)/layout.tsx`.

## Steps
1. `components/faculty/types.ts`: copy the Types block of the contract verbatim.
2. **Tokens** in `app/globals.css` (one commented "faculty" block; do not change existing values): `--w-faculty: 1344px`
   (`--container-faculty`), `--cols-faculty: minmax(0, 1fr) 22.5rem` with utility `grid-cols-faculty`,
   `--cols-marking: minmax(0, 1fr) auto auto minmax(0, 14rem)` with utility `grid-cols-marking`, `--h-savebar: 64px`,
   utility `bottom-savebar` (sits 12px above the nav pill, safe-area aware, uses `--s-dock`), utility `pb-savebar` (screen bottom
   padding that clears pill + save bar). Add others only if a part below needs them.
3. **Shell** `components/faculty/shell/FacultyShell.tsx`: like `AppShell` without notifications: pill with the current place, theme
   toggle and lime Menu button; menu panel; focus trap; closes on navigation. Reuse `NavPill`, `ThemeToggle`, `useFocusTrap`, and
   `MenuPanel`. Make `MenuPanel` accept the menu list and its meta text as props with the student menu as the default, so there
   is one implementation; the student menu must render exactly as before.
   Teacher menu: 01 Today ("Today") · 02 Classes ("4 classes") · 03 Assignments → All assignments, New assignment · 04 Announce →
   All announcements, New announcement (`/faculty/announcements?new=1`) · 05 Profile → My profile, Sign out. Pill label: "Today", "Classes",
   "Assignments", "Marking" (on `/faculty/assignments/[id]`), "Announce", "Profile".
   Export `useFacultyShell()` giving `{ name, email, teaching }`.
4. `app/(faculty)/layout.tsx`: same pattern as the student layout using `getSessionFaculty()` and `signOutFaculty` (contract),
   no session → `redirect("/login?expired=1")`. `app/(faculty)/error.tsx` renders `FacultyError` (check the bundled Next docs in
   `node_modules/next/dist/docs/` for the current error file props).
5. **Shared parts** `components/faculty/ui/` (one file each, props typed, short doc comment on when to use it):
   - `FacultyPage` ({ children, saveBar? }): `<main>` with the container, gutters and bottom padding.
   - `PageHead` ({ label, title, muted?, back?, actions? }): mono label row with actions right, then the title
     (`text-screen-title font-black tracking-display`) with an optional grey second part; back = round 40px button.
   - `Section` ({ title, count?, action?, children }): hairline on top, heading row (`text-row font-bold` + mono count) and a small
     "See all →" link slot.
   - `FilterChips<T>` ({ label, options: { id, label, count? }[], value, onChange }): exactly the Subjects filter chip look; scrolls
     sideways on phone without a scrollbar.
   - `SegmentedToggle<T>`: the List/Calendar toggle look, generic.
   - `MarkBar` ({ submitted, late, notSubmitted, total, legend? }): one 8px rounded bar split into lime / amber / red / line segments with
     2px gaps, grows in with `animate-grow`; `legend` adds a mono line "18 submitted · 4 late · 2 not submitted · 6 left".
     `role="img"` with a full text label.
   - `ProgressLine` ({ percent, label? }): 8px ink bar + number + status word (reuse `statusBand`).
   - `SubjectDot` / `ClassTag` ({ colorIndex, short, division? }): small pastel pill "CN · CSIT-2".
   - `DataHead` / `DataRow` ({ columns class, href?, children }): the hairline table row of the design brief (mono column heads, 60px rows, hover surface,
     sliding arrow, whole row clickable, correct semantics). Used by every list.
   - `KeyHint` ({ children }): small mono key cap ("S", "Enter") with a hairline border.
   - `StatusPicker` ({ value: MarkStatus | null, onChange, name, compact? }): the most used control of the teacher app. Three-way radio group
     Submitted / Late / Not submitted in one pill track. Desktop: 36px high track with full words, fixed
     width so a column of 30 pickers lines up perfectly; phone: equal 44px segments with short words ("In", "Late", "No"). Selected segment fills lime / amber / red with `text-on-status` and `animate-pop`; pressing the
     selected one again clears it (value null). Arrow keys move, Space selects, visible focus.
   - `ConfirmDialog` ({ open, title, body, confirmLabel, tone, busy, error, onConfirm, onCancel }): scrim + centred dialog on desktop, bottom sheet on
     phone, same motion classes and focus trap as `AssignmentSheet`.
   - `SaveBar` ({ visible, message, busy, error, primaryLabel, onSave, onDiscard }): dark (`bg-night text-on-night`) rounded bar above the pill, slides up when
     visible; message left, "Discard" ghost and lime primary right; `aria-live`.
   - `EmptyState` ({ title, body, action? }), `FacultyError` ({ title, retry }), `Skeleton` helpers (`SkelLine`, `SkelBlock`).
   - `Field` (label, hint, error wiring), `TextArea` matching `Input`, `ChoiceChips` (single/multi select chips for forms, with optional
     pastel colour), all with proper label/aria.
6. `components/faculty/format.ts` + test: `splitTeacherName("Prof. Meera Joshi")` → `{ honorific: "Prof.", first, last, initials: "MJ" }` (handles
   Dr./Prof./Mr./Mrs./Ms., one-word names), `greetingName` → "Prof. Joshi", `papersText(n)`, `studentsText(n)`, `dueText(iso, now)` →
   "Due today, 5:00 pm" / "Due Fri, 25 Dec" / "Was due Tue, 22 Dec". Server-safe, IST, no hydration mismatch.
7. **Profile** `/faculty/profile`: label "Teacher · CSIT", title honorific+first in ink and last name in grey, "Account" hairline rows (email,
   department), "Classes" rows (ClassTag + subject name + semester, each linking to the class), Sign out ghost button. Desktop: two columns.
   Skeleton + empty classes text.
8. REPORT.md with a short usage example of every shared part (other workers read it), then print TASK COMPLETE.

## Done when
- [ ] Student menu and pill unchanged. Light and dark both good at 1440, 1280 and 1024 px; 390 px does not break.
- [ ] No hex, no arbitrary values, no `any`, only files_allowed touched.
