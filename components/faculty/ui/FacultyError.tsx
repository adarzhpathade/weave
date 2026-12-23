"use client";

import { cx } from "@/components/assignments/classes";
import { Button } from "@/components/ui/button";

export type FacultyErrorProps = {
  title?: string;
  body?: string;
  retry: () => void;
  className?: string;
};

/**
 * Standard error state for faculty routes (`error.tsx`) and recoverable client fetches.
 * Tells the teacher what happened and offers a single "Try again" action.
 */
export function FacultyError({
  title = "Couldn't load this view",
  body = "Check your connection and try again.",
  retry,
  className,
}: FacultyErrorProps) {
  return (
    <div role="alert" className={cx("grid justify-items-start gap-3 border-t border-line py-8", className)}>
      <span className="flex items-center gap-2 font-mono text-label tracking-label text-muted uppercase before:size-2 before:flex-none before:rounded-full before:bg-missing">
        Error
      </span>
      <h2 className="font-display text-h2 font-black tracking-display text-ink">{title}</h2>
      <p className="max-w-lg text-small text-muted">{body}</p>
      <Button variant="ink" onClick={retry} className="mt-1">
        Try again
      </Button>
    </div>
  );
}
