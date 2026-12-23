import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type FacultyPageProps = {
  children: ReactNode;
  /** Adds extra bottom clearance when the screen can show `SaveBar`. */
  saveBar?: boolean;
  /** Marks the page as loading (used by route skeletons). */
  busy?: boolean;
  /** Accessible label for `<main>` (useful on skeletons). */
  label?: string;
  className?: string;
};

/**
 * Full-width frame for `/faculty` screens, always clearing the floating nav pill
 * (18px gutters on phones, 32px gutters from `md`).
 */
export function FacultyPage({
  children,
  saveBar = false,
  busy,
  label,
  className,
}: FacultyPageProps) {
  return (
    <main
      aria-busy={busy || undefined}
      aria-label={label}
      className={cx(
        "flex w-full min-w-0 flex-1 flex-col px-4.5 pt-screen md:px-8",
        saveBar ? "pb-savebar" : "pb-screen",
      )}
    >
      <div className={cx("@container flex w-full flex-1 flex-col gap-6", className)}>
        {children}
      </div>
    </main>
  );
}
