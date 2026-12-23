"use client";

import { useRef, type KeyboardEvent } from "react";
import { cx } from "@/components/assignments/classes";
import type { MarkStatus } from "@/components/faculty/types";

export type StatusPickerProps = {
  /** Currently selected status, or `null` when unmarked. */
  value: MarkStatus | null;
  /** Called with the chosen status, or `null` when the already-selected option is pressed again. */
  onChange: (value: MarkStatus | null) => void;
  /** Student or item name used for the accessible radiogroup label. */
  name: string;
  /** Uses short labels ("In", "Late", "No") and a narrower desktop track for tight layouts. */
  compact?: boolean;
  disabled?: boolean;
  className?: string;
};

type PickerOption = {
  id: MarkStatus;
  label: string;
  short: string;
  activeClass: string;
};

const OPTIONS: readonly PickerOption[] = [
  { id: "submitted", label: "Submitted", short: "In", activeClass: "bg-lime text-on-status" },
  { id: "late", label: "Late", short: "Late", activeClass: "bg-late text-on-status" },
  { id: "not_submitted", label: "Not submitted", short: "No", activeClass: "bg-missing text-on-status" },
];

/**
 * Three-way marking control (Submitted / Late / Not submitted) in a single pill track.
 * Fixed desktop width aligns columns of 30+ pickers cleanly; equal 44px segments on phones.
 * Pressing the active segment clears it to `null`. Arrow keys move focus, Space selects.
 */
export function StatusPicker({
  value,
  onChange,
  name,
  compact = false,
  disabled = false,
  className,
}: StatusPickerProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = value !== null ? OPTIONS.findIndex((option) => option.id === value) : -1;
  const tabStopIndex = activeIndex >= 0 ? activeIndex : 0;

  function toggle(status: MarkStatus) {
    if (disabled) return;
    onChange(value === status ? null : status);
  }

  function focusIndex(index: number) {
    const wrapped = (index + OPTIONS.length) % OPTIONS.length;
    buttonRefs.current[wrapped]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number, status: MarkStatus) {
    if (disabled) return;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      focusIndex(index + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusIndex(OPTIONS.length - 1);
    } else if (event.key === " ") {
      event.preventDefault();
      toggle(status);
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={`Mark status for ${name}`}
      aria-disabled={disabled || undefined}
      className={cx(
        "inline-grid w-full grid-cols-3 gap-0.5 rounded-pill border border-line bg-surface p-0.75 sm:h-9",
        compact ? "sm:w-status-picker-compact" : "sm:w-status-picker sm:grid-cols-status-picker",
        disabled && "opacity-50",
        className,
      )}
    >
      {OPTIONS.map((option, index) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            tabIndex={index === tabStopIndex ? 0 : -1}
            disabled={disabled}
            onClick={() => toggle(option.id)}
            onKeyDown={(event) => handleKeyDown(event, index, option.id)}
            className={cx(
              "relative inline-flex h-11 min-w-0 items-center justify-center rounded-pill px-2 text-hint whitespace-nowrap select-none transition-colors duration-fast active:scale-95 focus-visible:z-20 sm:h-full",
              selected ? "font-extrabold text-on-status" : "font-semibold text-muted hover:text-ink",
            )}
          >
            {selected ? (
              <span
                aria-hidden="true"
                className={cx("pointer-events-none absolute inset-0 animate-pop rounded-pill", option.activeClass)}
              />
            ) : null}
            {compact ? (
              <span className="relative z-10 truncate">{option.short}</span>
            ) : (
              <>
                <span className="relative z-10 truncate sm:hidden">{option.short}</span>
                <span className="relative z-10 hidden truncate sm:inline">{option.label}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
