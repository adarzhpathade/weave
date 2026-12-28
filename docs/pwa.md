# PWA plan

## Goals
Installs like an app on Android and iOS, opens instantly, stays readable offline, and reminds students about deadlines and announcements with push notifications.

## 1. Manifest (`app/manifest.ts`)
- `name: "Weave"`, `short_name: "Weave"`, `start_url: "/"`, `scope: "/"`
- `display: "standalone"`, `orientation: "portrait"`, `theme_color` / `background_color` from `components/pwa/brand.ts` (`BRAND.night`; `app/layout.tsx` sets light/dark `themeColor` from `BRAND.app` and `BRAND.appDark`)
- Icons: 192, 512, 512 maskable (`/icon/192`, `/icon/512`, `/icon/maskable`); `appleWebApp` metadata in `app/layout.tsx`
- Install UI: `useInstall` (`components/pwa/useInstall.ts`) captures `beforeinstallprompt` (never shown as a popup on load) and `InstallRow` (`components/pwa/InstallRow.tsx`) renders an `Install Weave` hairline row in Profile and Onboarding Step 3; hidden when `display-mode: standalone`. On iOS Safari, opens `IosInstallSheet` (`components/pwa/IosInstallSheet.tsx`) with the 3 Share → Add to Home Screen → Add steps and explains that iPhone reminders require installing first.

## 2. Service worker (`public/sw.js`, version `weave-v5`)
- Hand-written service worker registered in production by `components/pwa/ServiceWorkerRegister.tsx`. Served with `Cache-Control: no-cache` (set in `next.config.ts`).
- Strategies:
  | Request | Strategy |
  |---|---|
  | `/offline` | Precached in `weave-v5-shell` |
  | `/home`, `/notes`, `/assignments` | Saved in the background in `weave-v5-shell` after sign-in (`SAVE_CORE_PAGES`), refreshed when missing or older than 12 hours; skipped if cache is cleared mid-fetch |
  | `/_next/static/*`, fonts, images | Cache-first in `weave-v5-assets` (capped at 200 entries) |
  | Student page navigations | Network-first with a 3 s timeout → cached page → `/offline`; the in-flight network response refreshes the cache in the background via `event.waitUntil` (unless cache was cleared) |
  | `/admin`, `/faculty`, `/onboarding`, `/login`, `/tutor` | Network-only → `/offline` (never cached); a non-redirected `response.ok` on `/login` also clears cached student pages |
  | `/api/*`, mutations | Network-only |
- Update flow: `sw.js` waits on install (no automatic `skipWaiting()`). `ServiceWorkerRegister` shows `"New version ready — Refresh"` only when an update installs over an active controller (never on first install), posts `{ type: "SKIP_WAITING" }`, and reloads only the tab where the student tapped Refresh.
- Sign-out & shared-device privacy (`lib/offline/cache.ts`, `components/pwa/useSignOutFlow.ts`): before sign-out ends the session, `useSignOutFlow` checks screen leave guards (`weave:before-sign-out`) and `countUnsyncedNotes`; if unsynced notes exist, it asks for confirmation first. Then `clearStudentOfflineStateBeforeSignOut` clears cached student pages in `weave-*-shell` (keeping `/offline` and `weave-*-assets`), clears `sessionStorage["weave-offline-draft"]`, and clears the student's offline note queue. Signing in as a different student on the same browser also clears `weave-offline-draft` and cached student pages (`syncActiveStudentBrowserSession`).

## 3. Offline & notes queue
- `/offline` page in `app/offline/page.tsx`.
- `components/pwa/OfflineBanner.tsx` shows a `role="status"` bar above the floating `NavPill` (`bottom-savebar`) while `navigator.onLine` is `false` (`"Offline. You see the last saved version."`).
- `components/pwa/OfflineNoteSync.tsx` posts `{ type: "SAVE_CORE_PAGES" }` to the active service worker on mount in production so Home, Notes, and Assignments work offline even if not opened first, and triggers background queue replay on mount, `online`, and `visibilitychange`.
- `lib/offline/idb.ts` + `lib/offline/sync.ts`: zero-dependency IndexedDB (`weave-offline` / `noteQueue`) keyed by `${studentId}:${noteId}` holding latest `title`, `contentMd`, `baseUpdatedAt`, `pendingLinks`, and per-put `revision`, plus `withNoteLock` (Web Locks API + in-process promise chain fallback) to serialize editor saves and background sync per note.
- `components/notes/NoteEditorSlot.tsx` (`components/notes/editorAddress.ts`) wraps `NoteEditorScreen` so the editor on screen always matches the URL: under Next.js `cacheComponents`, reopening `/notes/new` resets to an empty editor instead of overwriting the previous note, and an address mismatch reloads the page.
- `NoteEditorScreen` (`components/notes/NoteEditorScreen.tsx`) creates new notes with a client UUID (accepted idempotently for the owner in `lib/actions/notes.ts`, without `revalidatePath` during auto-save so typing does not rebuild the page; lists refresh once on leave), saves locally when offline (`"Saved on this device"`), and replays sequentially via `syncOfflineQueue`.
- Conflict & concurrent-edit handling: single-transaction revision checks in `completeSyncedOfflineNote` preserve newer edits typed mid-sync, and `syncOfflineQueue` keeps the old `baseUpdatedAt` after a conflict copy so later edits never overwrite the newer server version. If the server copy is newer than `baseUpdatedAt` (or the note was deleted on another device), `<title> (copy from this device)` is saved. `NoteEditorScreen` switches to that copy (`history.replaceState` to `/notes/<copyId>`), clears its links, keeps editing on the copy so later keystrokes cannot overwrite the newer version, and shows a banner linking to the other version (unless it was deleted). When a background sync on another screen creates a conflict copy, `OfflineNoteSync` shows a dismissible banner linking to `/notes/<copyId>`.
- Links, delete, and note search remain online-only with disabled reasons when offline.

## 4. Push notifications
- VAPID keys in env (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- Permission asked from a tap (`PushToggle` in Profile / Onboarding / `AssignmentSheet`), never on load.
- Subscription saved in `push_subscriptions`; removed when the push service returns 404/410.
- Triggers: deadline in 2 days, deadline today (cron `/api/cron/push-reminders`, which also prunes expired `rate_limits` rows), new assignment, status marked, and announcements (`lib/push/announcements.ts`, filtered by `students.status = "active"` and `students.notify_announcement = true`).
- iOS: push only works for the **installed** app (iOS 16.4+) — explained in `usePush`, `PushToggle`, and `IosInstallSheet`.

## 5. App feel
- `viewport-fit=cover`, safe-area padding (`pt-safe`, `pb-safe`, `bottom-dock`, `bottom-savebar`), `overscroll-behavior: none`
- `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, 44 px minimum touch targets (`min-h-11` / `size-11` on touch/phone screens)
- Reduced-motion support in `app/globals.css`, `components/nav/useTheme.ts`, `components/pwa/IosInstallSheet.tsx`, and sheet/dialog transitions
