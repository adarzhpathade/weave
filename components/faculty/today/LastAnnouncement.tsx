import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { AnnouncementKind, FacultyAnnouncement } from "@/components/faculty/types";
import { Section } from "@/components/faculty/ui/Section";
import { formatRelativeShort, toDate } from "@/components/nav/time";
import { PlusIcon } from "@/components/ui/icons";

export type LastAnnouncementProps = {
  announcement: FacultyAnnouncement | null;
  now: string;
  panelId: string;
  open: boolean;
  onSelect: (announcement: FacultyAnnouncement) => void;
};

export function lastAnnouncementButtonId(announcementId: string): string {
  return `today-last-announcement-${announcementId}`;
}

const KIND_LABEL: Record<AnnouncementKind, string> = {
  exam: "Exam",
  material: "Material",
  class: "Class",
  assignment: "Assignment",
};

function audienceLabel(announcement: FacultyAnnouncement): string {
  const parts = [announcement.subjectShort, announcement.divisionName].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Department";
}

function nonNeg(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

/**
 * "Last announcement" preview on `/faculty`: mono metadata, bold title,
 * two-line excerpt and read count, opening `AnnouncementPanel` from the right.
 */
export function LastAnnouncement({
  announcement,
  now,
  panelId,
  open,
  onSelect,
}: LastAnnouncementProps) {
  const newAction = (
    <Link
      href="/faculty/announcements?new=1"
      className="inline-flex min-h-11 items-center gap-1 rounded-pill border border-line bg-surface px-2.5 text-hint font-bold text-ink transition duration-fast ease-out hover:border-ink active:scale-95 lg:h-7.5 lg:min-h-0"
    >
      <PlusIcon className="size-3.5" />
      <span>New</span>
    </Link>
  );

  return (
    <div style={step(4)} className="stagger animate-fade-up">
      <Section title="Last announcement" action={newAction}>
        {announcement ? (
          <div className="-mx-2.5">
            <button
              type="button"
              id={lastAnnouncementButtonId(announcement.id)}
              data-panel-trigger
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => onSelect(announcement)}
              className={cx(
                "group grid w-full min-w-0 grid-cols-1 gap-1.5 rounded-sm px-2.5 py-2 text-left transition-colors duration-fast hover:bg-surface focus-visible:bg-surface",
                open && "bg-surface",
              )}
            >
              <span className="max-w-full truncate font-mono text-mono tracking-status text-muted uppercase">
                {[
                  KIND_LABEL[announcement.kind],
                  audienceLabel(announcement),
                  formatRelativeShort(toDate(announcement.createdAt), toDate(now)),
                ].join(" · ")}
              </span>

              <span className="line-clamp-2 text-row font-bold break-words text-ink">
                {announcement.title}
              </span>

              {announcement.body ? (
                <span className="line-clamp-2 text-small leading-snug break-words text-muted">
                  {announcement.body}
                </span>
              ) : null}

              <span className="pt-0.5 font-mono text-mono text-muted tabular-nums">
                {`${nonNeg(announcement.readCount)} of ${nonNeg(announcement.audienceCount)} read`}
              </span>
            </button>
          </div>
        ) : (
          <p className="text-small text-muted">You haven&apos;t posted anything yet.</p>
        )}
      </Section>
    </div>
  );
}
