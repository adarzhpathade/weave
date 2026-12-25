"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { cx } from "@/components/assignments/classes";
import { CloseIcon } from "@/components/assignments/icons";
import { useFocusTrap } from "@/components/nav/useFocusTrap";

export type SidePanelProps = {
  /** Target of the triggers' `aria-controls`. */
  id: string;
  open: boolean;
  onClose: () => void;
  /** Accessible name of the dialog. */
  label: string;
  title: ReactNode;
  eyebrow?: ReactNode;
  /** Pinned main actions. */
  footer?: ReactNode;
  /** Identity of what is shown: when it changes while open, the content fades and the panel stays put. */
  contentKey: string;
  /** Element that gets focus back on close (the row that is currently shown). */
  returnFocusId?: string;
  /** Moves focus into the panel on open from `md` up (default true). Below `md` focus always moves in. */
  takeFocus?: boolean;
  children: ReactNode;
};

function hasOtherOpenModal(panel: HTMLElement | null): boolean {
  const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]:not([inert])');
  for (const dialog of dialogs) {
    if (dialog === panel) continue;
    if (!dialog.closest("[inert]")) return true;
  }
  return false;
}

const WIDE_QUERY = "(min-width: 768px)";

function subscribeWide(onChange: () => void): () => void {
  const media = window.matchMedia(WIDE_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * Floating right-hand panel, the sibling of the nav card. Non-modal from `md` up so the list behind it
 * stays usable; modal (scrim, focus trap, scroll lock) below `md`. Elements marked `data-panel-trigger`
 * do not count as outside clicks. Stays mounted so it can slide both ways.
 */
export function SidePanel({
  id,
  open,
  onClose,
  label,
  title,
  eyebrow,
  footer,
  contentKey,
  returnFocusId,
  takeFocus = true,
  children,
}: SidePanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
  const modal = open && !wide;

  const requestClose = useCallback(() => {
    // Return focus only if it would otherwise be lost, never stealing it from a field or the menu.
    const active = document.activeElement;
    if (returnFocusId && (active === document.body || panelRef.current?.contains(active))) {
      document.getElementById(returnFocusId)?.focus({ preventScroll: true });
    }
    onClose();
  }, [onClose, returnFocusId]);

  const handleTrapEscape = useCallback(() => {
    if (hasOtherOpenModal(panelRef.current)) return;
    requestClose();
  }, [requestClose]);

  useFocusTrap(panelRef, modal, handleTrapEscape);

  // The scroller outlives the content, so new content has to start at the top again.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [contentKey]);

  useEffect(() => {
    if (!open) return;
    const isWide = window.matchMedia(WIDE_QUERY).matches;
    if (isWide && !takeFocus) return;
    // Below `md` focus starts on a control inside the trap; above it, on the panel itself.
    const target = isWide ? panelRef.current : closeRef.current;
    target?.focus({ preventScroll: true });
  }, [open, takeFocus]);

  useEffect(() => {
    if (!modal) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [modal]);

  useEffect(() => {
    if (!open) return;
    // A text selection that starts inside the panel and ends outside is not an outside click.
    let startedInside = false;

    function onPointerDown(event: PointerEvent) {
      startedInside = event.target instanceof Node && Boolean(panelRef.current?.contains(event.target));
    }
    function onClick(event: MouseEvent) {
      const target = event.target;
      const fromInside = startedInside;
      startedInside = false;
      if (fromInside || !(target instanceof Element)) return;
      if (hasOtherOpenModal(panelRef.current)) return;
      if (panelRef.current?.contains(target) || target.closest("[data-panel-trigger]")) return;
      requestClose();
    }
    function onKeyDown(event: KeyboardEvent) {
      // While modal the focus trap owns Escape; an inert panel means the nav menu is open above it.
      if (modal || event.key !== "Escape" || event.defaultPrevented) return;
      if (panelRef.current?.closest("[inert]") || hasOtherOpenModal(panelRef.current)) return;
      event.preventDefault();
      requestClose();
    }

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, modal, requestClose]);

  return (
    <>
      <div
        aria-hidden="true"
        // The handler also makes iOS dispatch the click that the outside-click listener needs.
        onClick={() => undefined}
        className={cx(
          "fixed inset-0 z-60 bg-scrim transition-opacity duration-base ease-out md:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />
      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal={modal}
        aria-label={label}
        inert={!open}
        tabIndex={-1}
        className={cx(
          "fixed top-dock right-3 bottom-dock left-3 z-60 flex flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-float outline-none transition duration-base ease-out md:bottom-savebar md:left-auto md:z-35 md:w-side-panel xl:bottom-dock",
          open ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-full opacity-0",
        )}
      >
        <div className="flex flex-none items-start justify-between gap-3 border-b border-line px-4.5 pt-4 pb-3">
          <div key={contentKey} className="grid min-w-0 animate-scrim-in justify-items-start gap-2 pt-1">
            {eyebrow}
            <h2 className="text-section font-bold break-words text-ink">{title}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            data-panel-nav
            onClick={requestClose}
            className="grid size-11 flex-none place-items-center rounded-full border border-line bg-app text-ink transition-transform duration-fast ease-out active:scale-90 lg:size-10"
          >
            <CloseIcon className="size-4.5" />
          </button>
        </div>

        <div ref={bodyRef} data-panel-nav className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4.5 py-4">
          <div key={contentKey} className="animate-scrim-in">
            {children}
          </div>
        </div>

        {footer ? (
          <div className="flex-none border-t border-line px-4.5 py-3">
            <div key={contentKey} className="flex animate-scrim-in items-center gap-2">
              {footer}
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
