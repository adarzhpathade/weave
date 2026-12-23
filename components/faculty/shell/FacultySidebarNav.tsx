"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/assignments/classes";
import { ThemeToggle } from "@/components/nav/ThemeToggle";
import { FACULTY_PROFILE_HREF, FACULTY_SIDEBAR_NAV, facultySectionFromPath } from "./sections";

export type FacultySidebarNavProps = {
  facultyName: string;
  classCount: number;
};

/**
 * Fixed top-right navigation block for desktop (`xl` >= 1280px).
 * Mounted once by `FacultyShell` so the active dark pill slides smoothly across route changes.
 */
export function FacultySidebarNav({ facultyName, classCount }: FacultySidebarNavProps) {
  const pathname = usePathname();
  const here = facultySectionFromPath(pathname);
  const activeIndex = FACULTY_SIDEBAR_NAV.findIndex((item) => item.id === here);
  const onProfile = here === "profile";

  return (
    <nav
      aria-label="Faculty"
      className="hidden xl:fixed xl:top-0 xl:right-0 xl:z-20 xl:flex xl:h-sidebar-nav xl:w-sidebar xl:flex-col xl:border-b xl:border-l xl:border-line xl:bg-app xl:px-7 xl:pt-4 xl:pb-3"
    >
      <div className="flex h-11 items-center justify-between gap-2">
        <Link
          href={FACULTY_PROFILE_HREF}
          aria-current={onProfile ? "page" : undefined}
          className={cx(
            "inline-flex h-9 min-w-0 items-center rounded-pill px-3.5 text-small font-bold transition-colors duration-fast ease-out",
            onProfile ? "bg-ink text-app" : "text-ink hover:bg-surface",
          )}
        >
          <span className="truncate">{facultyName}</span>
        </Link>

        <div className="flex-none rounded-pill ring-1 ring-line">
          <ThemeToggle />
        </div>
      </div>

      <ul className="relative mt-2 flex flex-col gap-1">
        {activeIndex >= 0 ? (
          <li
            aria-hidden="true"
            style={{
              transform: `translateY(calc(${activeIndex} * (2.25rem + 0.25rem)))`,
            }}
            className="pointer-events-none absolute inset-x-0 top-0 z-0 h-9 rounded-pill bg-ink transition-transform duration-base ease-spring motion-reduce:transition-none"
          />
        ) : null}

        {FACULTY_SIDEBAR_NAV.map((item) => {
          const active = here === item.id;
          return (
            <li key={item.id} className="relative z-10">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-9 items-center justify-between gap-2 rounded-pill px-3.5 text-small font-bold transition-colors duration-fast ease-out",
                  active ? "text-app" : "text-muted hover:bg-surface hover:text-ink",
                )}
              >
                <span className="truncate">{item.label}</span>
                {item.id === "classes" ? (
                  <span
                    className={cx(
                      "font-mono text-mono tabular-nums",
                      active ? "opacity-75" : "text-muted",
                    )}
                  >
                    {classCount}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
