"use client";

import { cx } from "@/components/assignments/classes";

export type FilterChipOption<T extends string> = {
  id: T;
  label: string;
  count?: number;
};

export type FilterChipsProps<T extends string> = {
  /** Accessible label for the filter group ("Filter assignments"). */
  label: string;
  options: readonly FilterChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/**
 * Single-select filter chip strip matching the student Subjects filter look;
 * scrolls sideways without a scrollbar on phones and wraps on wider screens.
 */
export function FilterChips<T extends string>({ label, options, value, onChange, className }: FilterChipsProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cx(
        "no-scrollbar flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap",
        className,
      )}
    >
      {options.map((option) => {
        const pressed = option.id === value;
        const hasCount = option.count !== undefined;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.id)}
            className={cx(
              "inline-flex min-h-11 flex-none items-center gap-1.75 rounded-pill border text-small font-semibold whitespace-nowrap transition-colors duration-fast active:scale-96 lg:h-8.5 lg:min-h-0",
              hasCount ? "pr-2 pl-3.5" : "px-3.5",
              pressed
                ? "border-ink bg-surface text-ink"
                : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
            )}
          >
            {pressed ? <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" /> : null}
            <span>{option.label}</span>
            {hasCount ? (
              <span className="rounded-pill bg-line px-1.75 py-0.5 font-mono text-mono text-ink tabular-nums">
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
