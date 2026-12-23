import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type FacultyPageProps = {
  children: ReactNode;
  /** Page info rendered in the right sidebar at `xl` (and stacked below `<main>` on smaller screens unless `sideBelow="hidden"`). */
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
 * Full-width frame for `/faculty` screens:
 * - Below `xl`: single column clearing the floating nav pill (with optional `side` stacked after `<main>`).
 * - At `xl` (>= 1280px): full-width `<main>` (32px left gutter, cleared of the 376px fixed right sidebar)
 *   plus a sibling fixed `<aside>` below `FacultySidebarNav` with its own scroll and optional pinned `sideFooter`.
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

  const mainBottomClass = showSideBelow
    ? saveBar
      ? "pb-8 xl:pb-savebar-desktop"
      : "pb-8 xl:pb-12"
    : saveBar
      ? "pb-savebar xl:pb-savebar-desktop"
      : "pb-screen xl:pb-12";

  const asideBottomClass = saveBar ? "pb-savebar xl:pb-0" : "pb-screen xl:pb-0";

  return (
    <>
      <main
        aria-busy={busy || undefined}
        aria-label={label}
        className={cx(
          "flex w-full min-w-0 flex-1 flex-col px-4.5 pt-screen md:px-8 xl:pr-sidebar xl:pl-8",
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
            "px-4.5 md:px-8 xl:fixed xl:top-sidebar-nav xl:right-0 xl:bottom-0 xl:z-20 xl:flex xl:w-sidebar xl:flex-col xl:border-l xl:border-line xl:bg-app xl:p-0",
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
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none hidden xl:fixed xl:top-sidebar-nav xl:right-0 xl:bottom-0 xl:z-10 xl:block xl:w-sidebar xl:border-l xl:border-line xl:bg-app"
        />
      )}
    </>
  );
}
