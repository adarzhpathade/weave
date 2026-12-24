"use client";

import Link from "next/link";
import { useState } from "react";
import { cx } from "@/components/assignments/classes";
import { ConfirmDialog } from "@/components/faculty/ui/ConfirmDialog";
import { SidePanel } from "@/components/faculty/ui/SidePanel";
import { inkButtonSm } from "@/components/notes/styles";
import { subjectBg } from "@/components/subjects/format";
import type { TutorConversationRow, TutorSource, TutorSubject } from "@/components/tutor/types";
import { Button } from "@/components/ui/button";
import { ArrowIcon, PlusIcon } from "@/components/ui/icons";
import { deleteConversation } from "@/lib/actions/tutor";
import { formatChatAge } from "./format";
import { ExternalIcon, TrashIcon } from "./icons";
import { SOURCE_PANEL_ID } from "./TutorMessageList";

export const HISTORY_PANEL_ID = "tutor-history-panel";

export type SourceSidePanelProps = {
  open: boolean;
  source: TutorSource | null;
  contentKey: string;
  returnFocusId?: string;
  onClose: () => void;
};

export function SourceSidePanel({
  open,
  source,
  contentKey,
  returnFocusId,
  onClose,
}: SourceSidePanelProps) {
  const eyebrowText = source
    ? `${source.kind === "material" ? "PDF material" : "Your note"}${source.page !== null ? ` · Page ${source.page}` : ""}`
    : "";

  return (
    <SidePanel
      id={SOURCE_PANEL_ID}
      open={open && source !== null}
      onClose={onClose}
      label={source ? `Source ${source.n}: ${source.title}` : "Source"}
      eyebrow={
        eyebrowText ? (
          <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
            {eyebrowText}
          </span>
        ) : undefined
      }
      title={source?.title ?? "Source"}
      contentKey={contentKey}
      returnFocusId={returnFocusId}
      footer={
        source ? (
          source.kind === "material" ? (
            <a
              href={source.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`${inkButtonSm} w-full`}
            >
              <span>Open PDF</span>
              <ExternalIcon className="size-3.5" />
            </a>
          ) : (
            <Link href={source.href} className={`${inkButtonSm} w-full`}>
              <span>Open note</span>
              <ArrowIcon className="size-3.5" />
            </Link>
          )
        ) : undefined
      }
    >
      {source ? (
        <div className="grid gap-2.5">
          <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
            {`Passage · [${source.n}]`}
          </span>
          <p className="text-copy leading-relaxed break-words whitespace-pre-wrap text-ink">
            {source.excerpt}
          </p>
        </div>
      ) : null}
    </SidePanel>
  );
}

export type HistorySidePanelProps = {
  open: boolean;
  conversations: TutorConversationRow[];
  currentConversationId: string | null;
  subjects: TutorSubject[];
  now: string;
  returnFocusId?: string;
  onClose: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeletedConversation: (id: string) => void;
  onUnauthorized: () => void;
};

export function HistorySidePanel({
  open,
  conversations,
  currentConversationId,
  subjects,
  now,
  returnFocusId,
  onClose,
  onSelectConversation,
  onNewChat,
  onDeletedConversation,
  onUnauthorized,
}: HistorySidePanelProps) {
  const [deleteTarget, setDeleteTarget] = useState<TutorConversationRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const nowDate = new Date(now);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const result = await deleteConversation({ id: deleteTarget.id });
      if (!result.ok) {
        if (result.error.code === "UNAUTHORIZED") {
          setDeleteTarget(null);
          onClose();
          onUnauthorized();
          return;
        }
        setDeleteError(result.error.message);
        return;
      }

      const deletedId = deleteTarget.id;
      setDeleteTarget(null);
      setDeleteError(null);
      onDeletedConversation(deletedId);
    } catch {
      setDeleteError("Couldn't delete this chat right now. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <SidePanel
        id={HISTORY_PANEL_ID}
        open={open}
        onClose={onClose}
        label="Past chats"
        eyebrow={
          <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
            {conversations.length === 1 ? "1 saved chat" : `${conversations.length} saved chats`}
          </span>
        }
        title="Past chats"
        contentKey="tutor-history"
        returnFocusId={returnFocusId}
        footer={
          <Button
            variant="ink"
            size="wide"
            onClick={() => {
              onClose();
              onNewChat();
            }}
          >
            <PlusIcon className="size-4" />
            <span>New chat</span>
          </Button>
        }
      >
        {conversations.length === 0 ? (
          <div className="grid gap-1.5 py-4">
            <p className="text-row font-bold text-ink">No past chats yet.</p>
            <p className="text-small text-muted">
              Questions you ask appear here so you can return to them anytime.
            </p>
          </div>
        ) : (
          <ul className="grid divide-y divide-line">
            {conversations.map((row) => {
              const isCurrent = row.id === currentConversationId;
              const subject = row.subjectId ? subjectById.get(row.subjectId) : undefined;
              const age = formatChatAge(new Date(row.updatedAt), nowDate);

              return (
                <li key={row.id} className="flex items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onSelectConversation(row.id)}
                    aria-current={isCurrent ? "page" : undefined}
                    className="grid min-w-0 flex-1 gap-1 rounded-xs py-1 text-left transition-colors duration-fast hover:text-muted"
                  >
                    <span className="flex items-center gap-2 font-mono text-mono-2xs tracking-status text-muted uppercase">
                      {isCurrent ? (
                        <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                          <span aria-hidden="true" className="size-1.5 rounded-full bg-lime" />
                          Current
                        </span>
                      ) : null}
                      {subject ? (
                        <span className="inline-flex items-center gap-1">
                          <span aria-hidden="true" className={cx("size-1.5 rounded-full", subjectBg(subject.colorIndex))} />
                          <span>{subject.shortName}</span>
                        </span>
                      ) : (
                        <span>All</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{age}</span>
                    </span>
                    <span className={cx("truncate text-row", isCurrent ? "font-extrabold text-ink" : "font-semibold text-ink")}>
                      {row.title.trim() || "Untitled chat"}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete chat: ${row.title.trim() || "Untitled chat"}`}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(row);
                    }}
                    className="grid size-9 flex-none place-items-center rounded-full border border-transparent text-muted transition-colors duration-fast hover:border-line hover:bg-app hover:text-missing active:scale-92"
                  >
                    <TrashIcon className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </SidePanel>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this chat?"
        body="Its messages disappear permanently. Your notes are not affected."
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (deleting) return;
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      />
    </>
  );
}
