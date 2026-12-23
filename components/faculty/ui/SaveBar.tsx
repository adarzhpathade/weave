"use client";

import { cx } from "@/components/assignments/classes";
import { SpinnerIcon } from "@/components/ui/icons";

export type SaveBarProps = {
  /** Shows and slides up the bar when there are unsaved changes (or an active save error). */
  visible: boolean;
  /** Short status copy on the left, e.g. "4 unsaved marks". */
  message: string;
  busy?: boolean;
  error?: string | null;
  /** Label on the lime primary button, e.g. "Save marks". */
  primaryLabel?: string;
  discardLabel?: string;
  /** Centers the bar in the space left of an open `SidePanel` from `xl` up so they never overlap. */
  besidePanel?: boolean;
  onSave: () => void;
  onDiscard: () => void;
};

/**
 * Floating dark action bar docked above the navigation pill for batch edits (such as marking).
 * Pair with `<FacultyPage saveBar>` so page content never ends underneath it.
 */
export function SaveBar({
  visible,
  message,
  busy = false,
  error = null,
  primaryLabel = "Save",
  discardLabel = "Discard",
  besidePanel = false,
  onSave,
  onDiscard,
}: SaveBarProps) {
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {visible ? (error ?? message) : ""}
      </div>

      <div
        inert={!visible}
        aria-hidden={!visible}
        className={cx(
          "fixed right-3 bottom-savebar left-3 z-30 mx-auto max-w-savebar transition duration-base ease-spring",
          besidePanel
            ? "xl:right-sidebar xl:left-3"
            : "xl:group-data-side/page:right-sidebar xl:group-data-side/page:left-0",
          visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
        )}
      >
        <div
          data-panel-trigger={besidePanel ? "" : undefined}
          className="flex min-h-savebar flex-wrap items-center justify-between gap-3 rounded-lg border border-night-line bg-night px-4 py-2.5 text-on-night shadow-float"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-small font-bold text-on-night">{message}</p>
            {error ? (
              <p role="alert" className="mt-0.5 text-hint font-semibold text-missing">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex flex-none items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onDiscard}
              className="inline-flex h-10 items-center justify-center rounded-pill border border-night-line bg-transparent px-4 text-small font-bold text-on-night transition duration-fast ease-out hover:bg-night-line active:scale-95 disabled:pointer-events-none disabled:opacity-50"
            >
              {discardLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              aria-busy={busy}
              onClick={onSave}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-pill bg-lime px-4.5 text-small font-extrabold text-on-lime transition-transform duration-fast ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-50"
            >
              {busy ? <SpinnerIcon className="size-4 animate-spin" /> : null}
              <span>{primaryLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
