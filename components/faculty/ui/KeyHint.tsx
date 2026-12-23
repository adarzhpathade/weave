import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type KeyHintProps = {
  children: ReactNode;
  className?: string;
};

/** Small monospace key cap ("S", "L", "Enter") used to surface desktop keyboard shortcuts. */
export function KeyHint({ children, className }: KeyHintProps) {
  return (
    <kbd
      className={cx(
        "inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-xs border border-line bg-surface px-1.5 font-mono text-mono-2xs font-medium text-muted uppercase select-none",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
