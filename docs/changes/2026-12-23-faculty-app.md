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
- `lib/db/queries/faculty/assignments.ts` — added `getFacultyAssignments()`, `getMarkingData()`, `getAssignmentFormOptions()`, `getAssignmentForEdit()`, and marking/date validation helpers.
- `lib/db/queries/faculty/classes.ts` — added `getFacultyClasses()` and `getFacultyClassDetail()` scoped via `takesSubject()` with aggregated progress only.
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
- `components/faculty/shell/FacultyShell.tsx` — floating bottom pill, expandable menu panel, focus trap, and `useFacultyShell()` context.
- `components/faculty/today/FacultyTodayScreen.tsx` — Today dashboard with marking hero, upcoming week, classes, and last announcement.
- `components/faculty/classes/ClassesScreen.tsx` & `ClassDetailScreen.tsx` — classes grid and class detail with Progress / Assignments / Students tabs.
- `components/faculty/assignments/AssignmentsListScreen.tsx` & `AssignmentFormScreen.tsx` — filterable assignment table and create/edit form.
- `components/faculty/marking/MarkingScreen.tsx` — keyboard-first paper marking screen with live save bar.
- `components/faculty/announcements/AnnouncementsScreen.tsx` — announcement list and composer sheet.
- `components/faculty/profile/FacultyProfileScreen.tsx` — two-column profile with taught classes and sign-out action.
- `components/faculty/ui/*` — shared faculty UI primitives (`FacultyPage`, `PageHead`, `EmptyState`, `DataRow`, `FilterChips`, `ChoiceChips`, `SegmentedToggle`, `ClassTag`, `MarkBar`, `SaveBar`, `KeyHint`, `ConfirmDialog`, `Section`, `TextArea`).
- `components/faculty/ui/FacultyPage.tsx` — new `side`, `sideLabel`, `sideFooter` and `sideBelow` props: at `xl` the side content becomes a fixed right `<aside>`; below `xl` it stacks after `<main>` (or is hidden with `sideBelow="hidden"`).
- `components/faculty/shell/FacultySidebarNav.tsx` — navigation shown at the top of the right sidebar (`xl`).
- `components/faculty/assignments/AssignmentsListSide.tsx` — page info for the assignments list in the right sidebar.
- `components/faculty/classes/ClassDetailSide.tsx` — page info for the class detail in the right sidebar.

### Service worker & offline (t23)
- `public/sw.js` — `/faculty` and `/faculty/...` navigations are network-only and never written to or read from a cache (marks and class lists stay off shared staff computers); offline they show `/offline`. `VERSION` bumped to `weave-v3` so old caches holding teacher pages are deleted on activate.
- `components/faculty/ui/FacultyPage.tsx` — the footer wrapper is `hidden xl:block` (its border and padding no longer leave a stray line below `xl`); a page with only `sideFooter` renders no aside below `xl`. The `xl` look is unchanged.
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
- **Full width with a right sidebar (user decision):** content uses the full width. From 1280 px every faculty page has a fixed 376 px right sidebar: navigation on top, page info below, main button pinned at the bottom. The floating pill stays below 1280 px.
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
