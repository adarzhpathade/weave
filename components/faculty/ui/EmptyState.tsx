import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type EmptyStateProps = {
  title: string;
  body?: string;
  /** Optional primary link or button shown under the explanation. */
  action?: ReactNode;
  className?: string;
};

/**
 * Plain-English empty state separated by a hairline. No icon-in-a-circle chrome;
 * use whenever a faculty list, filter result or section has zero items.
 */
export function EmptyState({ title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cx("grid justify-items-start gap-2 border-t border-line py-8", className)}>
      <p className="text-section font-extrabold text-ink">{title}</p>
      {body ? <p className="max-w-lg text-small text-muted">{body}</p> : null}
      {action ? <div className="mt-2 flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}
