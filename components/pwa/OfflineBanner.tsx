"use client";

import type { JSX } from "react";
import { useOnlineStatus } from "./useOnlineStatus";

/**
 * Calm status line above the floating NavPill when the device is offline.
 */
export function OfflineBanner(): JSX.Element | null {
  const online = useOnlineStatus();

  if (online) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-savebar z-30 mx-auto max-w-pill rounded-pill border border-line bg-surface px-4 py-2 text-center text-hint font-semibold text-muted shadow-float"
    >
      Offline. You see the last saved version.
    </div>
  );
}
