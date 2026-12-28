# Finish the student app and the PWA
- Date / tool + model / branch: 2026-12-25 / Gemini Hydrogen (High) / `feat/w2-student-finish`

## What changed
- `lib/auth/session.ts` — included `onboardedAt` on `SessionStudent` and `getSessionStudent()`.
- `lib/db/queries/students.ts` — included `notifyAnnouncement` and `onboardedAt` in `getStudentByEmail()`.
- `lib/db/queries/electives.ts` — added `getElectiveGroupsForStudent` and `getOnboardingData` scoped to the student's program and open semesters.
- `lib/db/queries/profile.ts` — loaded `notifyAnnouncement` and open-semester `electives` for Profile.
- `lib/db/queries/index.ts` — re-exported elective queries.
- `lib/actions/onboardingValidation.ts` — pure elective validation, missing-group check, and redirect resolver (`resolveOnboardingRedirect`).
- `lib/actions/onboarding.ts` — added `saveElectives` (30/min rate limit, server-side program/semester option checks, upsert on `(student_id, elective_group)`) and `finishOnboarding` (blocks while required electives are unpicked).
- `lib/actions/profile.ts` — added `announcement` preference and 30/min rate limit to `updateNotify`.
- `lib/actions/push.ts` — added 30/min rate limit to `savePushSubscription`, `removePushSubscription`, and `getVapidPublicKey`.
- `lib/actions/notesHelpers.ts` — added pure `hasNoteConflict` and `buildConflictCopyTitle` helpers.
- `lib/actions/notes.ts` — added 120/min rate limit to `save`, idempotent client-generated UUID support (`isNew`) scoped strictly to owner, and `baseUpdatedAt` conflict-copy creation.
- `lib/push/announcements.ts` — filtered announcement recipients by `students.status = "active"` and `students.notifyAnnouncement = true`.
- `lib/offline/idb.ts` — zero-dependency IndexedDB queue (`weave-offline` / `noteQueue`) keyed by `${studentId}:${noteId}`.
- `lib/offline/sync.ts` — pure sequential offline sync engine (`syncOfflineQueue`) and serialized browser runner (`runOfflineNoteSync`).
- `lib/offline/cache.ts` — clears student page caches (keeping `/offline` and static assets) and offline queue on sign-out or student switch.
- `app/onboarding/layout.tsx`, `app/onboarding/page.tsx`, `components/onboarding/types.ts`, `components/onboarding/OnboardingFlow.tsx` — 3-step onboarding flow (skips Electives when none exist).
- `app/(app)/layout.tsx` — redirects un-onboarded students to `/onboarding` and passes optional `studentId` on `ShellStudent`.
- `components/nav/types.ts`, `components/nav/AppShell.tsx`, `components/nav/MenuPanel.tsx`, `components/nav/NotificationsPanel.tsx` — added `OfflineBanner`, `OfflineNoteSync`, cross-student cache clearing, sign-out unsynced-notes confirm + cache clearing, and 44 px tap targets.
- `components/pwa/useInstall.ts`, `components/pwa/IosInstallSheet.tsx`, `components/pwa/InstallRow.tsx` — `beforeinstallprompt` install row and iOS 3-step instructions sheet, hidden in standalone.
- `components/pwa/ServiceWorkerRegister.tsx`, `public/sw.js` — `weave-v5` SW with wait-on-update toast (reloads only the tab where Refresh was tapped), network-only sensitive routes (clearing student page cache on normal `/login` response), 3 s timeout network-first student pages with background refresh, and 200-entry static cache limit.
- `components/pwa/useOnlineStatus.ts`, `components/pwa/OfflineBanner.tsx`, `components/pwa/OfflineNoteSync.tsx`, `components/pwa/useSignOutFlow.ts`, `components/pwa/PushToggle.tsx` — offline banner, background sync, sign-out protection, 44 px switch target.
- `components/profile/types.ts`, `components/profile/ElectiveChangeSheet.tsx`, `components/profile/ProfileScreen.tsx`, `app/(app)/profile/page.tsx` — added Electives section with change sheet/confirmation, Announcements switch, `InstallRow`, sign-out flow, and 44 px tap targets.
- `components/notes/types.ts`, `components/notes/NotesScreen.tsx`, `components/notes/NoteEditorScreen.tsx`, `components/notes/LinkChip.tsx`, `components/notes/LinkPicker.tsx`, `components/notes/styles.ts`, `app/(app)/notes/page.tsx`, `app/(app)/notes/[noteId]/page.tsx`, `app/(app)/notes/new/page.tsx` — offline note editing/creation, honest save states, conflict copy banner, rate-limit auto-retry, online-only disables, and 44 px tap targets.
- `components/home/HomeScreen.tsx`, `components/subjects/SubjectsScreen.tsx`, `components/subjects/SubjectDetailScreen.tsx`, `components/assignments/AssignmentsScreen.tsx`, `components/assignments/AssignmentCard.tsx`, `components/assignments/AssignmentSheet.tsx`, `components/assignments/CalendarView.tsx` — Part 7 tap-target, overflow, reduced-motion, and focus-return fixes.
- `components/ui/RouteError.tsx` and route `loading.tsx` / `error.tsx` files across `home`, `subjects`, `subjects/[subjectId]`, `assignments`, `notes`, `notes/[noteId]`, `notes/new`, `profile` — loading skeletons and error boundaries.
- `next.config.ts` — added security headers on `/:path*` and `Cache-Control: no-cache` on `/sw.js`.
- `lib/rateLimit.test.ts`, `lib/actions/onboarding.test.ts`, `lib/actions/notes.test.ts`, `lib/offline/sync.test.ts`, `lib/push/announcements.test.ts` — Vitest unit test coverage.
- `playwright.config.ts`, `e2e/helpers.ts`, `e2e/smoke.spec.ts`, `e2e/student.spec.ts` — Playwright config (`E2E_BASE_URL`, forbidden Vercel host guard), updated smoke test, and student E2E test.
- `tests/load/makeSessions.ts`, `tests/load/student-flow.js` — k6 load test (`SMOKE=1` + 200 VU target) and student session generator refusing `*.vercel.app`.
- `docs/pwa.md`, `docs/database_schema.md`, `docs/testing.md` — updated documentation.

