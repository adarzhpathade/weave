"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { CloseIcon } from "@/components/assignments/icons";
import { useFocusTrap } from "@/components/nav/useFocusTrap";
import { AnnouncementComposer, type AnnouncementComposerProps } from "./AnnouncementComposer";

export type AnnouncementComposerSheetProps = Omit<AnnouncementComposerProps, "embedded"> & {
  open: boolean;
  onClose: () => void;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Mobile-only bottom sheet hosting `AnnouncementComposer` when the teacher taps "New"
 * or lands on `/faculty/announcements?new=1` on a phone.
 */
export function AnnouncementComposerSheet({
  open,
  onClose,
  pending,
  titleInputRef,
  ...composerProps
}: AnnouncementComposerSheetProps) {
  const headingId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setClosing(false);
  }

  const requestClose = useCallback(() => {
    if (pending || closing) return;
    if (prefersReducedMotion()) onClose();
    else setClosing(true);
  }, [pending, closing, onClose]);

  useFocusTrap(rootRef, open && !closing, requestClose);

  useEffect(() => {
    if (!open) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    titleInputRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
      returnFocus?.focus({ preventScroll: true });
    };
  }, [open, titleInputRef]);

  if (!open) return null;

  return (
    <div ref={rootRef} className="lg:hidden">
      <div
        aria-hidden="true"
        onClick={requestClose}
        className={cx("fixed inset-0 z-60 bg-scrim", closing ? "animate-scrim-out" : "animate-scrim-in")}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) {
            setClosing(false);
            onClose();
          }
        }}
        className={cx(
          "fixed z-60 flex sheet-frame flex-col gap-4 overflow-y-auto overscroll-contain rounded-sheet bg-surface px-5 pt-3 pb-6 text-ink shadow-sheet-up",
          closing ? "animate-sheet-down" : "animate-sheet-up",
        )}
      >
        <div aria-hidden="true" className="flex justify-center">
          <span className="h-1.25 w-10 rounded-pill bg-line" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <h2 id={headingId} className="text-sheet-title font-bold text-ink">
            New announcement
          </h2>
          <button
            type="button"
            aria-label="Close"
            disabled={pending}
            onClick={requestClose}
            className="grid size-10 flex-none place-items-center rounded-full border border-line bg-app text-ink transition-transform duration-fast ease-out active:scale-90 disabled:pointer-events-none disabled:opacity-50"
          >
            <CloseIcon className="size-4.5" />
          </button>
        </div>

        <AnnouncementComposer
          {...composerProps}
          pending={pending}
          titleInputRef={titleInputRef}
          embedded
        />
      </div>
    </div>
  );
}
