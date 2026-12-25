"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/assignments/classes";
import { CloseIcon } from "@/components/assignments/icons";
import { useFocusTrap } from "@/components/nav/useFocusTrap";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";

export type ConfirmTone = "danger" | "ink" | "lime";

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const DANGER_BUTTON =
  "inline-flex h-button items-center justify-center gap-2 rounded-pill stroke-field border-transparent bg-missing px-5.5 text-button font-bold text-on-status transition duration-fast ease-out select-none active:scale-95 disabled:pointer-events-none disabled:opacity-50";

/**
 * Confirmation dialog (centred modal on desktop, bottom sheet on phones) with scrim,
 * focus trap, Escape dismissal and inline error display. Use for deletes and irreversible actions.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setClosing(false);
  }

  const requestCancel = useCallback(() => {
    if (busy || closing) return;
    if (prefersReducedMotion()) onCancel();
    else setClosing(true);
  }, [busy, closing, onCancel]);

  useFocusTrap(rootRef, open && !closing, requestCancel);

  useEffect(() => {
    if (!open) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
      returnFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <div ref={rootRef}>
      <div
        aria-hidden="true"
        onClick={requestCancel}
        className={cx("fixed inset-0 z-60 bg-scrim", closing ? "animate-scrim-out" : "animate-scrim-in")}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) {
            setClosing(false);
            onCancel();
          }
        }}
        className={cx(
          "fixed z-60 flex sheet-frame flex-col gap-4 overflow-y-auto overscroll-contain rounded-sheet bg-surface px-5 pt-3 pb-5 text-ink shadow-sheet-up lg:dialog-frame lg:p-6",
          closing ? "animate-sheet-down lg:animate-dialog-out" : "animate-sheet-up lg:animate-dialog-in",
        )}
      >
        <div aria-hidden="true" className="flex justify-center lg:hidden">
          <span className="h-1.25 w-10 rounded-pill bg-line" />
        </div>

        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="pt-1 text-sheet-title font-bold text-ink">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={requestCancel}
            className="grid size-11 flex-none place-items-center rounded-full border border-line bg-app text-ink transition-transform duration-fast ease-out active:scale-90 disabled:pointer-events-none disabled:opacity-50 lg:size-10"
          >
            <CloseIcon className="size-4.5" />
          </button>
        </div>

        <div id={bodyId} className="text-small text-muted">
          {body}
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-center gap-2 text-fine font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button ref={cancelRef} variant="ghost" disabled={busy} onClick={requestCancel}>
            {cancelLabel}
          </Button>
          {tone === "danger" ? (
            <button type="button" disabled={busy} aria-busy={busy} onClick={onConfirm} className={DANGER_BUTTON}>
              {busy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
              <span>{confirmLabel}</span>
            </button>
          ) : (
            <Button variant={tone} disabled={busy} aria-busy={busy} onClick={onConfirm}>
              {busy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
              <span>{confirmLabel}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
