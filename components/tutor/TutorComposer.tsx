"use client";

import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from "react";
import { cx } from "@/components/assignments/classes";
import { ArrowDownIcon, SendIcon, StopIcon } from "./icons";

const MAX_LENGTH = 1000;
const COUNTER_THRESHOLD = 900;
const MAX_LINES = 6;
const FALLBACK_MAX_HEIGHT_PX = 160;

export type TutorComposerProps = {
  value: string;
  onChange: (next: string) => void;
  onSend: () => void;
  onStop: () => void;
  waiting: boolean;
  streaming: boolean;
  disabled: boolean;
  limitMessage: string | null;
  placeholder: string;
  showNewText: boolean;
  onScrollToBottom: () => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
};

export function TutorComposer({
  value,
  onChange,
  onSend,
  onStop,
  waiting,
  streaming,
  disabled,
  limitMessage,
  placeholder,
  showNewText,
  onScrollToBottom,
  textareaRef,
}: TutorComposerProps) {
  const dockRef = useRef<HTMLDivElement>(null);
  const composingRef = useRef(false);

  // Focus on open on desktop only (never pop an onscreen keyboard on phones/tablets).
  useEffect(() => {
    if (disabled) return;
    if (window.matchMedia("(min-width: 768px) and (pointer: fine)").matches) {
      textareaRef.current?.focus({ preventScroll: true });
    }
    // Run once on mount of a fresh chat session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the fixed composer above the phone keyboard using visualViewport (no state updates in effect).
  useEffect(() => {
    const vv = window.visualViewport;
    const dock = dockRef.current;
    if (!vv || !dock) return;

    const update = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
      dock.style.setProperty("--kb-offset", `${kb}px`);
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      dock.style.removeProperty("--kb-offset");
    };
  }, []);

  // Auto-grow up to 6 lines, then scroll inside the textarea.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const styles = window.getComputedStyle(el);
    const lineHeight = Number.parseFloat(styles.lineHeight);
    const padTop = Number.parseFloat(styles.paddingTop);
    const padBottom = Number.parseFloat(styles.paddingBottom);
    const maxPx =
      Number.isFinite(lineHeight) && lineHeight > 0
        ? lineHeight * MAX_LINES + (Number.isFinite(padTop) ? padTop : 0) + (Number.isFinite(padBottom) ? padBottom : 0)
        : FALLBACK_MAX_HEIGHT_PX;
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  }, [value, textareaRef]);

  const busy = waiting || streaming;
  const trimmed = value.trim();
  const canSend = !disabled && !busy && trimmed.length >= 1 && value.length <= MAX_LENGTH;
  const showCounter = value.length >= COUNTER_THRESHOLD;
  const atMax = value.length >= MAX_LENGTH;

  function submit() {
    if (!canSend) return;
    onSend();
    requestAnimationFrame(() => {
      textareaRef.current?.focus({ preventScroll: true });
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.nativeEvent.isComposing || composingRef.current) return;
    e.preventDefault();
    submit();
  }

  return (
    <div
      ref={dockRef}
      className="pointer-events-none fixed inset-x-3 bottom-composer z-30 mx-auto flex max-w-column flex-col items-center gap-2"
    >
      {showNewText ? (
        <button
          type="button"
          onClick={onScrollToBottom}
          className="pointer-events-auto inline-flex h-8.5 items-center gap-1.5 rounded-pill border border-line bg-surface px-3.5 text-hint font-bold text-ink shadow-float transition-transform duration-fast ease-out hover:border-ink active:scale-95"
        >
          <ArrowDownIcon className="size-3.5" />
          <span>New text</span>
        </button>
      ) : null}

      <div className="pointer-events-auto w-full rounded-lg border border-line bg-surface shadow-float transition-colors duration-fast focus-within:border-ink">
        {limitMessage ? (
          <div
            role="status"
            className="flex items-center gap-2 border-b border-line px-4 py-2 text-hint font-semibold text-muted before:size-1.5 before:flex-none before:rounded-full before:bg-late"
          >
            <span>{limitMessage}</span>
          </div>
        ) : null}

        <div className="flex items-end gap-2 p-2 pl-4">
          <label htmlFor="tutor-composer-input" className="sr-only">
            Ask a question about your syllabus
          </label>
          <textarea
            id="tutor-composer-input"
            ref={textareaRef}
            rows={1}
            maxLength={MAX_LENGTH}
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              composingRef.current = true;
            }}
            onCompositionEnd={() => {
              composingRef.current = false;
            }}
            placeholder={placeholder}
            enterKeyHint="send"
            className="max-h-tutor-textarea min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2 text-copy leading-normal text-ink outline-none placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60"
          />

          <div className="flex flex-none items-center gap-2 pb-0.5">
            {showCounter ? (
              <span
                aria-live="polite"
                className={cx(
                  "font-mono text-mono-2xs font-semibold tabular-nums",
                  atMax ? "text-missing" : "text-muted",
                )}
              >
                {`${value.length}/${MAX_LENGTH}`}
              </span>
            ) : null}

            {busy ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-pill bg-ink px-3.5 text-hint font-bold text-app transition-transform duration-fast ease-out active:scale-94"
              >
                <StopIcon className="size-3.5" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!canSend}
                aria-label="Send question"
                className="grid size-10 flex-none place-items-center rounded-full bg-ink text-app transition-transform duration-fast ease-out active:scale-92 disabled:pointer-events-none disabled:opacity-35"
              >
                <SendIcon className="size-4.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
