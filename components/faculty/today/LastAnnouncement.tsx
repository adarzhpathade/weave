import Link from "next/link";
import { step } from "@/components/faculty/format";
import type { AnnouncementKind, FacultyAnnouncement } from "@/components/faculty/types";
import { Section } from "@/components/faculty/ui/Section";
import { formatRelativeShort, toDate } from "@/components/nav/time";
import { PlusIcon } from "@/components/ui/icons";

export type LastAnnouncementProps = {
  announcement: FacultyAnnouncement | null;
  now: string;
};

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
 * Right-rail "Last announcement" preview on `/faculty`: mono metadata, bold title,
 * two-line excerpt and read count, with a "New" composer shortcut.
 */
export function LastAnnouncement({ announcement, now }: LastAnnouncementProps) {
  const newAction = (
    <Link
      href="/faculty/announcements?new=1"
      className="inline-flex h-7.5 items-center gap-1 rounded-pill border border-line bg-surface px-2.5 text-hint font-bold text-ink transition duration-fast ease-out hover:border-ink active:scale-95"
    >
      <PlusIcon className="size-3.5" />
      <span>New</span>
    </Link>
  );

  return (
    <div style={step(3)} className="stagger animate-fade-up">
      <Section title="Last announcement" action={newAction} className="pt-6">
        {announcement ? (
          <Link
            href="/faculty/announcements"
            className="group -mx-2.5 grid gap-1.5 rounded-sm px-2.5 py-2 transition-colors duration-fast hover:bg-surface focus-visible:bg-surface"
          >
            <span className="truncate font-mono text-mono tracking-status text-muted uppercase">
              {[
                KIND_LABEL[announcement.kind],
                audienceLabel(announcement),
                formatRelativeShort(toDate(announcement.createdAt), toDate(now)),
              ].join(" · ")}
            </span>

            <p className="line-clamp-2 text-row font-bold break-words text-ink">
              {announcement.title}
            </p>

            {announcement.body ? (
              <p className="line-clamp-2 text-small leading-snug break-words text-muted">
                {announcement.body}
              </p>
            ) : null}

            <span className="pt-0.5 font-mono text-mono text-muted tabular-nums">
              {`${nonNeg(announcement.readCount)} of ${nonNeg(announcement.audienceCount)} read`}
            </span>
          </Link>
        ) : (
          <p className="text-small text-muted">You haven&apos;t posted anything yet.</p>
        )}
      </Section>
    </div>
  );
}
