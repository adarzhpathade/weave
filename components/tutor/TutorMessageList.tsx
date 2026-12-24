"use client";

import Link from "next/link";
import { useState } from "react";
import { cx } from "@/components/assignments/classes";
import { CheckIcon } from "@/components/assignments/icons";
import { MarkdownPreview } from "@/components/notes/markdown";
import { ghostButtonSm, inkButtonSm } from "@/components/notes/styles";
import type { TutorSource, TutorUIMessage } from "@/components/tutor/types";
import {
  extractMessageSources,
  extractMessageSuggestion,
  extractMessageText,
  pickCitedSources,
  step,
} from "./format";
import { CopyIcon } from "./icons";

export const SOURCE_PANEL_ID = "tutor-source-panel";

export function sourceTriggerId(messageId: string, n: number, kind: "inline" | "list"): string {
  return `tutor-src-${messageId}-${kind}-${n}`;
}

export type TutorMessageListProps = {
  messages: TutorUIMessage[];
  waiting: boolean;
  streaming: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  openSourceKey: string | null;
  onOpenSource: (source: TutorSource, key: string, returnFocusId: string) => void;
};

export function TutorMessageList({
  messages,
  waiting,
  streaming,
  errorMessage,
  onRetry,
  openSourceKey,
  onOpenSource,
}: TutorMessageListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopy(messageId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      setTimeout(() => {
        setCopiedId((current) => (current === messageId ? null : current));
      }, 2000);
    } catch {
      // Clipboard unavailable (insecure context or permission denied).
    }
  }

  const lastMessage = messages[messages.length - 1];
  const lastAssistantHasText =
    lastMessage?.role === "assistant" && extractMessageText(lastMessage).length > 0;
  const showWaitingRow = waiting || (streaming && !lastAssistantHasText);

  return (
    <div className="grid gap-6">
      {messages.map((message, index) => {
        const isLast = index === messages.length - 1;
        if (message.role === "user") {
          const text = extractMessageText(message);
          return (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-md rounded-md border border-line bg-surface px-4 py-3 text-copy leading-relaxed break-words whitespace-pre-wrap text-ink sm:max-w-lg">
                {text}
              </div>
            </div>
          );
        }

        if (message.role !== "assistant") return null;

        const text = extractMessageText(message);
        const sources = extractMessageSources(message);
        const suggestion = extractMessageSuggestion(message);
        const isThisStreaming = isLast && (streaming || waiting);

        // If waiting/streaming started an empty assistant message, the waiting indicator below handles it.
        if (isThisStreaming && text.length === 0) {
          return null;
        }

        const isFinished = !isThisStreaming;
        const listedSources = isFinished ? pickCitedSources(text, sources) : [];
        const copied = copiedId === message.id;

        return (
          <article key={message.id} className="grid min-w-0 gap-2.5 border-b border-line pb-6 last:border-b-0">
            <span className="font-mono text-mono tracking-label text-muted uppercase">Weave</span>

            <div className="grid min-w-0 content-start gap-3 text-copy leading-relaxed text-ink">
              <MarkdownPreview
                markdown={text}
                streaming={isThisStreaming}
                renderCitation={(n) => {
                  const source = sources.find((s) => s.n === n);
                  if (!source) return `[${n}]`;
                  const key = `${message.id}:${n}`;
                  const triggerId = sourceTriggerId(message.id, n, "inline");
                  return (
                    <button
                      type="button"
                      id={triggerId}
                      data-panel-trigger
                      aria-expanded={openSourceKey === key}
                      aria-controls={SOURCE_PANEL_ID}
                      aria-label={`Source ${n}: ${source.title}${source.page !== null ? `, page ${source.page}` : ""}`}
                      onClick={() => onOpenSource(source, key, triggerId)}
                      className={cx(
                        "mx-0.5 inline-flex size-5 items-center justify-center rounded-full border align-baseline font-mono text-mono-2xs font-bold transition-colors duration-fast active:scale-95",
                        openSourceKey === key
                          ? "border-ink bg-ink text-app"
                          : "border-line bg-surface text-ink hover:border-ink",
                      )}
                    >
                      {n}
                    </button>
                  );
                }}
              />
            </div>

            {isFinished && suggestion ? (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-3">
                <div className="grid min-w-0 gap-0.5">
                  <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
                    {`${suggestion.subjectShortName} · ${suggestion.unitTitle}`}
                  </span>
                  <p className="text-small font-bold text-ink">
                    {`Closest topic: ${suggestion.topicTitle}`}
                  </p>
                </div>
                <Link
                  href={`/notes/new?topic=${encodeURIComponent(suggestion.topicId)}`}
                  className={ghostButtonSm}
                >
                  Write a note
                </Link>
              </div>
            ) : null}

            {listedSources.length > 0 ? (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                <span className="mr-1 font-mono text-mono-xs tracking-label text-muted uppercase">Sources</span>
                {listedSources.map((src) => {
                  const key = `${message.id}:${src.n}`;
                  const triggerId = sourceTriggerId(message.id, src.n, "list");
                  const isOpen = openSourceKey === key;
                  return (
                    <button
                      key={`${src.kind}-${src.id}-${src.n}`}
                      type="button"
                      id={triggerId}
                      data-panel-trigger
                      aria-expanded={isOpen}
                      aria-controls={SOURCE_PANEL_ID}
                      onClick={() => onOpenSource(src, key, triggerId)}
                      className={cx(
                        "inline-flex max-w-full items-center gap-1.5 rounded-pill border px-2.5 py-1 text-hint font-semibold transition-colors duration-fast active:scale-96",
                        isOpen
                          ? "border-ink bg-surface text-ink"
                          : "border-line bg-surface text-ink hover:border-ink",
                      )}
                    >
                      <span className="grid size-4 flex-none place-items-center rounded-full bg-app font-mono text-mono-2xs font-bold text-ink">
                        {src.n}
                      </span>
                      <span className="truncate">{src.title}</span>
                      {src.page !== null ? (
                        <span className="flex-none font-mono text-mono-2xs text-muted">{`p.${src.page}`}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {isFinished && text.trim().length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy(message.id, text)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-line bg-transparent px-3 text-hint font-bold text-muted transition-colors duration-fast hover:border-ink hover:text-ink active:scale-95"
                >
                  {copied ? <CheckIcon className="size-3.5 text-ink" /> : <CopyIcon className="size-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            ) : null}
          </article>
        );
      })}

      {showWaitingRow ? (
        <div role="status" className="grid gap-2">
          <span className="font-mono text-mono tracking-label text-muted uppercase">Weave</span>
          <div className="flex items-center gap-2.5 text-small text-muted">
            <span aria-hidden="true" className="inline-flex items-center gap-1">
              <span style={step(0)} className="size-1.5 rounded-full bg-muted animate-tutor-dot" />
              <span style={step(1)} className="size-1.5 rounded-full bg-muted animate-tutor-dot" />
              <span style={step(2)} className="size-1.5 rounded-full bg-muted animate-tutor-dot" />
            </span>
            <span>Looking through your material…</span>
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <div role="alert" className="grid justify-items-start gap-2.5 rounded-md border border-missing bg-surface p-4">
          <b className="flex items-center gap-2 text-small font-bold text-ink before:size-2 before:flex-none before:rounded-full before:bg-missing">
            Couldn&apos;t get an answer
          </b>
          <p className="text-small text-muted">{errorMessage}</p>
          <button type="button" onClick={onRetry} className={inkButtonSm}>
            Try again
          </button>
        </div>
      ) : null}
    </div>
  );
}
