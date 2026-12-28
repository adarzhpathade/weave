"use client";

import { cx } from "@/components/assignments/classes";
import type { FacultyAnnouncement } from "@/components/faculty/types";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { ArrowIcon } from "@/components/ui/icons";
import { AnnouncementScope } from "./AnnouncementScope";
import { formatPostedTime, readPercent } from "./helpers";
import { PaperclipIcon } from "./icons";

export type AnnouncementPanelProps = {
  id: string;
  open: boolean;
  /** Announcement to show; the last one stays here while the panel slides out. */
  announcement: FacultyAnnouncement | null;
  now: string;
  returnFocusId?: string;
  onClose: () => void;
  onDelete?: (announcement: FacultyAnnouncement) => void;
};

/** Right-hand details and actions for one faculty announcement. */
export function AnnouncementPanel({
  id,
  open,
  announcement,
  now,
  returnFocusId,
  onClose,
  onDelete,
}: AnnouncementPanelProps) {
  return (
    <SidePanel
      id={id}
      open={open}
      onClose={onClose}
      label="Announcement details"
      contentKey={announcement?.id ?? ""}
      returnFocusId={returnFocusId}
      title={announcement?.title ?? ""}
      eyebrow={announcement ? <AnnouncementScope announcement={announcement} /> : undefined}
      footer={
        announcement && onDelete ? (
          <PanelActions announcement={announcement} onDelete={onDelete} />
        ) : undefined
      }
    >
      {announcement ? <PanelBody announcement={announcement} now={now} /> : null}
    </SidePanel>
  );
}

function PanelBody({ announcement, now }: { announcement: FacultyAnnouncement; now: string }) {
  const posted = formatPostedTime(announcement.createdAt, now);
  const trimmedBody = announcement.body.trim();
  const readCount = Number.isFinite(announcement.readCount)
    ? Math.max(0, Math.round(announcement.readCount))
    : 0;
  const audienceCount = Number.isFinite(announcement.audienceCount)
    ? Math.max(0, Math.round(announcement.audienceCount))
    : 0;
  const percent = readPercent(readCount, audienceCount);
  const allRead = audienceCount > 0 && readCount >= audienceCount;

  return (
    <div className="grid gap-5">
      <div className="grid gap-0.5">
        <p className="text-small font-bold text-ink tabular-nums">{posted.relative}</p>
        <p className="font-mono text-mono text-muted">{posted.full}</p>
      </div>

      <div className="grid gap-3 border-t border-line pt-4">
        <h3 className="text-row font-bold text-ink">Message</h3>
        <p
          className={cx(
            "text-small break-words whitespace-pre-line",
            trimmedBody ? "text-ink" : "text-muted",
          )}
        >
          {trimmedBody || "No message"}
        </p>

        {announcement.fileName ? (
          <a
            href={`/api/files/${announcement.id}`}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 max-w-full items-center gap-2 justify-self-start rounded-pill border border-line bg-app px-3.5 py-1.5 text-small font-bold text-ink transition-colors duration-fast hover:border-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:min-h-9"
          >
            <PaperclipIcon className="size-3.5 flex-none text-muted" />
            <span className="flex-none">Open PDF</span>
            <span aria-hidden="true" className="flex-none text-muted">
              ·
            </span>
            <span className="min-w-0 truncate font-mono text-mono font-normal text-muted">
              {announcement.fileName}
            </span>
            <ArrowIcon className="size-3.5 flex-none -rotate-45 text-muted" />
          </a>
        ) : null}
      </div>

      <div className="grid gap-3 border-t border-line pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-display text-greet font-extrabold tracking-display text-ink tabular-nums">
              {readCount}
            </span>
            <span className="text-small font-semibold text-muted tabular-nums">
              {`of ${audienceCount} read`}
            </span>
          </p>
          <span className="font-mono text-mono font-bold text-ink tabular-nums">{`${percent}%`}</span>
        </div>

        <div
          role="img"
          aria-label={`${readCount} of ${audienceCount} students read (${percent}%)`}
          className="h-2 w-full overflow-hidden rounded-pill bg-line"
        >
          <div
            style={{ width: `${percent}%` }}
            className={cx(
              "h-full origin-left animate-grow rounded-pill",
              allRead ? "bg-lime" : "bg-ink",
            )}
          />
        </div>

        <p className="text-hint text-muted">Counted when a student marks notifications as read</p>
      </div>
    </div>
  );
}

function PanelActions({
  announcement,
  onDelete,
}: {
  announcement: FacultyAnnouncement;
  onDelete: (announcement: FacultyAnnouncement) => void;
}) {
  return (
    <button
      type="button"
      data-panel-trigger
      onClick={() => onDelete(announcement)}
      className="inline-flex h-button flex-none items-center justify-center rounded-pill px-4 text-small font-bold text-missing transition-colors duration-fast hover:bg-app active:scale-95"
    >
      Delete
    </button>
  );
}
