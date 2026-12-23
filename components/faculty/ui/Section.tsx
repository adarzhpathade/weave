import Link from "next/link";
import { useId, type ReactNode } from "react";
import { cx } from "@/components/assignments/classes";
import { ArrowIcon } from "@/components/ui/icons";

export type SectionActionLink = {
  href: string;
  label: string;
};

export type SectionProps = {
  title: string;
  /** Optional mono count displayed next to the heading. */
  count?: number | string;
  /** Either `{ href, label }` rendered as a small "See all →" link, or a custom node. */
  action?: SectionActionLink | ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
};

function isActionLink(action: SectionActionLink | ReactNode): action is SectionActionLink {
  return (
    typeof action === "object" &&
    action !== null &&
    "href" in action &&
    "label" in action &&
    typeof action.href === "string" &&
    typeof action.label === "string"
  );
}

/**
 * Hairline-separated page section with a bold heading row, optional mono count and
 * right-aligned "See all →" link or action slot.
 */
export function Section({ title, count, action, id, className, children }: SectionProps) {
  const autoId = useId();
  const headingId = id ?? autoId;

  return (
    <section aria-labelledby={headingId} className={cx("grid gap-3 border-t border-line pt-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h2 id={headingId} className="truncate text-row font-bold text-ink">
            {title}
          </h2>
          {count !== undefined ? (
            <span className="font-mono text-label tracking-label text-muted tabular-nums uppercase">{count}</span>
          ) : null}
        </div>
        {action !== undefined && action !== null ? (
          isActionLink(action) ? (
            <Link
              href={action.href}
              className="group inline-flex flex-none items-center gap-1 text-hint font-bold text-ink transition-opacity duration-fast hover:opacity-75"
            >
              <span>{action.label}</span>
              <ArrowIcon className="size-3.5 transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <div className="flex flex-none items-center gap-2">{action}</div>
          )
        ) : null}
      </div>
      {children}
    </section>
  );
}
