"use client";

import { useId, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { cx } from "@/components/assignments/classes";
import type { SubjectGroup } from "@/components/faculty/announcements/helpers";
import { PdfAttachmentRow } from "@/components/faculty/announcements/PdfAttachmentRow";
import type { PdfAttachmentState } from "@/components/faculty/announcements/usePdfAttachment";
import { ChoiceChips } from "@/components/faculty/ui/ChoiceChips";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { TITLE_COUNTER_AT, TITLE_MAX } from "./helpers";
import { SELECT_FIELD_CLASS } from "./MaterialPanelBody";
import type { MaterialUnitOption } from "./types";

export type UploadFormErrors = {
  file?: string | null;
  title?: string | null;
  divisions?: string | null;
  submit?: string | null;
};

export type MaterialUploadFormProps = {
  formId: string;
  subjects: readonly SubjectGroup[];
  subjectId: string | null;
  unitId: string | null;
  units: readonly MaterialUnitOption[];
  divisionIds: readonly string[];
  title: string;
  attachment: PdfAttachmentState;
  pending: boolean;
  errors: UploadFormErrors;
  titleInputRef: RefObject<HTMLInputElement | null>;
  onSelectFile: (file: File) => void;
  onRetryFile: () => void;
  onRemoveFile: () => void;
  onSubjectChange: (subjectId: string) => void;
  onUnitChange: (unitId: string | null) => void;
  onDivisionsChange: (divisionIds: string[]) => void;
  onTitleChange: (value: string) => void;
  onSubmit: () => void;
};

/**
 * Upload PDF form inside `SidePanel`: PDF picker first (auto-filling an editable title),
 * then subject, unit ("Whole subject" first), and classes (all selected by default).
 */
export function MaterialUploadForm({
  formId,
  subjects,
  subjectId,
  unitId,
  units,
  divisionIds,
  title,
  attachment,
  pending,
  errors,
  titleInputRef,
  onSelectFile,
  onRetryFile,
  onRemoveFile,
  onSubjectChange,
  onUnitChange,
  onDivisionsChange,
  onTitleChange,
  onSubmit,
}: MaterialUploadFormProps) {
  const baseId = useId();
  const titleIds = fieldIds(`${baseId}-title`);
  const subjectLabelId = `${baseId}-subject`;
  const unitSelectId = `${baseId}-unit`;
  const classesLabelId = `${baseId}-classes`;

  if (subjects.length === 0) {
    return (
      <EmptyState
        title="No classes assigned yet"
        body="You don't teach any classes yet. Ask the department to add you."
        className="border-t-0 py-2"
      />
    );
  }

  const selectedSubject = subjects.find((s) => s.subjectId === subjectId) ?? subjects[0]!;
  const subjectOptions = subjects.map((subject) => ({
    id: subject.subjectId,
    label: subject.subjectShort,
    colorIndex: subject.colorIndex,
    disabled: pending,
  }));
  const divisionOptions = selectedSubject.divisions.map((division) => ({
    id: division.id,
    label: division.name,
    disabled: pending,
  }));
  const subjectUnits = units.filter((unit) => unit.subjectId === selectedSubject.subjectId);
  const titleHint = title.length >= TITLE_COUNTER_AT ? `${title.length} / ${TITLE_MAX}` : undefined;
  const uploading = attachment.status === "uploading";

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!pending && !uploading) {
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
      aria-label="Upload PDF"
      className="grid gap-4"
    >
      <div className="grid gap-1.5">
        <span className="text-field-label font-bold text-ink">
          PDF
          <span aria-hidden="true" className="ml-0.5 text-muted">
            *
          </span>
        </span>
        <PdfAttachmentRow
          state={attachment}
          disabled={pending}
          onSelectFile={onSelectFile}
          onRetry={onRetryFile}
          onRemove={onRemoveFile}
        />
        {errors.file ? (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
          >
            {errors.file}
          </p>
        ) : null}
      </div>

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
          placeholder="e.g. Unit 3 Sliding Window Notes"
          autoComplete="off"
          readOnly={pending}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={titleIds.describedBy(Boolean(titleHint), Boolean(errors.title))}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </Field>

      <div className="grid gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <span id={subjectLabelId} className="text-field-label font-bold text-ink">
            Subject
          </span>
          <span className="max-w-48 truncate font-mono text-mono-xs text-muted">
            {selectedSubject.subjectName}
          </span>
        </div>

        <ChoiceChips
          mode="single"
          label="Subject"
          labelledBy={subjectLabelId}
          options={subjectOptions}
          value={selectedSubject.subjectId}
          onChange={onSubjectChange}
        />
      </div>

      <Field label="Unit" htmlFor={unitSelectId}>
        <select
          id={unitSelectId}
          name="unitId"
          value={unitId ?? ""}
          disabled={pending}
          onChange={(event) => onUnitChange(event.target.value || null)}
          className={SELECT_FIELD_CLASS}
        >
          <option value="">Whole subject</option>
          {subjectUnits.map((unit) => (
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

export type MaterialPanelFooterSubmitProps = {
  formId: string;
  label: string;
  busy: boolean;
  submitError?: string | null;
  secondaryAction?: { label: string; disabled?: boolean; onClick: () => void };
};

/** Pinned footer submit action (with optional Cancel button and Ctrl+Enter hint) for upload/edit panels. */
export function MaterialPanelFooterSubmit({
  formId,
  label,
  busy,
  submitError,
  secondaryAction,
}: MaterialPanelFooterSubmitProps) {
  return (
    <div className="grid w-full gap-2">
      {submitError ? (
        <p
          role="alert"
          className="flex items-center gap-2 text-hint font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
        >
          {submitError}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        {secondaryAction ? (
          <Button
            variant="ghost"
            disabled={busy || secondaryAction.disabled}
            onClick={secondaryAction.onClick}
            className="flex-none"
          >
            {secondaryAction.label}
          </Button>
        ) : null}

        <Button
          type="submit"
          form={formId}
          variant="lime"
          size="wide"
          disabled={busy}
          aria-busy={busy}
          className={cx(secondaryAction && "min-w-0 flex-1")}
        >
          {busy ? <SpinnerIcon className="size-4 flex-none animate-spin" /> : null}
          <span className="truncate">{label}</span>
        </Button>
      </div>

      <p className="hidden text-center font-mono text-mono-xs text-muted md:block">
        Ctrl + Enter to save
      </p>
    </div>
  );
}
