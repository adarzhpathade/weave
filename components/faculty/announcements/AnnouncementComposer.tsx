"use client";

import { useId, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { cx } from "@/components/assignments/classes";
import { ChoiceChips } from "@/components/faculty/ui/ChoiceChips";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { TextArea } from "@/components/faculty/ui/TextArea";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  BODY_COUNTER_THRESHOLD,
  BODY_MAX,
  KIND_LABEL,
  KIND_OPTIONS,
  TITLE_MAX,
  TITLE_PLACEHOLDER,
  getComposerSubmitLabel,
  type ComposerKind,
  type SubjectGroup,
} from "./helpers";
import { PaperclipIcon } from "./icons";

export type ComposerErrors = {
  divisions?: string | null;
  title?: string | null;
  body?: string | null;
  submit?: string | null;
};

export type AnnouncementComposerProps = {
  subjects: readonly SubjectGroup[];
  subjectId: string | null;
  divisionIds: readonly string[];
  kind: ComposerKind;
  title: string;
  body: string;
  pending: boolean;
  uploading?: boolean;
  attachmentFileName?: string | null;
  errors: ComposerErrors;
  titleInputRef: RefObject<HTMLInputElement | null>;
  onSubjectChange: (subjectId: string) => void;
  onDivisionsChange: (divisionIds: string[]) => void;
  onKindChange: (kind: ComposerKind) => void;
  onTitleChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onSubmit: () => void;
  /** Extension slot between the message textarea and the preview/post button for a later file attachment feature. */
  attachmentSlot?: ReactNode;
  /** Optional HTML form id so an external `sideFooter` submit button can submit this form. */
  formId?: string;
  /** Omits the inline submit button/hint when `sideFooter` renders them outside the scroll area. */
  hideSubmit?: boolean;
  /** Hides the top section divider/heading when rendered inside the mobile bottom sheet. */
  embedded?: boolean;
};

export type AnnouncementComposerSubmitProps = {
  formId?: string;
  label: string;
  busy: boolean;
  submitError?: string | null;
  hintClassName?: string;
  className?: string;
};

/**
 * Submit error banner, lime Post button and keyboard shortcut hint.
 * Rendered inline inside the mobile sheet or pinned in `FacultyPage`'s `sideFooter` on `xl`.
 */
export function AnnouncementComposerSubmit({
  formId,
  label,
  busy,
  submitError,
  hintClassName,
  className,
}: AnnouncementComposerSubmitProps) {
  return (
    <div className={cx("gap-2", className ?? "grid")}>
      {submitError ? (
        <p
          role="alert"
          className="flex items-center gap-2 text-hint font-semibold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing"
        >
          {submitError}
        </p>
      ) : null}

      <Button type="submit" form={formId} variant="lime" size="wide" disabled={busy} aria-busy={busy}>
        {busy ? <SpinnerIcon className="size-4 flex-none animate-spin" /> : null}
        <span className="truncate">{label}</span>
      </Button>
      <p className={cx("text-center font-mono text-mono-xs text-muted", hintClassName)}>
        Ctrl + Enter to post
      </p>
    </div>
  );
}

/**
 * Sticky desktop / sheet mobile announcement composer with pastel subject chips,
 * multi-division selection, live student bell preview on night background and Ctrl/Cmd+Enter submit.
 */
