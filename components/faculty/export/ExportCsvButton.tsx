"use client";

import { useState } from "react";
import { cx } from "@/components/assignments/classes";
import { SpinnerIcon } from "@/components/ui/icons";
import {
  exportAssignmentMarksCsv,
  exportClassMarksCsv,
} from "@/lib/actions/facultyExport";

export type ExportCsvTarget =
  | { kind: "assignment"; assignmentId: string }
  | { kind: "class"; subjectId: string; divisionId: string };

export type ExportCsvButtonProps = {
  target: ExportCsvTarget;
  label?: string;
  className?: string;
  /** Optional hook so tightly packed horizontal rows can render errors outside the button row. */
  onError?: (message: string | null) => void;
};

function targetIdentity(target: ExportCsvTarget): string {
  return target.kind === "assignment"
    ? `assignment:${target.assignmentId}`
    : `class:${target.subjectId}:${target.divisionId}`;
}

function triggerCsvDownload(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Secondary pill button that exports assignment or class marks as an Excel-safe CSV.
 * Handles pending and error states cleanly without changing surrounding layouts.
 */
export function ExportCsvButton({
  target,
  label = "Download CSV",
  className,
  onError,
}: ExportCsvButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const identity = targetIdentity(target);
  const [prevIdentity, setPrevIdentity] = useState(identity);
  if (identity !== prevIdentity) {
    setPrevIdentity(identity);
    setError(null);
  }

  function reportError(message: string | null) {
    setError(message);
    onError?.(message);
  }

  async function handleDownload() {
    if (pending) return;
    reportError(null);
    setPending(true);

    try {
      const result =
        target.kind === "assignment"
          ? await exportAssignmentMarksCsv(target.assignmentId)
          : await exportClassMarksCsv({
              subjectId: target.subjectId,
              divisionId: target.divisionId,
            });

      if (!result.ok) {
        reportError(result.error.message || "Couldn't export marks right now.");
        return;
      }

      triggerCsvDownload(result.data.filename, result.data.csv);
    } catch {
      reportError("Couldn't export marks right now. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() => {
          void handleDownload();
        }}
        className={cx(
          "inline-flex h-11 flex-none items-center justify-center gap-2 rounded-pill stroke-field border-line bg-transparent px-4 text-small font-bold whitespace-nowrap text-ink transition duration-fast ease-out select-none hover:border-ink active:scale-95 disabled:pointer-events-none disabled:opacity-50 lg:h-10",
          className,
        )}
      >
        {pending ? (
          <>
            <SpinnerIcon className="size-4 animate-spin" />
            <span>Downloading…</span>
          </>
        ) : (
          label
        )}
      </button>

      {error && !onError ? (
        <p
          role="alert"
          className="order-last flex basis-full items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
