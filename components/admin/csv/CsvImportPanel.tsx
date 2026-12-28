"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import { UnsavedConfirmDialog } from "@/components/admin/ui/UnsavedConfirmDialog";
import { Field, fieldIds } from "@/components/faculty/ui/Field";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { TextArea } from "@/components/faculty/ui/TextArea";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";
import { commitCsvImport, previewCsvImport } from "@/lib/actions/adminCsvImport";
import { buildCsvTemplate, MAX_CSV_BYTES, type CsvImportKind } from "@/lib/admin/csv";
import type { CsvImportPreview, CsvImportResult } from "@/lib/admin/csvImportValidation";

export type CsvImportPanelProps = {
  id: string;
  kind: CsvImportKind;
  open: boolean;
  returnFocusId?: string;
  onClose: () => void;
  onImported: (message: string) => void;
};

const KIND_COPY: Record<
  CsvImportKind,
  { title: string; subtitle: string; filename: string; helper: string }
> = {
  students: {
    title: "Import students CSV",
    subtitle: "Matched by enrolment no. Missing students stay untouched.",
    filename: "weave-students-template.csv",
    helper: "enrollment_no, full_name, email, program, division, admission_year, phone",
  },
  teachers: {
    title: "Import teachers CSV",
    subtitle: "One line per class taught, matched by email.",
    filename: "weave-teachers-template.csv",
    helper: "name, email, subject_code, program, division, admission_year",
  },
  syllabus: {
    title: "Import syllabus CSV",
    subtitle: "Adds and renames only; never deletes existing units or topics.",
    filename: "weave-syllabus-template.csv",
    helper:
      "program, semester, kind, elective_group, subject_code, subject_name, short_name, unit_no, unit_title, topic",
  },
};

