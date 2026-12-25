"use client";

import { useState, type JSX } from "react";
import { ArrowIcon } from "@/components/ui/icons";
import { IosInstallSheet } from "./IosInstallSheet";
import { useInstall } from "./useInstall";

/**
 * Hairline "Install Weave" row used in Profile and Onboarding Step 3.
 * Hidden when already running standalone or when neither install prompt nor iOS Safari applies.
 */
export function InstallRow(): JSX.Element | null {
  const { isStandalone, canPrompt, isIos, promptInstall } = useInstall();
  const [iosSheetOpen, setIosSheetOpen] = useState(false);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);

  if (isStandalone || (!canPrompt && !isIos)) {
    return null;
  }

  async function handleClick(trigger: HTMLButtonElement) {
    if (canPrompt) {
      if (busy) return;
      setBusy(true);
      try {
        await promptInstall();
      } finally {
        setBusy(false);
      }
      return;
    }
    setReturnFocus(trigger);
    setIosSheetOpen(true);
  }

  return (
    <>
      <div className="grid gap-1 border-b border-line py-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={(event) => void handleClick(event.currentTarget)}
          className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-small font-semibold text-ink transition-opacity duration-fast disabled:opacity-50 lg:min-h-0"
        >
          <span>Install Weave</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-label tracking-label text-muted uppercase">
            {canPrompt ? "Install" : "How to"}
            <ArrowIcon className="size-3.5" />
          </span>
        </button>
        <p className="text-fine text-muted">
          {isIos
            ? "Add to your Home Screen — reminders on iPhone work only after installing"
            : "Add to your home screen for quick offline access"}
        </p>
      </div>

      {iosSheetOpen ? (
        <IosInstallSheet
          returnFocus={returnFocus}
          onClosed={() => setIosSheetOpen(false)}
        />
      ) : null}
    </>
  );
}
