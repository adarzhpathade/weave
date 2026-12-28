"use client";

import Link from "next/link";
import type { JSX } from "react";
import type { GraphData } from "./types";
import { cx } from "./utils";

/** Subject chips for switching between visible subjects in the semester. */
export function SubjectChips({
  data,
  variant = "phone",
}: {
  data: GraphData;
  variant?: "phone" | "header";
}): JSX.Element | null {
  if (data.subjects.length < 2) return null;
  return (
    <nav
      aria-label="Subjects"
      className={cx(
        "no-scrollbar flex overflow-x-auto",
        variant === "header"
          ? "min-w-0 flex-1 items-center gap-1.5"
          : "-mx-4.5 gap-2 px-4.5",
      )}
    >
      {data.subjects.map((subject) => {
        const current = subject.id === data.subject.id;
        return (
          <Link
            key={subject.id}
            href={`/graph?subject=${encodeURIComponent(subject.id)}`}
            aria-current={current ? "page" : undefined}
            title={subject.name}
            scroll={false}
            className={cx(
              "inline-flex h-8.5 flex-none items-center gap-1.75 rounded-pill border px-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast",
              current
                ? "border-ink bg-surface text-ink before:size-1.5 before:rounded-full before:bg-ink"
                : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
            )}
          >
            {subject.shortName}
          </Link>
        );
      })}
    </nav>
  );
}