## Design decisions
- Used `app/globals.css` existing app-surface tokens (`bg-app`, `text-ink`, `border-line`, `max-w-sheet`, `bottom-savebar`) for `/onboarding`, `OfflineBanner`, `OfflineNoteSync`, update toast, and `ElectiveChangeSheet` without adding custom colors or arbitrary values.
- Wrapped `h-8 w-13` switch tracks inside `min-h-11 min-w-13` buttons so Profile and Push switches satisfy the 44 px touch target requirement without altering visual track dimensions.

## Assumptions
- `OnboardingFlow` places `<PushToggle />` and `<InstallRow />` in Step 3 using app-surface tokens rather than login's forced-dark `bg-night` surface because `PushToggle` uses light/dark surface tokens.
- `<InstallRow />` sits inside the Notifications hairline list in Profile (matching Onboarding Step 3) so no empty heading appears when running in standalone mode.
- Background sync uses `CustomEvent` (`weave:note-synced`, `weave:note-conflict`) so open `NoteEditorScreen` and `NotesScreen` instances react immediately when connectivity returns.
- For offline-created new notes opened from `/notes`, `NotesScreen` passes the draft ID via `sessionStorage` to `/notes/new` so navigation hits the service worker's cached `/notes/new` shell cleanly.
- `tests/load/sessions.json` is git-ignored via a pending `.gitignore` update (requested in `REPORT.md`, since `.gitignore` is outside `files_allowed`).

## Not done / follow-ups
- Typecheck, ESLint, Vitest, Playwright, and k6 were not executed (`shell: no`).
- `.gitignore` should exclude `tests/load/sessions.json` before running `tests/load/makeSessions.ts`.
