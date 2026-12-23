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
 * Live student preview for the `SidePanel`: renders the real student `AssignmentCard`
 * (inert, aria-hidden), followed by `Fact`-style hairline metadata rows, instructions,
 * and the plain-English division notification note.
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
    <div className="grid gap-5">
      <div inert aria-hidden="true" className="pointer-events-none rounded-lg bg-app p-2.5 break-words">
        <AssignmentCard item={previewItem} now={now} n={0} onOpen={noop} />
      </div>

      <dl className="grid gap-2 border-t border-line pt-4">
        <Fact term="Subject">{subjectName}</Fact>
        <Fact term="Unit">{unitLabel ?? "Whole subject"}</Fact>
        <Fact term="Given by">{givenBy}</Fact>
        <Fact term="Max marks">
          {maxMarks !== null ? <span className="tabular-nums">{maxMarks}</span> : "No marks"}
        </Fact>
      </dl>

      {trimmedDescription ? (
        <div className="grid gap-2 border-t border-line pt-4">
          <h3 className="text-row font-bold text-ink">Instructions</h3>
          <p className="text-small break-words whitespace-pre-line text-muted">{trimmedDescription}</p>
        </div>
      ) : null}

      <p className="border-t border-line pt-4 text-fine text-muted">
        {formatAudienceNote(divisionNames, mode)}
      </p>
    </div>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="flex-none text-hint font-semibold text-muted">{term}</dt>
      <dd className="min-w-0 text-right text-small font-bold break-words text-ink">{children}</dd>
    </div>
  );
}
