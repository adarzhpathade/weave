"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type JSX } from "react";
import { CloseIcon } from "@/components/notes/icons";
import { save } from "@/lib/actions/notes";
import { NOTE_CONFLICT_EVENT, runOfflineNoteSync } from "@/lib/offline/sync";

type ConflictNotice = {
  originalNoteId: string;
  copyId: string;
  copyTitle: string;
};

/**
 * Replays queued offline notes on app start, when regaining connection, and
 * when the tab becomes visible. Also surfaces a dismissible banner if a
 * background replay created a conflict copy.
 */
export function OfflineNoteSync({ studentId }: { studentId?: string }): JSX.Element | null {
  const router = useRouter();
  const [conflict, setConflict] = useState<ConflictNotice | null>(null);

  useEffect(() => {
    if (!studentId) return;

    const triggerSync = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      void runOfflineNoteSync(studentId, save).then((summary) => {
        // The editor updates itself; every other page needs the new data from the server.
        if (summary.synced > 0 && !window.location.pathname.startsWith("/notes/")) router.refresh();
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        triggerSync();
      }
    };

    const onConflict = (event: Event) => {
      const detail = (event as CustomEvent<ConflictNotice>).detail;
      if (!detail) return;
      // If the user is actively viewing that exact note in NoteEditorScreen, let the editor banner show it.
      // The editor may already have moved on to the copy.
      const path = window.location.pathname;
      if (path === `/notes/${detail.originalNoteId}` || path === `/notes/${detail.copyId}`) return;
      setConflict(detail);
    };

    triggerSync();
    // Navigation inside the app never loads full pages, so ask for the offline copies here.
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.ready.then((registration) => {
        registration.active?.postMessage({ type: "SAVE_CORE_PAGES" });
      });
    }
    window.addEventListener("online", triggerSync);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(NOTE_CONFLICT_EVENT, onConflict);

    return () => {
      window.removeEventListener("online", triggerSync);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(NOTE_CONFLICT_EVENT, onConflict);
    };
  }, [router, studentId]);

  if (!conflict) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-savebar z-30 mx-auto flex max-w-pill items-center justify-between gap-2.5 rounded-md border border-line bg-surface px-4 py-2.5 text-hint text-ink shadow-float"
    >
      <span className="min-w-0 flex-1">
        Saved offline edit as{" "}
        <Link
          href={`/notes/${conflict.copyId}`}
          onClick={() => setConflict(null)}
          className="font-bold underline underline-offset-2"
        >
          {conflict.copyTitle}
        </Link>
      </span>
      <button
        type="button"
        aria-label="Dismiss notice"
        onClick={() => setConflict(null)}
        className="grid size-11 flex-none place-items-center rounded-full text-muted hover:text-ink"
      >
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
