"use client";

import { cx } from "@/components/assignments/classes";
import { subjectBg } from "@/components/subjects/format";

export type ChoiceOption<T extends string = string> = {
  id: T;
  label: string;
  /** Optional 1-based subject color index; fills the selected chip with that pastel. */
  colorIndex?: number;
  disabled?: boolean;
};

type ChoiceChipsBase<T extends string> = {
  /** Accessible group name used when `labelledBy` is not provided. */
  label: string;
  /** Optional id of an external heading or label describing this group. */
  labelledBy?: string;
  options: readonly ChoiceOption<T>[];
  className?: string;
};

export type ChoiceChipsProps<T extends string> =
  | (ChoiceChipsBase<T> & {
      mode?: "single";
      value: T | null;
      onChange: (value: T) => void;
    })
  | (ChoiceChipsBase<T> & {
      mode: "multi";
      value: readonly T[];
      onChange: (value: T[]) => void;
    });

/**
 * Single- or multi-select pill chips for faculty forms (picking subjects, divisions or
 * announcement kinds). Supports optional subject pastel fills and full radiogroup/toggle ARIA.
 */
export function ChoiceChips<T extends string>(props: ChoiceChipsProps<T>) {
  const { label, labelledBy, options, className } = props;
  const isMulti = props.mode === "multi";

  function isSelected(id: T): boolean {
    return isMulti ? props.value.includes(id) : props.value === id;
  }

  function handleSelect(id: T) {
    if (props.mode === "multi") {
      const exists = props.value.includes(id);
      const next = exists ? props.value.filter((item) => item !== id) : [...props.value, id];
      props.onChange(next);
    } else {
      props.onChange(id);
    }
  }

  return (
    <div
      role={isMulti ? "group" : "radiogroup"}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      className={cx("flex flex-wrap items-center gap-2", className)}
    >
      {options.map((option) => {
        const selected = isSelected(option.id);
        const colorIndex = option.colorIndex;
        const selectedTone =
          colorIndex !== undefined
            ? `border-transparent text-on-sub ${subjectBg(colorIndex)}`
            : "border-ink bg-ink text-app";

        return (
          <button
            key={option.id}
            type="button"
            role={isMulti ? undefined : "radio"}
            aria-checked={isMulti ? undefined : selected}
            aria-pressed={isMulti ? selected : undefined}
            disabled={option.disabled}
            onClick={() => handleSelect(option.id)}
            className={cx(
              "inline-flex min-h-11 items-center gap-2 rounded-pill border px-3.5 text-small font-bold transition-colors duration-fast active:scale-96 disabled:pointer-events-none disabled:opacity-45 lg:h-9.5 lg:min-h-0",
              selected ? selectedTone : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
            )}
          >
            {colorIndex !== undefined && !selected ? (
              <span aria-hidden="true" className={cx("size-2 rounded-full", subjectBg(colorIndex))} />
            ) : null}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
