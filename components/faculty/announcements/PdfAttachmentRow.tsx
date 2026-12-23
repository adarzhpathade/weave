"use client";

import { useId, useState, type ChangeEvent, type DragEvent } from "react";
import { cx } from "@/components/assignments/classes";
import { formatFileSize } from "./helpers";
import { PaperclipIcon } from "./icons";
import type { PdfAttachmentState } from "./usePdfAttachment";

export type PdfAttachmentRowProps = {
  state: PdfAttachmentState;
  disabled?: boolean;
  onSelectFile: (file: File) => void;
  onRetry: () => void;
  onRemove: () => void;
};

/**
 * Quiet composer row for attaching one PDF: whole row is a file input label and
 * drop target; shows filename, size, real upload progress bar, retry and remove.
 */
export function PdfAttachmentRow({
  state,
  disabled = false,
  onSelectFile,
  onRetry,
  onRemove,
}: PdfAttachmentRowProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again after removing still fires onChange.
    event.target.value = "";
    if (file) {
      onSelectFile(file);
    }
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    if (disabled) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!dragging) {
      setDragging(true);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  }

  if (state.status === "idle" || state.status === "rejected") {
    return (
      <div className="grid gap-1.5">
        <label
          htmlFor={inputId}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cx(
            "flex items-center justify-between gap-3 rounded-sm border border-dashed px-3.5 py-2.5 transition-colors duration-fast",
            disabled ? "pointer-events-none opacity-50" : "cursor-pointer",
            dragging
              ? "border-ink bg-surface"
              : state.status === "rejected"
                ? "border-missing bg-app hover:bg-surface"
                : "border-line bg-app hover:border-ink hover:bg-surface focus-within:border-ink",
          )}
        >
          <input
            id={inputId}
            type="file"
            accept=".pdf,application/pdf"
            disabled={disabled}
            onChange={handleFileChange}
            className="sr-only"
          />
          <span className="flex min-w-0 items-center gap-2 text-small font-semibold text-ink">
            <PaperclipIcon className="size-4 flex-none text-muted" />
            <span className="truncate">{dragging ? "Drop PDF to attach" : "Attach a PDF"}</span>
          </span>
          <span className="flex-none font-mono text-mono-xs text-muted">Max 20 MB</span>
        </label>

        {state.status === "rejected" ? (
          <p
            role="alert"
            className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
          >
            {state.message}
          </p>
        ) : null}
      </div>
    );
  }

  const isUploading = state.status === "uploading";
  const isReady = state.status === "ready";
  const isFailed = state.status === "failed";

  return (
    <div
      className={cx(
        "grid gap-2 rounded-sm border bg-surface px-3.5 py-2.5",
        isFailed ? "border-missing" : "border-line",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <PaperclipIcon className="size-4 flex-none text-muted" />
          <span className="truncate text-small font-semibold text-ink">{state.fileName}</span>
          <span className="flex-none font-mono text-mono-xs text-muted tabular-nums">
            {formatFileSize(state.size)}
          </span>
        </div>

        <div className="flex flex-none items-center gap-2.5">
          {isFailed ? (
            <button
              type="button"
              disabled={disabled}
              onClick={onRetry}
              className="rounded-xs text-hint font-bold text-ink underline decoration-line underline-offset-4 transition-colors duration-fast hover:decoration-ink disabled:pointer-events-none disabled:opacity-50"
            >
              Try again
            </button>
          ) : null}
          <button
            type="button"
            disabled={disabled}
            onClick={onRemove}
            className="rounded-xs text-hint font-bold text-muted transition-colors duration-fast hover:text-missing disabled:pointer-events-none disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      </div>

      {isUploading || isReady ? (
        <div className="grid gap-1">
          <div
            role="progressbar"
            aria-label={isUploading ? "Uploading PDF" : "PDF uploaded"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.progress}
            className="h-1 w-full overflow-hidden rounded-pill bg-line"
          >
            <div
              style={{ width: `${state.progress}%` }}
              className={cx(
                "h-full rounded-pill transition-all duration-fast",
                isReady ? "bg-lime" : "bg-ink",
              )}
            />
          </div>
          {isUploading ? (
            <span className="font-mono text-mono-xs text-muted tabular-nums">
              {`Uploading… ${state.progress}%`}
            </span>
          ) : null}
        </div>
      ) : null}

      {isFailed ? (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
        >
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
