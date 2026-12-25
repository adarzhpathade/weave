"use client";

import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyAnnouncement } from "@/components/faculty/types";
import { formatRelativeShort, toDate } from "@/components/nav/time";
import { ArrowIcon } from "@/components/ui/icons";
import { AnnouncementScope } from "./AnnouncementScope";
import { readPercent, rowButtonId } from "./helpers";
import { PaperclipIcon } from "./icons";

export type AnnouncementRowProps = {
  item: FacultyAnnouncement;
  now: Date;
  index: number;
  isFresh: boolean;
  panelId: string;
  open: boolean;
  onToggle: () => void;
};

/**
 * Single posted announcement row: mono time column, kind + pastel ClassTag,
 * interactive title button whose `after:` layer opens `AnnouncementPanel`,
 * 2-line excerpt, optional attached PDF pill above the layer, and tabular read count.
 */
export function AnnouncementRow({
  item,
  now,
  index,
  isFresh,
  panelId,
  open,
  onToggle,
}: AnnouncementRowProps) {
  const trimmedBody = item.body.trim();
  const percent = readPercent(item.readCount, item.audienceCount);
  const allRead = item.audienceCount > 0 && item.readCount >= item.audienceCount;
  const timeLabel = formatRelativeShort(toDate(item.createdAt), now);

  return (
    <li
      style={isFresh ? step(0) : step(Math.min(index, 8))}
      className={cx("border-b border-line", isFresh ? "animate-lift" : "animate-lift delay-list")}
    >
      <article
        className={cx(
          "group relative flex flex-col gap-3 rounded-sm px-2 py-4 transition-colors duration-fast hover:bg-surface focus-within:bg-surface sm:flex-row sm:items-start sm:gap-4 sm:px-3",
          open && "bg-surface",
        )}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
          <time
            dateTime={item.createdAt}
            className="w-12 flex-none pt-1 font-mono text-mono whitespace-nowrap text-muted tabular-nums"
          >
            {timeLabel}
          </time>

          <div className="grid min-w-0 flex-1 gap-1.5">
            <AnnouncementScope announcement={item} />

            <h3 className="max-w-prose text-lead font-extrabold tracking-row break-words text-ink">
              <button
                type="button"
                id={rowButtonId(item.id)}
                data-panel-trigger
                data-announcement-row
                aria-expanded={open}
                aria-controls={panelId}
                onClick={onToggle}
                className="scroll-my-28 rounded-xs text-left after:absolute after:inset-0 after:z-1 after:rounded-sm"
              >
                {item.title}
              </button>
            </h3>

            {trimmedBody ? (
              <p className="line-clamp-2 max-w-prose text-small break-words text-muted">
                {trimmedBody}
              </p>
            ) : null}

            {item.fileName ? (
              <a
                href={`/api/files/${item.id}`}
                target="_blank"
                rel="noopener"
                data-panel-trigger
                className="relative z-10 mt-0.5 inline-flex min-h-11 max-w-full items-center gap-1.5 justify-self-start rounded-pill border border-line bg-app px-2.5 py-1 font-mono text-mono text-ink transition-colors duration-fast hover:border-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:min-h-0"
              >
                <PaperclipIcon className="size-3.5 flex-none text-muted" />
                <span className="truncate">{item.fileName}</span>
                <ArrowIcon className="size-3 flex-none -rotate-45 text-muted" />
              </a>
            ) : null}
          </div>
        </div>

        <div className="flex flex-none items-center gap-3 pl-15 sm:w-32 sm:flex-col sm:items-end sm:gap-1 sm:pl-0">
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
      </article>
    </li>
  );
}
