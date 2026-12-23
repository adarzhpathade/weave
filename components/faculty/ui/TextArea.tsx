import type { ComponentProps } from "react";
import { cx } from "@/components/assignments/classes";

export type TextAreaProps = ComponentProps<"textarea"> & {
  /** Visual surface tone matching `Input` ("default" on app paper, "night" on dark heroes). */
  tone?: "default" | "night";
};

const TONE_CLASS: Record<NonNullable<TextAreaProps["tone"]>, string> = {
  default: "border-line bg-app text-ink placeholder:text-muted focus:border-ink",
  night:
    "border-night-line bg-transparent text-on-night placeholder:text-on-night placeholder:opacity-40 focus:border-lime focus-visible:outline-offset-2",
};

/**
 * Multi-line text input styled identically to `components/ui/input.tsx` (1.5px stroke,
 * `rounded-sm`, invalid red border via `aria-invalid`).
 */
export function TextArea({ tone = "default", className, ...props }: TextAreaProps) {
  return (
    <textarea
      className={cx(
        "min-h-textarea w-full resize-y rounded-sm stroke-field px-4 py-3 text-body transition-colors duration-fast outline-none aria-invalid:border-missing",
        TONE_CLASS[tone],
        className,
      )}
      {...props}
    />
  );
}
