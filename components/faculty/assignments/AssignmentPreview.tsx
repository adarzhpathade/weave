"use client";

import type { ReactNode } from "react";
import { AssignmentCard } from "@/components/assignments/AssignmentCard";
import type { AssignmentItem } from "@/components/assignments/types";
import { useNow } from "@/components/assignments/useNow";
import { formatAudienceNote } from "./dates";

const MINUTE_MS = 60_000;

export type AssignmentPreviewProps = {
  mode: "new" | "edit";
  initialNow: number;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  unitLabel: string | null;
  givenBy: string;
  title: string;
  description: string;
  dueAtIso: string;
  maxMarks: number | null;
  divisionNames: readonly string[];
};

function noop() {}

/**
 * Sticky right-hand live preview ("Students will see"): renders the real student `AssignmentCard`
 * (inert, aria-hidden), followed by the student sheet's hairline metadata rows, instructions, and
 * the plain-English division notification note.
 */
export function AssignmentPreview({
  mode,
  initialNow,
  subjectCode,
  subjectName,
  subjectShort,
  unitLabel,
  givenBy,
  title,
  description,
  dueAtIso,
  maxMarks,
  divisionNames,
}: AssignmentPreviewProps) {
  const now = useNow(initialNow, MINUTE_MS);

  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();

  const previewItem: AssignmentItem = {
    id: "preview",
    title: trimmedTitle || "Untitled assignment",
    subjectCode,
    subjectName,
    subjectShort,
    unitLabel,
    givenBy,
    dueAt: dueAtIso,
    maxMarks,
    marks: null,
    remark: null,
    description: trimmedDescription || null,
    status: "pending",
  };

  return (
    <aside
      aria-label="Student preview"
      className="grid gap-5 lg:sticky lg:top-8 lg:border-l lg:border-line lg:pl-10"
    >
      <div className="grid gap-3">
        <span className="font-mono text-label tracking-label text-muted uppercase">
          Students will see
        </span>

        <div inert aria-hidden="true" className="pointer-events-none break-words">
          <AssignmentCard item={previewItem} now={now} n={0} onOpen={noop} />
        </div>
      </div>

      <dl className="grid border-t border-line">
        <PreviewRow label="Subject">
          <span className="break-words">{subjectName}</span>
        </PreviewRow>
        <PreviewRow label="Unit">
          <span className="break-words">{unitLabel ?? "Whole subject"}</span>
        </PreviewRow>
        <PreviewRow label="Given by">
          <span className="break-words">{givenBy}</span>
        </PreviewRow>
        <PreviewRow label="Max marks">
          {maxMarks !== null ? <span className="tabular-nums">{maxMarks}</span> : "No marks"}
        </PreviewRow>
      </dl>

      {trimmedDescription ? (
        <div className="grid gap-1.5">
          <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
            Instructions
          </span>
          <p className="text-copy whitespace-pre-line break-words text-ink">{trimmedDescription}</p>
        </div>
      ) : null}

      <p className="border-t border-line pt-3 text-fine text-muted">
        {formatAudienceNote(divisionNames, mode)}
      </p>
    </aside>
  );
}

function PreviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line py-2.25 text-small">
      <dt className="flex-none text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-bold text-ink">{children}</dd>
    </div>
  );
}
