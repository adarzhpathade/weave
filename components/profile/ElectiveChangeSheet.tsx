"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CloseIcon } from "@/components/assignments/icons";
import { useFocusTrap } from "@/components/nav/useFocusTrap";
import type { ElectiveGroup, OnboardingActions } from "@/components/onboarding/types";
import { CheckIcon } from "@/components/subjects/icons";
import { Button } from "@/components/ui/button";
import { SpinnerIcon } from "@/components/ui/icons";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function ElectiveChangeSheet({
  group,
  returnFocus,
  saveElectives,
  onSaved,
  onClosed,
}: {
  group: ElectiveGroup;
  returnFocus: HTMLElement | null;
  saveElectives: OnboardingActions["saveElectives"];
  onSaved: (subjectId: string) => void;
  onClosed: () => void;
}) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(
    group.selectedSubjectId ?? group.options[0]?.subjectId ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestClose = useCallback(() => {
    if (saving) return;
    if (prefersReducedMotion()) onClosed();
    else setClosing(true);
  }, [onClosed, saving]);

  useFocusTrap(rootRef, !closing, requestClose);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
      returnFocus?.focus({ preventScroll: true });
    };
  }, [returnFocus]);

  const changed = selectedId !== "" && selectedId !== group.selectedSubjectId;
  const kindLabel = group.kind === "dept_elective" ? "Dept. elective" : "Open elective";

  async function handleSave() {
    if (saving || !changed) return;
    setError(null);
    setSaving(true);
    try {
      const res = await saveElectives({
        picks: [{ electiveGroup: group.electiveGroup, subjectId: selectedId }],
      });
      if (!res.ok) {
        setError(res.error.message);
        setSaving(false);
        return;
      }
      onSaved(selectedId);
      setSaving(false);
      if (prefersReducedMotion()) onClosed();
      else setClosing(true);
    } catch {
      setError("Couldn't update your elective. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <div ref={rootRef}>
      <div
        aria-hidden="true"
        onClick={requestClose}
        className={`fixed inset-0 z-60 bg-scrim ${closing ? "animate-scrim-out" : "animate-scrim-in"}`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) onClosed();
        }}
        className={`fixed z-60 flex sheet-frame flex-col gap-4 overflow-y-auto overscroll-contain rounded-sheet bg-surface px-5 pt-4 pb-5 text-ink shadow-sheet-up lg:dialog-frame lg:pt-5 ${
          closing ? "animate-sheet-down lg:animate-dialog-out" : "animate-sheet-up lg:animate-dialog-in"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-1">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {`Sem ${group.semester} · ${kindLabel} · ${group.electiveGroup}`}
            </span>
            <h2 id={titleId} className="text-sheet-title font-bold">
              Change elective
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={requestClose}
            className="grid size-11 flex-none place-items-center rounded-full border border-line bg-app text-ink transition-transform duration-fast ease-out active:scale-90 disabled:opacity-50"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>

        <div role="radiogroup" aria-labelledby={titleId} className="grid border-t border-line">
          {group.options.map((option) => {
            const checked = selectedId === option.subjectId;
            return (
              <button
                key={option.subjectId}
                type="button"
                role="radio"
                aria-checked={checked}
                disabled={saving}
                onClick={() => {
                  setError(null);
                  setSelectedId(option.subjectId);
                }}
                className="flex min-h-12 w-full items-center gap-3 border-b border-line py-3 text-left transition-colors duration-fast hover:bg-app/60 disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className={`grid size-5.5 flex-none place-items-center rounded-full stroke-field ${
                    checked
                      ? "border-lime bg-lime text-on-lime"
                      : "border-muted bg-transparent"
                  }`}
                >
                  {checked ? <CheckIcon className="size-3.5" /> : null}
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-small font-bold text-ink">{option.name}</span>
                  <span className="font-mono text-mono tracking-label text-muted uppercase">
                    {option.code}
                  </span>
                </span>
                {checked ? (
                  <span className="font-mono text-mono-2xs tracking-label text-muted uppercase">
                    Selected
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {changed ? (
          <p className="rounded-sm border border-line bg-app p-3 text-fine text-muted">
            Your notes stay. The old subject leaves your lists and your progress is counted again.
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="flex items-center gap-2 text-fine font-semibold before:size-2 before:flex-none before:rounded-full before:bg-missing"
          >
            {error}
          </p>
        ) : null}

        <div className="flex items-center gap-2.5">
          <Button variant="ghost" disabled={saving} onClick={requestClose} className="flex-1">
            Cancel
          </Button>
          <Button
            variant="ink"
            disabled={saving || !changed}
            aria-busy={saving}
            onClick={() => void handleSave()}
            className="flex-2"
          >
            {saving ? (
              <>
                <SpinnerIcon className="size-4.5 animate-spin motion-reduce:hidden" /> Saving…
              </>
            ) : (
              "Confirm change"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
