import { cx } from "@/components/assignments/classes";
import { SpinnerIcon } from "@/components/ui/icons";
import { statusLabel } from "./helpers";
import type { ResourceStatus } from "./types";

export type MaterialStatusMarkProps = {
  status: ResourceStatus;
  className?: string;
};

/**
 * Accessible status indicator combining a distinct mark (spinner / lime dot / red dot)
 * with plain-English text ("Reading…" / "Ready" / "Can't read").
 */
export function MaterialStatusMark({ status, className }: MaterialStatusMarkProps) {
  const label = statusLabel(status);

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 text-hint font-bold whitespace-nowrap",
        status === "processing" ? "text-muted" : "text-ink",
        className,
      )}
    >
      {status === "processing" ? (
        <SpinnerIcon className="size-3.5 flex-none text-muted motion-safe:animate-spin" />
      ) : (
        <span
          aria-hidden="true"
          className={cx(
            "size-2 flex-none rounded-full",
            status === "ready" ? "bg-lime" : "bg-missing",
          )}
        />
      )}
      <span>{label}</span>
    </span>
  );
}