export function AnnouncementComposer({
  subjects,
  subjectId,
  divisionIds,
  kind,
  title,
  body,
  pending,
  uploading = false,
  attachmentFileName = null,
  errors,
  titleInputRef,
  onSubjectChange,
  onDivisionsChange,
  onKindChange,
  onTitleChange,
  onBodyChange,
  onSubmit,
  attachmentSlot,
  formId,
  hideSubmit = false,
  embedded = false,
}: AnnouncementComposerProps) {
  const baseId = useId();
  const toLabelId = `${baseId}-to`;
  const aboutLabelId = `${baseId}-about`;
  const titleIds = fieldIds(`${baseId}-title`);
  const bodyIds = fieldIds(`${baseId}-body`);

  if (subjects.length === 0) {
    return (
      <div className={cx(!embedded && "border-t border-line pt-6")}>
        <EmptyState
          title="No classes assigned yet"
          body="You don't teach any classes yet. Ask the department to add you."
          className="border-t-0 py-2"
        />
      </div>
    );
  }

  const selectedSubject = subjects.find((s) => s.subjectId === subjectId) ?? subjects[0];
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
  const kindOptions = KIND_OPTIONS.map((option) => ({
    ...option,
    disabled: pending,
  }));

  const trimmedTitle = title.trim();
  const trimmedBody = body.trim();
  const previewMeta = [KIND_LABEL[kind], selectedSubject.subjectShort].filter(Boolean).join(" · ");

  const titleHint = title.length >= 100 ? `${title.length} / ${TITLE_MAX}` : undefined;
  const bodyHint = body.length >= BODY_COUNTER_THRESHOLD ? `${body.length} / ${BODY_MAX}` : "Optional";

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

  const submitBusy = pending || uploading;
  const submitLabel = getComposerSubmitLabel(subjects, subjectId, divisionIds, pending, uploading);

  return (
    <form
      id={formId}
      noValidate
      onSubmit={handleFormSubmit}
      onKeyDown={handleFormKeyDown}
      aria-label="New announcement"
      className={cx("grid gap-4", !embedded && "border-t border-line pt-6")}
    >
      {!embedded ? (
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-row font-bold text-ink">New announcement</h2>
          <span className="truncate font-mono text-mono-xs tracking-label text-muted uppercase">
            {selectedSubject.subjectCode}
          </span>
        </div>
      ) : null}

      <div className="grid gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <span id={toLabelId} className="text-field-label font-bold text-ink">
            To
          </span>
          <span className="max-w-48 truncate font-mono text-mono-xs text-muted">
            {selectedSubject.subjectName}
          </span>
        </div>

        <ChoiceChips
          mode="single"
          label="Subject"
          options={subjectOptions}
          value={selectedSubject.subjectId}
          onChange={onSubjectChange}
        />

        <ChoiceChips
          mode="multi"
          label="Divisions"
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

      <div className="grid gap-1.5">
        <span id={aboutLabelId} className="text-field-label font-bold text-ink">
          About
        </span>
        <ChoiceChips
          mode="single"
          label="About"
          labelledBy={aboutLabelId}
          options={kindOptions}
          value={kind}
          onChange={onKindChange}
        />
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
          placeholder={TITLE_PLACEHOLDER[kind]}
          autoComplete="off"
          readOnly={pending}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={titleIds.describedBy(Boolean(titleHint), Boolean(errors.title))}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </Field>

      <Field
        label="Message"
        htmlFor={bodyIds.inputId}
        hint={bodyHint}
        hintId={bodyIds.hintId}
        error={errors.body}
        errorId={bodyIds.errorId}
      >
        <TextArea
          id={bodyIds.inputId}
          name="body"
          rows={4}
          value={body}
          maxLength={BODY_MAX}
          placeholder="Add details for students"
          readOnly={pending}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={bodyIds.describedBy(true, Boolean(errors.body))}
          onChange={(event) => onBodyChange(event.target.value)}
        />
      </Field>

      {attachmentSlot}

      <div
        aria-label="Live preview of how students see this announcement"
        className="grid gap-2.5 rounded-md border border-night-line bg-night px-4 py-3.5 text-on-night"
      >
        <span className="font-mono text-mono-xs tracking-label uppercase opacity-55">
          Students&apos; bell preview
        </span>
        <div className="grid grid-cols-notif gap-2 border-t border-night-line pt-3">
          <span className="pt-0.75 font-mono text-mono opacity-55">now</span>
          <div className="grid min-w-0 gap-0.5">
            <b
              className={cx(
                "block text-lead font-extrabold tracking-row break-words dot-before",
                !trimmedTitle && "opacity-45",
              )}
            >
              {trimmedTitle || TITLE_PLACEHOLDER[kind]}
            </b>
            {trimmedBody ? (
              <p className="line-clamp-2 text-meta break-words opacity-60">{trimmedBody}</p>
            ) : null}
            <span className="text-meta opacity-60">{previewMeta}</span>
            {attachmentFileName ? (
              <span className="mt-1 inline-flex max-w-full items-center gap-1.5 justify-self-start rounded-pill border border-night-line px-2.5 py-0.5 font-mono text-mono-xs text-on-night opacity-85">
                <PaperclipIcon className="size-3 flex-none opacity-70" />
                <span className="truncate">{attachmentFileName}</span>
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {!hideSubmit ? (
        <AnnouncementComposerSubmit
          label={submitLabel}
          busy={submitBusy}
          submitError={errors.submit}
          hintClassName="hidden lg:block"
        />
      ) : null}
    </form>
  );
}
