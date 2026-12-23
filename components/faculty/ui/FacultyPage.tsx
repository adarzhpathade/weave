import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type FacultyPageProps = {
  children: ReactNode;
  /** Page info rendered in the right column at `xl` (and stacked below `<main>` on smaller screens unless `sideBelow="hidden"`). */
  side?: ReactNode;
  /** Accessible label for the `<aside>` landmark. */
  sideLabel?: string;
  /** Optional footer (e.g. primary action button) pinned at the bottom of the sidebar. Only shown at `xl`; hidden below `xl`. */
  sideFooter?: ReactNode;
  /** How `side` behaves below `xl`: `"stack"` (default, after `<main>`) or `"hidden"`. Without `side`, the aside is hidden below `xl`. */
  sideBelow?: "stack" | "hidden";
  /** Adds extra bottom clearance when the screen can show `SaveBar`. */
  saveBar?: boolean;
  /** Marks the page as loading (used by route skeletons). */
  busy?: boolean;
  /** Accessible label for `<main>` (useful on skeletons). */
  label?: string;
  className?: string;
};

/**
 * Full-width frame for `/faculty` screens, always clearing the floating nav pill:
 * - Without `side`: `<main>` uses the full width (32px gutters from `md`).
 * - With `side`: stacked after `<main>` below `xl`; at `xl` (>= 1280px) a full-height fixed right
 *   `<aside>` with its own scroll and optional pinned `sideFooter`. `<main>` carries `data-side`
 *   so `SaveBar` can centre itself on the remaining content area.
 */
export function FacultyPage({
  children,
  side,
  sideLabel,
  sideFooter,
  sideBelow = "stack",
  saveBar = false,
  busy,
  label,
  className,
}: FacultyPageProps) {
  const hasSide = Boolean(side) || Boolean(sideFooter);
  // Only `side` content is stacked below `<main>`; a footer-only aside never shows below `xl`.
  const showSideBelow = Boolean(side) && sideBelow === "stack";

  // With a stacked `side`, `<main>` only needs pill clearance at `xl`, where the aside leaves the flow.
  const mainBottomClass = showSideBelow
    ? saveBar
      ? "pb-8 xl:pb-savebar"
      : "pb-8 xl:pb-screen"
    : saveBar
      ? "pb-savebar"
      : "pb-screen";

  const asideBottomClass = saveBar ? "pb-savebar xl:pb-0" : "pb-screen xl:pb-0";

  return (
    <>
      <main
        aria-busy={busy || undefined}
        aria-label={label}
        data-side={hasSide ? "" : undefined}
        className={cx(
          "group/page flex w-full min-w-0 flex-1 flex-col px-4.5 pt-screen md:px-8",
          hasSide && "xl:pr-sidebar",
          mainBottomClass,
        )}
      >
        <div className={cx("@container flex w-full flex-1 flex-col gap-6", className)}>
          {children}
        </div>
      </main>

      {hasSide ? (
        <aside
          aria-label={sideLabel}
          className={cx(
            "px-4.5 md:px-8 xl:fixed xl:top-0 xl:right-0 xl:bottom-0 xl:z-20 xl:flex xl:w-sidebar xl:flex-col xl:border-l xl:border-line xl:bg-app xl:p-0",
            showSideBelow ? "block" : "hidden",
            asideBottomClass,
          )}
        >
          {side ? (
            <div className="no-scrollbar flex flex-col gap-6 border-t border-line pt-6 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:overscroll-contain xl:border-t-0 xl:p-7">
              {side}
            </div>
          ) : (
            <div className="hidden xl:block xl:flex-1" />
          )}

          {sideFooter ? (
            <div className="hidden border-t border-line pt-6 xl:block xl:flex-none xl:bg-app xl:px-7 xl:py-5">
              {sideFooter}
            </div>
          ) : null}
        </aside>
      ) : null}
    </>
  );
}
