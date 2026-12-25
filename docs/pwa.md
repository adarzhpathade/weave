# PWA plan

## Goals
Installs like an app on Android and iOS, opens instantly, stays readable offline, and reminds students about deadlines and announcements with push notifications.

## 1. Manifest (`app/manifest.ts`)
- `name: "Weave"`, `short_name: "Weave"`, `start_url: "/"`, `scope: "/"`
- `display: "standalone"`, `orientation: "portrait"`, `theme_color` / `background_color` from `components/pwa/brand.ts`
- Icons: 192, 512, 512 maskable (`/icon/192`, `/icon/512`, `/icon/maskable`); `appleWebApp` metadata in `app/layout.tsx`
- Install UI: `useInstall` captures `beforeinstallprompt` (never shown as a popup on load) and renders an `Install Weave` hairline row in Profile and Onboarding Step 3; hidden when `display-mode: standalone`. On iOS Safari, opens `IosInstallSheet` with the 3 Share → Add to Home Screen → Add steps and explains that iPhone reminders require installing first.

## 2. Service worker (`public/sw.js`, version `weave-v5`)
- Hand-written service worker registered in production by `components/pwa/ServiceWorkerRegister.tsx`. Served with `Cache-Control: no-cache`.
- Strategies:
  | Request | Strategy |
  |---|---|
  | `/offline` | Precached in `weave-v5-shell` |
  | `/_next/static/*`, fonts, images | Cache-first in `weave-v5-assets` (capped at 200 entries) |
  | Student page navigations | Network-first with a 3 s timeout → cached page → `/offline`; the in-flight network response refreshes the cache in the background via `event.waitUntil` |
  | `/admin`, `/faculty`, `/onboarding`, `/login`, `/tutor` | Network-only → `/offline` (never cached); a non-redirected `response.ok` on `/login` also clears cached student pages |
  | `/api/*`, mutations | Network-only |
- Update flow: `sw.js` waits on install (no automatic `skipWaiting()`). `ServiceWorkerRegister` shows `"New version ready — Refresh"` only when an update installs over an active controller (never on first install), posts `{ type: "SKIP_WAITING" }`, and reloads only the tab where the student tapped Refresh.
- Sign-out & shared-device privacy (`lib/offline/cache.ts`): before sign-out ends the session, the app clears cached student pages in `weave-*-shell` (keeping `/offline` and `weave-*-assets`), clears `sessionStorage["weave-offline-draft"]`, and clears the offline note queue; if unsynced notes exist, it asks for confirmation first. Signing in as a different student on the same browser also clears cached student pages.

## 3. Offline & notes queue
- `/offline` page in `app/offline/page.tsx`.
- `components/pwa/OfflineBanner.tsx` shows a `role="status"` bar above the floating `NavPill` while `navigator.onLine` is `false` (`"Offline. You see the last saved version."`).
- `lib/offline/idb.ts` + `lib/offline/sync.ts`: zero-dependency IndexedDB (`weave-offline` / `noteQueue`) keyed by `${studentId}:${noteId}` holding latest `title`, `contentMd`, `baseUpdatedAt`, `pendingLinks`, and per-put `revision`, plus `withNoteLock` (Web Locks API + in-process promise chain fallback) to serialize editor saves and background sync per note.
- `NoteEditorScreen` creates new notes with a client UUID (accepted idempotently for the owner in `lib/actions/notes.ts`), saves locally when offline (`"Saved on this device"`), replays sequentially on app start / `online` / `visibilitychange`, preserves newer edits typed mid-sync via single-transaction revision checks, and preserves both copies (`<title> (copy from this device)`) if the server copy is newer than `baseUpdatedAt` (or if the note was deleted on another device). Links, delete, and note search remain online-only with disabled reasons when offline.

## 4. Push notifications
- VAPID keys in env (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
- Permission asked from a tap (`PushToggle` in Profile / Onboarding / `AssignmentSheet`), never on load.
- Subscription saved in `push_subscriptions`; removed when the push service returns 404/410.
- Triggers: deadline in 2 days, deadline today (cron), new assignment, status marked, and announcements (filtered by `students.notify_announcement = true`).
- iOS: push only works for the **installed** app (iOS 16.4+) — explained in `usePush`, `PushToggle`, and `IosInstallSheet`.

## 5. App feel
- `viewport-fit=cover`, safe-area padding (`pt-safe`, `pb-safe`, `bottom-dock`), `overscroll-behavior: none`
- `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation`, 44 px minimum touch targets across student screens
- Reduced-motion support in `app/globals.css`, `useTheme.ts`, and sheet transitions
