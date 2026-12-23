import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type FacultyPageProps = {
  children: ReactNode;
  /** Adds extra bottom clearance when the screen can show `SaveBar` above the nav pill. */
  saveBar?: boolean;
  /** Marks the page as loading (used by route skeletons). */
  busy?: boolean;
  /** Accessible label for `<main>` (useful on skeletons). */
  label?: string;
  className?: string;
};

/**
 * Wide desktop-first `<main>` frame for every `/faculty` screen (48px desktop gutters,
 * 1344px max width, safe-area top/bottom padding that clears the floating nav pill).
 */
export function FacultyPage({ children, saveBar = false, busy, label, className }: FacultyPageProps) {
  return (
    <main
      aria-busy={busy || undefined}
      aria-label={label}
      className={cx(
        "flex w-full flex-1 flex-col px-4.5 pt-screen md:px-8 xl:px-12",
        saveBar ? "pb-savebar" : "pb-screen",
      )}
    >
      <div className={cx("@container mx-auto flex w-full max-w-faculty flex-1 flex-col gap-6", className)}>
        {children}
      </div>
    </main>
  );
}
