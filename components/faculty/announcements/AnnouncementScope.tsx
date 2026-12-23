import type { FacultyAnnouncement } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { KIND_LABEL } from "./helpers";

export type AnnouncementScopeProps = {
  announcement: FacultyAnnouncement;
};

/**
 * Kind label and pastel subject/division pill (or department fallback) shared by
 * announcement rows and `AnnouncementPanel`.
 */
export function AnnouncementScope({ announcement }: AnnouncementScopeProps) {
  const fallbackScope =
    [announcement.subjectShort, announcement.divisionName].filter(Boolean).join(" · ") || "Department";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-mono font-medium tracking-status text-muted uppercase">
        {KIND_LABEL[announcement.kind]}
      </span>
      {announcement.subjectShort && announcement.colorIndex !== null ? (
        <ClassTag
          colorIndex={announcement.colorIndex}
          short={announcement.subjectShort}
          division={announcement.divisionName ?? undefined}
        />
      ) : (
        <span className="inline-flex h-6.5 max-w-full flex-none items-center rounded-pill border border-line px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap text-muted uppercase">
          <span className="truncate">{fallbackScope}</span>
        </span>
      )}
    </div>
  );
}
