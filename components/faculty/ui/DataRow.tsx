import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/components/assignments/classes";
import { ArrowIcon } from "@/components/ui/icons";

export type DataHeadProps = {
  /** Responsive grid column class (e.g. `lg:grid-cols-marking`) matching the `DataRow`s below it. */
  columns: string;
  /** Reserves space for the trailing arrow when the rows below are clickable links/buttons. */
  hasArrow?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * Monospace column header row for hairline tables; aligns column boundaries with `DataRow`.
 */
export function DataHead({ columns, hasArrow = false, className, children }: DataHeadProps) {
  return (
    <div
      className={cx(
        "flex items-center gap-3 border-b border-line px-3 pb-2 font-mono text-label tracking-label text-muted uppercase",
        className,
      )}
    >
      <div className={cx("grid min-w-0 flex-1 items-center gap-x-4", columns)}>{children}</div>
      {hasArrow ? <span aria-hidden="true" className="w-4 flex-none" /> : null}
    </div>
  );
}

export type DataRowProps = {
  /** Responsive grid column class matching `DataHead`. */
  columns: string;
  /** Makes the entire row a Next.js link with hover surface and a sliding arrow. */
  href?: string;
  /** Makes the entire row an interactive button with hover surface and a sliding arrow. */
  onClick?: () => void;
  /** Optional id applied to the interactive button element (for focus restoration). */
  buttonId?: string;
  /** Marks the row button as a `SidePanel` trigger (`data-panel-trigger`). */
  panelTrigger?: boolean;
  ariaExpanded?: boolean;
  ariaControls?: string;
  /** Optional inline style (e.g. `step(i)` stagger index). */
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
};

const ROW_INNER =
  "group flex min-h-15 w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left text-ink transition-colors duration-fast hover:bg-surface focus-visible:bg-surface";

const ARROW_CLASS =
  "size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:text-ink group-focus-visible:opacity-100";

/**
 * 60px hairline table row used across faculty lists. Pass `href` or `onClick` to make the
 * whole row clickable with a sliding arrow; omit both for rows with inline controls (e.g. marking).
 */
export function DataRow({
  columns,
  href,
  onClick,
  buttonId,
  panelTrigger,
  ariaExpanded,
  ariaControls,
  style,
  className,
  children,
}: DataRowProps) {
  const grid = <div className={cx("grid min-w-0 flex-1 items-center gap-x-4 gap-y-1.5", columns)}>{children}</div>;

  if (href) {
    return (
      <div style={style} className={cx("border-b border-line", className)}>
        <Link href={href} className={ROW_INNER}>
          {grid}
          <ArrowIcon className={ARROW_CLASS} />
        </Link>
      </div>
    );
  }

  if (onClick) {
    return (
      <div style={style} className={cx("border-b border-line", className)}>
        <button
          type="button"
          id={buttonId}
          data-panel-trigger={panelTrigger ? "" : undefined}
          aria-expanded={ariaExpanded}
          aria-controls={ariaControls}
          onClick={onClick}
          className={ROW_INNER}
        >
          {grid}
          <ArrowIcon className={ARROW_CLASS} />
        </button>
      </div>
    );
  }

  return (
    <div style={style} className={cx("border-b border-line", className)}>
      <div className="flex min-h-15 w-full items-center gap-3 rounded-sm px-3 py-2.5 text-ink transition-colors duration-fast hover:bg-surface">
        {grid}
      </div>
    </div>
  );
}