export function CsvImportPanel({
  id,
  kind,
  open,
  returnFocusId,
  onClose,
  onImported,
}: CsvImportPanelProps) {
  const [csvText, setCsvText] = useState("");
  const [preview, setPreview] = useState<CsvImportPreview | null>(null);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [skipProblems, setSkipProblems] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setCsvText("");
      setPreview(null);
      setResult(null);
      setSkipProblems(false);
      setError(null);
      setConfirmDiscard(false);
    }
  }

  const fileInputRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const fileId = `${baseId}-file`;
  const textIds = fieldIds(`${baseId}-text`);
  const skipId = `${baseId}-skip`;
  const copy = KIND_COPY[kind];

  const isDirty = open && csvText.trim() !== "" && result === null;

  function requestClose() {
    if (checking || importing) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function handleDownloadTemplate() {
    const content = buildCsvTemplate(kind);
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = copy.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_CSV_BYTES) {
      setError("File is larger than 500 KB. Split it into smaller files.");
      return;
    }

    const text = await file.text();
    setCsvText(text);
    setPreview(null);
    setResult(null);
    setSkipProblems(false);
    setError(null);
  }

  async function handleCheckRows() {
    if (checking || importing) return;
    if (!csvText.trim()) {
      setError("Choose a CSV file or paste rows first.");
      return;
    }

    setChecking(true);
    setError(null);
    setResult(null);

    try {
      const res = await previewCsvImport({ kind, csvText });
      if (!res.ok) {
        setError(res.error.message);
        setPreview(null);
        return;
      }
      setPreview(res.data);
      setSkipProblems(false);
    } catch {
      setError("Couldn't check this file right now. Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }

  async function handleCommit() {
    if (!preview || checking || importing) return;
    if (preview.counts.problem > 0 && !skipProblems) return;

    setImporting(true);
    setError(null);

    try {
      const res = await commitCsvImport({
        kind,
        csvText,
        skipProblems,
      });

      if (!res.ok) {
        setError(res.error.message);
        return;
      }

      setResult(res.data);
      onImported(`Imported ${res.data.imported} ${res.data.imported === 1 ? "row" : "rows"}.`);
    } catch {
      setError("Couldn't finish the import right now. Check your connection and try again.");
    } finally {
      setImporting(false);
    }
  }

  const readyToImportCount = preview ? preview.counts.new + preview.counts.changed : 0;
  const canCommit =
    preview !== null &&
    readyToImportCount > 0 &&
    (preview.counts.problem === 0 || skipProblems);

  return (
    <>
      <SidePanel
        id={id}
        open={open}
        onClose={requestClose}
        label={copy.title}
        title={copy.title}
        eyebrow={
          <span className="font-mono text-label tracking-label text-muted uppercase">
            CSV import · max 500 rows
          </span>
        }
        contentKey={`${kind}-import`}
        returnFocusId={returnFocusId}
        footer={
          open ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="text-hint font-bold text-ink underline underline-offset-4 transition-opacity duration-fast hover:opacity-75"
              >
                Download template
              </button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={checking || importing || !csvText.trim()}
                  onClick={handleCheckRows}
                >
                  {checking ? (
                    <>
                      <SpinnerIcon className="size-4 animate-spin" />
                      <span>Checking…</span>
                    </>
                  ) : preview ? (
                    "Check again"
                  ) : (
                    "Check rows"
                  )}
                </Button>

                {preview ? (
                  <Button
                    type="button"
                    variant="lime"
                    disabled={!canCommit || importing || checking}
                    onClick={handleCommit}
                  >
                    {importing ? (
                      <>
                        <SpinnerIcon className="size-4 animate-spin" />
                        <span>Importing…</span>
                      </>
                    ) : (
                      `Import ${readyToImportCount} ${readyToImportCount === 1 ? "row" : "rows"}`
                    )}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : undefined
        }
      >
        <div className="grid gap-4">
          <p className="text-small text-muted">{copy.subtitle}</p>

          <div className="grid gap-2 rounded-sm border border-line bg-app p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={fileId} className="text-field-label font-bold text-ink">
                CSV file
              </label>
              <Button
                type="button"
                variant="ghost"
                disabled={checking || importing}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 text-hint"
              >
                Choose file
              </Button>
              <input
                ref={fileInputRef}
                id={fileId}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </div>
            <p className="font-mono text-mono-xs break-words text-muted">{copy.helper}</p>
          </div>

          <Field
            label="Or paste CSV text"
            htmlFor={textIds.inputId}
            hint="Max 500 rows · 500 KB"
            hintId={textIds.hintId}
          >
            <TextArea
              id={textIds.inputId}
              rows={6}
              value={csvText}
              readOnly={checking || importing}
              placeholder={buildCsvTemplate(kind)}
              aria-describedby={textIds.describedBy(true, false)}
              onChange={(event) => {
                setCsvText(event.target.value);
                setPreview(null);
                setResult(null);
                setSkipProblems(false);
                setError(null);
              }}
              className="font-mono text-mono"
            />
          </Field>

          {error ? (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
            >
              {error}
            </p>
          ) : null}

          {preview ? (
            <div className="grid gap-3 border-t border-line pt-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-row font-bold text-ink">Preview</h3>
                <span className="font-mono text-mono-xs text-muted tabular-nums">
                  {`${preview.totalRows} rows checked`}
                </span>
              </div>

              <dl className="grid grid-cols-4 gap-2 rounded-sm border border-line bg-app p-3 text-center">
                <div>
                  <dt className="font-mono text-mono-2xs text-muted uppercase">New</dt>
                  <dd className="mt-0.5 text-title font-extrabold tabular-nums text-ink">
                    {preview.counts.new}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-mono-2xs text-muted uppercase">Changed</dt>
                  <dd className="mt-0.5 text-title font-extrabold tabular-nums text-ink">
                    {preview.counts.changed}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-mono-2xs text-muted uppercase">Same</dt>
                  <dd className="mt-0.5 text-title font-extrabold tabular-nums text-muted">
                    {preview.counts.same}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-mono-2xs text-muted uppercase">Problem</dt>
                  <dd className="mt-0.5 text-title font-extrabold tabular-nums text-missing">
                    {preview.counts.problem}
                  </dd>
                </div>
              </dl>

              {preview.problems.length > 0 ? (
                <div className="grid gap-2.5">
                  <ul
                    aria-label="CSV problems"
                    className="grid max-h-48 gap-1.5 overflow-y-auto rounded-sm border border-line bg-app p-3"
                  >
                    {preview.problems.map((p) => (
                      <li
                        key={`${p.rowNumber}:${p.message}`}
                        className="flex items-baseline gap-2 text-hint text-ink"
                      >
                        <span className="flex-none font-mono text-mono-xs font-bold text-missing tabular-nums">
                          {`Row ${p.rowNumber}`}
                        </span>
                        <span className="min-w-0 break-words text-muted">{p.message}</span>
                      </li>
                    ))}
                  </ul>

                  <label htmlFor={skipId} className="flex items-center gap-2.5 text-small font-semibold text-ink">
                    <input
                      id={skipId}
                      type="checkbox"
                      checked={skipProblems}
                      onChange={(event) => setSkipProblems(event.target.checked)}
                      className="size-4 accent-ink"
                    />
                    <span>
                      {`Skip the ${preview.counts.problem} ${preview.counts.problem === 1 ? "row" : "rows"} with problems`}
                    </span>
                  </label>
                </div>
              ) : null}

              {readyToImportCount === 0 && preview.counts.problem === 0 ? (
                <p className="text-small text-muted">
                  Everything in this file already matches the database.
                </p>
              ) : null}
            </div>
          ) : null}

          {result ? (
            <div
              role="status"
              className="grid gap-1 rounded-sm border border-line bg-app p-3.5 text-small text-ink"
            >
              <p className="font-bold">
                {`Imported ${result.imported} ${result.imported === 1 ? "row" : "rows"}.`}
              </p>
              <p className="font-mono text-mono-xs text-muted tabular-nums">
                {`${result.created} new · ${result.updated} updated · ${result.unchanged} unchanged · ${result.skippedProblems} skipped`}
              </p>
            </div>
          ) : null}
        </div>
      </SidePanel>

      <UnsavedConfirmDialog
        open={confirmDiscard}
        onDiscard={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        onKeepEditing={() => setConfirmDiscard(false)}
      />
    </>
  );
}
