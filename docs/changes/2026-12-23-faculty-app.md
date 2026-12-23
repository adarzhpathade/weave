# Faculty app (`/faculty`)

- Date / tool + model / branch: 2026-12-23 / Claude Code (orchestrator) + Gemini Neon/Hydrogen via agy + Claude Haiku 5.5 for the last fixes / `feat/faculty-app`

## What changed

### Database & migrations
- `lib/db/schema/people.ts` — added `facultyTeaching` (`faculty_teaching`) table with unique `(user_id, subject_id, division_id)` and `(division_id, subject_id)` index.
- `lib/db/migrations/0001_useful_shriek.sql` — Drizzle migration creating `faculty_teaching`, foreign keys, and indexes.

### Auth & session
- `lib/auth/faculty.ts` — added `getSessionFaculty()`, `createFacultySession()`, `destroyFacultySession()`, `readFacultySession()`, `getFacultyUserByEmail()`, and `canTeach()` server-only helpers.
- `lib/auth/facultyCookie.ts` — added HMAC-SHA256 signing and verification for the `weave_faculty` cookie with a `"faculty."` domain prefix.

### Queries & progress
- `lib/db/queries/faculty/shared.ts` — added `takesSubject()`, `istToDate()`, `dateToIst()`, and `assignmentState()` shared helpers.
- `lib/db/queries/faculty/assignments.ts` — added `getFacultyAssignments()`, `getMarkingData()`, `getAssignmentFormOptions()`, `getAssignmentForEdit()`, and marking/date validation helpers; assignments include `description`, `averageMarks`, and `marksCount`.
- `lib/db/queries/faculty/classes.ts` — added `getFacultyClasses()` and `getFacultyClassDetail()` scoped via `takesSubject()` with aggregated progress only; class cards include `bands` and `lowestTopic`, and the class roster includes `work` (past-due assignment statuses); `classAssignments` computes `averageMarks` and `marksCount` strictly for the requested division (submitted/late papers with marks, `null` when none).
- `lib/db/queries/faculty/today.ts` — added `getFacultyToday()` composing the Today dashboard in parallel.
- `lib/db/queries/faculty/announcements.ts` — added `getFacultyAnnouncements()` returning authored announcements with audience and read counts.
- `lib/progress/class.ts` — added `computeClassProgress()` for pure class, unit, topic, and band aggregations.

### Server actions & push
- `lib/actions/facultyAssignments.ts` — added `createAssignment()`, `updateAssignment()`, `deleteAssignment()`, and `saveMarks()` Zod-validated actions with `canTeach()` checks.
- `lib/actions/facultyAnnouncements.ts` — added `createAnnouncement()` (one row per division) and `deleteAnnouncement()` actions with push dispatch.
- `lib/push/announcements.ts` — added `buildAnnouncementPushPayload()` and `notifyAnnouncement()` Web Push helpers for active students taking the subject.

### Routes (`app/(faculty)/`)
- `app/(faculty)/layout.tsx` — authenticated faculty shell layout redirecting to `/login?expired=1` when unauthenticated.
- `app/(faculty)/faculty/page.tsx` — Today dashboard route (`/faculty`) wrapped in `Suspense` with `FacultyTodaySkeleton`.
- `app/(faculty)/faculty/classes/page.tsx` — taught classes grid route (`/faculty/classes`).
- `app/(faculty)/faculty/classes/[subjectId]/[divisionId]/page.tsx` — class detail route with `?tab=` support.
- `app/(faculty)/faculty/assignments/page.tsx` — assignments list route with state and subject filters.
- `app/(faculty)/faculty/assignments/new/page.tsx` — new assignment route with `?subject=` and `?division=` prefill.
- `app/(faculty)/faculty/assignments/[assignmentId]/page.tsx` — paper marking route (`/faculty/assignments/[assignmentId]`).
- `app/(faculty)/faculty/assignments/[assignmentId]/edit/page.tsx` — edit assignment route.
- `app/(faculty)/faculty/announcements/page.tsx` — announcements route with `?new=1` composer trigger.
- `app/(faculty)/faculty/profile/page.tsx` — faculty profile route (`/faculty/profile`).

