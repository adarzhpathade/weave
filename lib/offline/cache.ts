import { clearOfflineQueue } from "./idb";

const LAST_STUDENT_KEY = "weave-last-student";
export const OFFLINE_DRAFT_SESSION_KEY = "weave-offline-draft";
const SHELL_CACHE_PATTERN = /^weave-.*-shell$/;

function clearOfflineDraftSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(OFFLINE_DRAFT_SESSION_KEY);
  } catch {
    // sessionStorage may be unavailable in restricted contexts.
  }
}

/**
 * Removes all cached student pages from the SW shell cache while keeping `/offline`
 * and keeping fonts/static files (`*-assets` cache) intact.
 */
export async function clearStudentPageCache(): Promise<void> {
  if (typeof window === "undefined") return;

  if ("caches" in window) {
    try {
      const keys = await window.caches.keys();
      const shellKeys = keys.filter((key) => SHELL_CACHE_PATTERN.test(key));
      await Promise.all(
        shellKeys.map(async (cacheName) => {
          const cache = await window.caches.open(cacheName);
          const requests = await cache.keys();
          await Promise.all(
            requests.map((req) => {
              const pathname = new URL(req.url).pathname;
              if (pathname === "/offline") return Promise.resolve(false);
              return cache.delete(req);
            }),
          );
        }),
      );
    } catch (error) {
      console.error("clearStudentPageCache failed:", error);
    }
  }

  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: "CLEAR_PAGE_CACHE" });
  }
}

/**
 * Clears cached student pages whenever a different student signs in on the same browser.
 */
export async function syncActiveStudentBrowserSession(studentId: string): Promise<void> {
  if (typeof window === "undefined" || !studentId) return;
  try {
    const previous = window.localStorage.getItem(LAST_STUDENT_KEY);
    if (previous && previous !== studentId) {
      clearOfflineDraftSession();
      await clearStudentPageCache();
    }
    window.localStorage.setItem(LAST_STUDENT_KEY, studentId);
  } catch {
    // localStorage may be unavailable in restricted contexts.
  }
}

/**
 * Clears student page caches, offline draft state, and offline note queue
 * before ending the server session.
 */
export async function clearStudentOfflineStateBeforeSignOut(studentId?: string): Promise<void> {
  clearOfflineDraftSession();
  await Promise.all([clearStudentPageCache(), clearOfflineQueue(studentId)]);
}
