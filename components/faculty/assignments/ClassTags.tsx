import { cx } from "@/components/assignments/classes";
import { ClassTag } from "@/components/faculty/ui/ClassTag";

export type ClassTagsProps = {
  colorIndex: number;
  subjectShort: string;
  divisions: readonly { id: string; name: string }[];
  className?: string;
};

/**
 * Renders an assignment's subject and divisions as compact pastel/mono tags:
 * - Single division: one pastel `ClassTag` ("CN · CSIT-1")
 * - Multiple divisions: pastel subject `ClassTag` ("CN") + bordered division pills ("CSIT-1", "CSIT-2")
 */
export function ClassTags({ colorIndex, subjectShort, divisions, className }: ClassTagsProps) {
  if (divisions.length === 1 && divisions[0]) {
    return (
      <div className={cx("flex flex-wrap items-center gap-1.5", className)}>
        <ClassTag colorIndex={colorIndex} short={subjectShort} division={divisions[0].name} />
      </div>
    );
  }

  return (
    <div className={cx("flex flex-wrap items-center gap-1.5", className)}>
      <ClassTag colorIndex={colorIndex} short={subjectShort} />
      {divisions.map((division) => (
        <span
          key={division.id}
          className="inline-flex h-6.5 max-w-full flex-none items-center rounded-pill border border-line bg-surface px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap text-ink uppercase"
        >
          <span className="truncate">{division.name}</span>
        </span>
      ))}
    </div>
  );
}
