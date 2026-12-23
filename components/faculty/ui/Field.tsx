import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";

export type FieldProps = {
  label: string;
  /** Matches the control's `id` so clicking the label focuses it. */
  htmlFor?: string;
  /** Optional short mono helper on the right of the label row ("Optional", "Max 120"). */
  hint?: string;
  /** Validation or server error shown below the control with a red indicator dot. */
  error?: string | null;
  required?: boolean;
  hintId?: string;
  errorId?: string;
  className?: string;
  children: ReactNode;
};

/** Generates linked ids and an `aria-describedby` helper for a `Field` and its control. */
export function fieldIds(baseId: string) {
  const inputId = baseId;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;
  return {
    inputId,
    hintId,
    errorId,
    describedBy(hasHint: boolean, hasError: boolean): string | undefined {
      const ids = [hasHint ? hintId : null, hasError ? errorId : null].filter(Boolean);
      return ids.length > 0 ? ids.join(" ") : undefined;
    },
  };
}

/**
 * Form field wrapper wiring a bold label, optional right-aligned mono hint and inline error
 * message around an `Input`, `TextArea`, `<select>` or `ChoiceChips`.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error = null,
  required = false,
  hintId,
  errorId,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cx("grid gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-field-label font-bold text-ink">
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-0.5 text-muted">
              *
            </span>
          ) : null}
        </label>
        {hint ? (
          <span id={hintId} className="font-mono text-mono-xs text-muted">
            {hint}
          </span>
        ) : null}
      </div>

      {children}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 text-hint font-semibold text-ink before:size-1.5 before:flex-none before:rounded-full before:bg-missing"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