### UI & components (`components/faculty/`)
- `components/faculty/types.ts` — shared TypeScript types for faculty classes, assignments, marking, announcements, and Today data.
- `components/faculty/format.ts` — teacher name splitting (`splitTeacherName()`), greeting formatting, and date/step helpers.
- `components/faculty/shell/FacultyShell.tsx` — floating bottom pill, expandable menu panel at every width, focus trap, and `useFacultyShell()` context.
- `components/faculty/today/FacultyTodayScreen.tsx` — Today dashboard with marking hero, upcoming week, classes, and last announcement, using the slide-out panels.
- `components/faculty/classes/ClassesScreen.tsx` & `ClassPanel.tsx` — full-width summary strip and 4-column pastel class cards opening `ClassPanel` from the right.
- `components/faculty/classes/ClassDetailScreen.tsx`, `StudentWorkPanel.tsx`, `ClassBandBars.tsx` & `LeastCoveredTopic.tsx` — full-width class detail with Progress / Assignments / Students tabs, shared `ClassBandBars` and `LeastCoveredTopic`, `AssignmentPanel` for assignment rows, and `StudentWorkPanel` for student assignment history.
- `components/faculty/assignments/AssignmentsListScreen.tsx` & `AssignmentPanel.tsx` — filterable full-width assignment table opening `AssignmentPanel` from the right with due details, marking progress, average marks, instructions, and pinned actions.
- `components/faculty/assignments/AssignmentFormScreen.tsx` — full-width two-column create/edit form with live student `AssignmentPreview` inside `SidePanel`.
- `components/faculty/marking/MarkingScreen.tsx` & `StudentPanel.tsx` — keyboard-first paper marking screen with compact top summary strip, live `SaveBar` (`besidePanel`), and non-modal `StudentPanel` sharing draft state and shortcuts.
- `components/faculty/announcements/AnnouncementsScreen.tsx`, `AnnouncementPanel.tsx` & `AnnouncementScope.tsx` — filterable announcement list opening `AnnouncementPanel` for reading/deleting and the composer inside `SidePanel`, with shared `AnnouncementScope` badges.
- `components/faculty/profile/FacultyProfileScreen.tsx` — full-width account strip, taught classes list (2 columns at `xl`), and sign-out action.
- `components/faculty/ui/SidePanel.tsx` — floating right-hand panel (`420px` from `md` up, `12px` from edges, non-modal from `768px` and modal below, `duration-base` / `ease-out` slide, `animate-scrim-in` content swap, pinned footer).
- `components/faculty/ui/useLeaveGuard.ts` — document capture-phase click guard preventing unsaved-change loss across floating menu and page links without stopping menu-close propagation; used by `MarkingScreen` and `AssignmentFormScreen` with next-frame confirm dialog opening and stacking above `SidePanel`.
- `components/faculty/ui/*` — shared faculty UI primitives (`FacultyPage` full-width `<main>` frame, `PageHead`, `EmptyState`, `DataRow`, `FilterChips`, `ChoiceChips`, `SegmentedToggle`, `ClassTag`, `MarkBar`, `SaveBar`, `KeyHint`, `ConfirmDialog`, `Section`, `TextArea`).

### Service worker & offline (t23)
- `public/sw.js` — `/faculty` and `/faculty/...` navigations are network-only and never written to or read from a cache (marks and class lists stay off shared staff computers); offline they show `/offline`. `VERSION` bumped to `weave-v3` so old caches holding teacher pages are deleted on activate.
- `docs/pwa.md` — one line: teacher pages are never cached.

### PDF attachments (announcements)
- `lib/storage/{signer,presign,objects,validation}.ts` — private storage: SigV4 signing, presigned URLs, object checks (PDF magic bytes, max 20 MB), and a 60-second download link.
- `lib/actions/facultyFiles.ts` — faculty PDF upload action.
- `app/api/files/[announcementId]/route.ts` — returns the PDF through a short-lived link for the announcement.
- `components/faculty/announcements/PdfAttachmentRow.tsx` and `components/faculty/announcements/usePdfAttachment.ts` — PDF row in the composer and its upload hook.
- `components/nav/NotificationsPanel.tsx` — "Open PDF" pill on announcements that have a PDF.
- `proxy.ts` — `/api/files/` rule so the route is handled by the app.

## Design decisions
- **Desktop first (1440×900):** every screen is designed and finished for 1440×900 first, then checked at 1280 and 1024; mobile stays single-column and unbroken without phone-only polish.
- **Floating pill + full-width pages + slide-out row panels (user decision 2026-12-23):** teacher app uses the same floating pill and expanding menu as the student app at every width (`FacultyShell`), with no fixed sidebar (`FacultySidebarNav.tsx`, `AssignmentsListSide.tsx`, `ClassDetailSide.tsx`, `AnnouncementComposerSheet.tsx`, and `FacultyPage`'s `side*` props removed). Pages use the full width; clicking a row slides out `SidePanel` from the right (`420px` wide, `12px` from edges, non-modal from `768px` up and modal below) with that row's details and pinned footer actions. Motion uses the nav's `duration-base` (`260ms`) and `ease-out`, with `animate-scrim-in` content fade when switching rows.
- **Thin lines instead of cards:** sections and table rows use 1 px `border-line` hairlines and spacing rather than white card grids.
- **One dark hero:** filled surfaces are limited to one dark hero per screen, pastel subject cards/heroes, sheets/dialogs, and inputs.
- **Class colours:** each class reuses the student semester plan's 1-based `colorIndex` pastel token.
- **Keyboard-first marking:** marking rows support keyboard shortcuts with mono `KeyHint` indicators and a sticky `SaveBar` with `aria-live="polite"`.

## Assumptions
- One shared `/login` entry point for both student and faculty roles.
- Taught classes come from `faculty_teaching` rows.
- Teachers see only aggregated class totals/averages and never student notes or individual syllabus progress.
- A teacher can edit an assignment only if they teach every division attached to it.
- An assignment with any recorded marks cannot be deleted (`HAS_MARKS`).
- Posting an announcement creates one `announcements` row per selected division.
- Desktop-first layout for this phase by user decision.

## Not done / follow-ups
- Production needs migration `0001_useful_shriek.sql` applied and real rows seeded/inserted in `faculty_teaching`.
- Leave `DEMO_FACULTY_EMAIL` empty in production.
- Students have no on/off preference setting for announcement Web Push notifications.
- Announcement "read" counts only increment after a student presses "Mark all read" in the notifications panel.
- PR #27 also adds a migration `0001`, so whichever merges second must regenerate its migration.
- Phone layout works (single column, no horizontal scroll) but is not polished in this phase.
- Admin tools (CSV import, semester advancement) are not built.
- Vercel preview deployments use the production database.
