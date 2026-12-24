"use client";

import { useId, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { formatFileSize, formatPostedTime } from "@/components/faculty/announcements/helpers";
import { PaperclipIcon } from "@/components/faculty/announcements/icons";
import { ChoiceChips } from "@/components/faculty/ui/ChoiceChips";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { Button } from "@/components/ui/button";
import { ArrowIcon, SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { TITLE_COUNTER_AT, TITLE_MAX } from "./helpers";
import { MaterialStatusMark } from "./MaterialStatusMark";
import type { FacultyMaterialRow, MaterialUnitOption } from "./types";

export const SELECT_FIELD_CLASS =
  "h-field w-full rounded-sm stroke-field border-line bg-app px-4 text-body text-ink transition-colors duration-fast outline-none focus:border-ink disabled:opacity-50";

export type MaterialViewBodyProps = {
  row: FacultyMaterialRow;
  now: string;
  retrying: boolean;
  retryError: string | null;
  onRetry: () => void;
};

/** Right-panel read view for one uploaded material: status, Open PDF, and metadata facts. */
export function MaterialPanelView({
  row,
  now,
  retrying,
  retryError,
  onRetry,
}: MaterialViewBodyProps) {
  const posted = formatPostedTime(row.createdAt, now);
  const statusCopy =
    row.statusMessage?.trim() ||
    (row.status === "processing"
      ? "Reading PDF pages for the AI tutor and quizzes."
      : row.status === "ready"
        ? "Ready for the AI tutor and quizzes."
        : "Couldn't extract readable text from this PDF.");

  return (
    <div className="grid gap-5">
      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MaterialStatusMark status={row.status} />
          <span className="font-mono text-mono text-muted">{posted.relative}</span>
        </div>

        <p className="text-small break-words text-muted">{statusCopy}</p>

        {row.canRetry ? (
          <div className="grid justify-items-start gap-2 pt-0.5">
            <Button
              variant="outline"
              disabled={retrying}
              aria-busy={retrying}
              onClick={onRetry}
            >
              {retrying ? <SpinnerIcon className="size-3.5 animate-spin" /> : null}
              <span>{retrying ? "Retrying…" : "Try again"}</span>
            </Button>
            {retryError ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
              >
                {retryError}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid gap-3 border-t border-line pt-4">
        <a
          href={row.href}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-10 max-w-full items-center gap-2 justify-self-start rounded-pill border border-line bg-app px-3.5 py-1.5 text-small font-bold text-ink transition-colors duration-fast hover:border-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <PaperclipIcon className="size-3.5 flex-none text-muted" />
          <span className="flex-none">Open PDF</span>
          <span aria-hidden="true" className="flex-none text-muted">
            ·
          </span>
          <span className="min-w-0 truncate font-mono text-mono font-normal text-muted">
            {row.fileName}
          </span>
          <ArrowIcon className="size-3.5 flex-none -rotate-45 text-muted" />
        </a>
      </div>

      <dl className="grid gap-2.5 border-t border-line pt-4">
        <Fact term="Unit">{row.unitLabel ?? "Whole subject"}</Fact>
        <Fact term="Pages">{row.pageCount !== null ? String(row.pageCount) : "—"}</Fact>
        <Fact term="Size">{formatFileSize(row.sizeBytes)}</Fact>
        <Fact term="Uploaded">{posted.full}</Fact>
        <Fact term="Classes">
          {row.divisions.map((division) => division.name).join(", ") || "—"}
        </Fact>
      </dl>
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

export type MaterialEditErrors = {
  title?: string | null;
  divisions?: string | null;
  submit?: string | null;
};

export type MaterialPanelEditProps = {
  formId: string;
  title: string;
  unitId: string | null;
  divisionIds: readonly string[];
  units: readonly MaterialUnitOption[];
  divisions: readonly { id: string; name: string }[];
  pending: boolean;
  errors: MaterialEditErrors;
  titleInputRef: RefObject<HTMLInputElement | null>;
  onTitleChange: (value: string) => void;
  onUnitChange: (unitId: string | null) => void;
  onDivisionsChange: (divisionIds: string[]) => void;
  onSubmit: () => void;
};

/** Right-panel edit form for an existing material: title, unit, and classes. */
export function MaterialPanelEdit({
  formId,
  title,
  unitId,
  divisionIds,
  units,
  divisions,
  pending,
  errors,
  titleInputRef,
  onTitleChange,
  onUnitChange,
  onDivisionsChange,
  onSubmit,
}: MaterialPanelEditProps) {
  const baseId = useId();
  const titleIds = fieldIds(`${baseId}-title`);
  const unitIdAttr = `${baseId}-unit`;
  const classesLabelId = `${baseId}-classes`;

  const titleHint = title.length >= TITLE_COUNTER_AT ? `${title.length} / ${TITLE_MAX}` : undefined;
  const divisionOptions = divisions.map((division) => ({
    id: division.id,
    label: division.name,
    disabled: pending,
  }));

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!pending) {
        event.currentTarget.requestSubmit();
      }
    }
  }

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleFormSubmit}
      onKeyDown={handleFormKeyDown}
      aria-label="Edit material"
      className="grid gap-4"
    >
      <Field
        label="Title"
        htmlFor={titleIds.inputId}
        hint={titleHint}
        hintId={titleIds.hintId}
        error={errors.title}
        errorId={titleIds.errorId}
        required
      >
        <Input
          ref={titleInputRef}
          id={titleIds.inputId}
          name="title"
          type="text"
          value={title}
          maxLength={TITLE_MAX}
          placeholder="Material title"
          autoComplete="off"
          readOnly={pending}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={titleIds.describedBy(Boolean(titleHint), Boolean(errors.title))}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </Field>

      <Field label="Unit" htmlFor={unitIdAttr}>
        <select
          id={unitIdAttr}
          name="unitId"
          value={unitId ?? ""}
          disabled={pending}
          onChange={(event) => onUnitChange(event.target.value || null)}
          className={SELECT_FIELD_CLASS}
        >
          <option value="">Whole subject</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.label}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-2">
        <span id={classesLabelId} className="text-field-label font-bold text-ink">
          Classes
        </span>
        <ChoiceChips
          mode="multi"
          label="Classes"
          labelledBy={classesLabelId}
          options={divisionOptions}
          value={divisionIds}
          onChange={onDivisionsChange}
        />
        {errors.divisions ? (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
          >
            {errors.divisions}
          </p>
        ) : null}
      </div>
    </form>
  );
}
