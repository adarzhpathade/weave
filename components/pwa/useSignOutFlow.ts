"use client";

import { useCallback, useState, useTransition } from "react";
import { clearStudentOfflineStateBeforeSignOut } from "@/lib/offline/cache";
import { countUnsyncedNotes } from "@/lib/offline/idb";

/** Fired on `window` before signing out. A screen with unsaved work cancels it and asks first. */
export const BEFORE_SIGN_OUT_EVENT = "weave:before-sign-out";

export function useSignOutFlow(
  signOutAction: () => Promise<void>,
  studentId?: string,
) {
  const [unsyncedCount, setUnsyncedCount] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  const finishSignOut = useCallback(() => {
    startTransition(async () => {
      await clearStudentOfflineStateBeforeSignOut(studentId);
      setUnsyncedCount(null);
      await signOutAction();
    });
  }, [signOutAction, studentId]);

  const requestSignOut = useCallback(async () => {
    if (pending) return;
    const allowed = window.dispatchEvent(new CustomEvent(BEFORE_SIGN_OUT_EVENT, { cancelable: true }));
    if (!allowed) return;
    const count = await countUnsyncedNotes(studentId);
    if (count > 0) {
      setUnsyncedCount(count);
      return;
    }
    finishSignOut();
  }, [finishSignOut, pending, studentId]);

  const cancelSignOut = useCallback(() => {
    setUnsyncedCount(null);
  }, []);

  return {
    unsyncedCount,
    pending,
    requestSignOut,
    confirmSignOut: finishSignOut,
    cancelSignOut,
  };
}
