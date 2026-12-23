import { cx } from "@/components/assignments/classes";
import { subjectBg } from "@/components/subjects/format";

export type SubjectDotProps = {
  /** 1-based subject color index from the semester plan. */
  colorIndex: number;
  className?: string;
};

/** Small pastel subject colour dot used next to subject labels or inline chips. */
export function SubjectDot({ colorIndex, className }: SubjectDotProps) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-block size-2.5 flex-none rounded-full", subjectBg(colorIndex), className)}
    />
  );
}

export type ClassTagProps = {
  /** 1-based subject color index from the semester plan. */
  colorIndex: number;
  /** Short subject code such as "CN" or "OS". */
  short: string;
  /** Optional division name ("CSIT-2"); rendered as "CN · CSIT-2". */
  division?: string;
  className?: string;
};

/** Compact pastel pill identifying a subject or class ("CN" or "CN · CSIT-2"). */
export function ClassTag({ colorIndex, short, division, className }: ClassTagProps) {
  const text = division ? `${short} · ${division}` : short;

  return (
    <span
      className={cx(
        "inline-flex h-6.5 max-w-full flex-none items-center rounded-pill px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap text-on-sub uppercase",
        subjectBg(colorIndex),
        className,
      )}
    >
      <span className="truncate">{text}</span>
    </span>
  );
}
