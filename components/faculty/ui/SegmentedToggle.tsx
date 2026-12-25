"use client";

import { cx } from "@/components/assignments/classes";

export type SegmentedOption<T extends string> = {
  id: T;
  label: string;
};

export type SegmentedToggleProps<T extends string> = {
  /** Accessible group label ("View", "Tab"). */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/**
 * Pill segmented toggle matching the student List / Calendar control.
 * Use for switching between 2–4 mutually exclusive views of the same screen.
 */
export function SegmentedToggle<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cx("inline-flex max-w-full rounded-pill border border-line bg-surface p-0.75", className)}
    >
      {options.map((option) => {
        const pressed = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.id)}
            className={cx(
              "min-h-11 rounded-pill px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast lg:h-7.5 lg:min-h-0",
              pressed ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
