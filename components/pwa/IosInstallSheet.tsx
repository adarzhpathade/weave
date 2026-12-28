"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CloseIcon } from "@/components/assignments/icons";
import { useFocusTrap } from "@/components/nav/useFocusTrap";
import { Button } from "@/components/ui/button";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const IOS_STEPS = [
  "Tap Share in Safari's toolbar.",
  "Scroll down and tap Add to Home Screen.",
  "Tap Add in the top-right corner.",
] as const;

export function IosInstallSheet({
  returnFocus,
  onClosed,
}: {
  returnFocus: HTMLElement | null;
  onClosed: () => void;
}) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);

  const requestClose = useCallback(() => {
    if (prefersReducedMotion()) onClosed();
    else setClosing(true);
  }, [onClosed]);

  useFocusTrap(rootRef, !closing, requestClose);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
      returnFocus?.focus({ preventScroll: true });
    };
  }, [returnFocus]);

  return (
    <div ref={rootRef}>
      <div
        aria-hidden="true"
        onClick={requestClose}
        className={`fixed inset-0 z-60 bg-scrim ${closing ? "animate-scrim-out" : "animate-scrim-in"}`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) onClosed();
        }}
        className={`fixed z-60 flex sheet-frame flex-col gap-4 overflow-y-auto overscroll-contain rounded-sheet bg-surface px-5 pt-4 pb-5 text-ink shadow-sheet-up lg:dialog-frame lg:pt-5 ${
          closing ? "animate-sheet-down lg:animate-dialog-out" : "animate-sheet-up lg:animate-dialog-in"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              iPhone &amp; iPad
            </span>
            <h2 id={titleId} className="text-sheet-title font-bold">
              Install Weave
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            onClick={requestClose}
            className="grid size-11 flex-none place-items-center rounded-full border border-line bg-app text-ink transition-transform duration-fast ease-out active:scale-90"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>

        <ol className="grid border-t border-line">
          {IOS_STEPS.map((stepText, index) => (
            <li
              key={stepText}
              className="flex items-baseline gap-3 border-b border-line py-3 text-small"
            >
              <span className="font-mono text-label font-medium text-muted">{`0${index + 1}`}</span>
              <span className="font-semibold text-ink">{stepText}</span>
            </li>
          ))}
        </ol>

        <p className="text-fine text-muted">
          Reminders on iPhone work only after installing Weave to your Home Screen.
        </p>

        <Button variant="ink" size="wide" onClick={requestClose}>
          Got it
        </Button>
      </div>
    </div>
  );
}
