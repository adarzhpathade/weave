"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyAnnouncement } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { formatRelativeShort, toDate } from "@/components/nav/time";
import { ArrowIcon } from "@/components/ui/icons";
import { KIND_LABEL, readPercent } from "./helpers";
import { PaperclipIcon } from "./icons";

export type AnnouncementRowProps = {
  item: FacultyAnnouncement;
  now: Date;
  index: number;
  isFresh: boolean;
  onDeleteRequest: (item: FacultyAnnouncement) => void;
};

/**
 * Single posted announcement row: mono time column (matching the student bell panel),
 * kind + pastel ClassTag, bold lead title, clamped body with "Show more", optional
 * attached filename, right-aligned tabular read count with thin bar and hover/focus delete.
 */
export function AnnouncementRow({ item, now, index, isFresh, onDeleteRequest }: AnnouncementRowProps) {
  const bodyRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  const trimmedBody = item.body.trim();
  const percent = readPercent(item.readCount, item.audienceCount);
  const allRead = item.audienceCount > 0 && item.readCount >= item.audienceCount;
  const timeLabel = formatRelativeShort(toDate(item.createdAt), now);
  const fallbackScope = [item.subjectShort, item.divisionName].filter(Boolean).join(" · ") || "Department";

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || expanded || !trimmedBody) return;

    const measure = () => {
      setCanExpand(el.scrollHeight > el.clientHeight + 1);
    };

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, trimmedBody]);

  return (
    <li
      style={isFresh ? step(0) : step(Math.min(index, 8))}
      className={cx("border-b border-line", isFresh ? "animate-lift" : "animate-lift delay-list")}
    >
      <article className="group flex flex-col gap-3 rounded-sm px-2 py-4 transition-colors duration-fast hover:bg-surface sm:flex-row sm:items-start sm:gap-4 sm:px-3">
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
          <time
            dateTime={item.createdAt}
            className="w-12 flex-none pt-1 font-mono text-mono whitespace-nowrap text-muted tabular-nums"
          >
            {timeLabel}
          </time>

          <div className="grid min-w-0 flex-1 gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-mono font-medium tracking-status text-muted uppercase">
                {KIND_LABEL[item.kind]}
              </span>
              {item.subjectShort && item.colorIndex !== null ? (
                <ClassTag
                  colorIndex={item.colorIndex}
                  short={item.subjectShort}
                  division={item.divisionName ?? undefined}
                />
              ) : (
                <span className="inline-flex h-6.5 max-w-full flex-none items-center rounded-pill border border-line px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap text-muted uppercase">
                  <span className="truncate">{fallbackScope}</span>
                </span>
              )}
            </div>

            <h3 className="max-w-prose text-lead font-extrabold tracking-row break-words text-ink">
              {item.title}
            </h3>

            {trimmedBody ? (
              <div className="grid gap-1">
                <p
                  ref={bodyRef}
                  className={cx(
                    "max-w-prose text-small break-words whitespace-pre-line text-muted",
                    !expanded && "line-clamp-3",
                  )}
                >
                  {trimmedBody}
                </p>
                {canExpand || expanded ? (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((prev) => !prev)}
                    className="justify-self-start rounded-xs text-hint font-bold text-ink underline decoration-line underline-offset-4 transition-colors duration-fast hover:decoration-ink"
                  >
                    {expanded ? "Show less" : "Show more"}
                  </button>
                ) : null}
              </div>
            ) : null}

            {item.fileName ? (
              <a
                href={`/api/files/${item.id}`}
                target="_blank"
                rel="noopener"
                className="mt-0.5 inline-flex max-w-full items-center gap-1.5 justify-self-start rounded-pill border border-line bg-app px-2.5 py-1 font-mono text-mono text-ink transition-colors duration-fast hover:border-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <PaperclipIcon className="size-3.5 flex-none text-muted" />
                <span className="truncate">{item.fileName}</span>
                <ArrowIcon className="size-3 flex-none -rotate-45 text-muted" />
              </a>
            ) : null}
          </div>
        </div>

        <div className="flex flex-none items-center justify-between gap-3 pl-15 sm:w-32 sm:flex-col sm:items-end sm:justify-start sm:gap-1.5 sm:pl-0">
          <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
            <div className="sm:text-right">
              <p className="font-display text-title leading-none font-extrabold tracking-snug text-ink tabular-nums">
                {item.readCount}
                <span className="font-semibold text-muted">{` / ${item.audienceCount}`}</span>
              </p>
              <span className="mt-1 block font-mono text-mono-xs tracking-label text-muted uppercase">
                read
              </span>
              <span className="sr-only">
                {`${item.readCount} of ${item.audienceCount} students read (${percent}%)`}
              </span>
            </div>

            <div aria-hidden="true" className="h-1.5 w-20 overflow-hidden rounded-pill bg-line sm:w-24">
              <div
                style={{ width: `${percent}%` }}
                className={cx(
                  "h-full origin-left animate-grow rounded-pill",
                  allRead ? "bg-lime" : "bg-ink",
                )}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onDeleteRequest(item)}
            aria-label={`Delete announcement: ${item.title}`}
            className="rounded-xs px-1.5 py-0.5 text-hint font-bold text-muted transition duration-fast hover:text-missing focus-visible:text-missing focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
          >
            Delete
          </button>
        </div>
      </article>
    </li>
  );
}
