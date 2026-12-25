import type { LinkTarget } from "@/components/notes/types";
import {
  listOfflineNotes,
  putOfflineNote,
  removeOfflineNote,
  type OfflineNoteEntry,
} from "./idb";

export type SyncSaveInput = {
  id: string;
  isNew: boolean;
  title: string;
  contentMd: string;
  pendingLinks: LinkTarget[];
  baseUpdatedAt: string | null;
};

export type SyncSaveResult =
  | {
      ok: true;
      data: {
        id: string;
        updatedAt: string;
        conflictCopy?: { id: string; title: string };
      };
    }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        retryAfterSeconds?: number;
      };
    };

export type SyncQueueDeps = {
  listEntries: (studentId: string) => Promise<OfflineNoteEntry[]>;
  removeEntry: (key: string) => Promise<void>;
  updateEntry: (entry: OfflineNoteEntry) => Promise<void>;
  saveNote: (input: SyncSaveInput) => Promise<SyncSaveResult>;
  isOnline: () => boolean;
  onSynced?: (
    entry: OfflineNoteEntry,
    result: { id: string; updatedAt: string },
  ) => void;
  onConflictCopy?: (info: {
    originalNoteId: string;
    copyId: string;
    copyTitle: string;
  }) => void;
};

export type SyncQueueSummary = {
  synced: number;
  remaining: number;
  stoppedOnError: boolean;
  conflicts: Array<{ originalNoteId: string; copyId: string; copyTitle: string }>;
};

const RETRYABLE_ERROR_CODES = new Set(["NETWORK", "network", "RATE_LIMITED", "SAVE_FAILED"]);

/**
 * Replays queued offline note edits sequentially (oldest first).
 * Stops on offline / network / rate-limit errors and never deletes an entry on failure.
 */
export async function syncOfflineQueue(
  studentId: string,
  deps: SyncQueueDeps,
): Promise<SyncQueueSummary> {
  if (!studentId || !deps.isOnline()) {
    const current = studentId ? await deps.listEntries(studentId) : [];
    return {
      synced: 0,
      remaining: current.length,
      stoppedOnError: false,
      conflicts: [],
    };
  }

  const entries = [...(await deps.listEntries(studentId))].sort(
    (a, b) => a.queuedAt - b.queuedAt,
  );
  let synced = 0;
  let stoppedOnError = false;
  const conflicts: SyncQueueSummary["conflicts"] = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i]!;
    if (!deps.isOnline()) {
      stoppedOnError = true;
      break;
    }

    let result: SyncSaveResult;
    try {
      result = await deps.saveNote({
        id: entry.noteId,
        isNew: entry.isNew,
        title: entry.title,
        contentMd: entry.contentMd,
        pendingLinks: entry.isNew ? entry.pendingLinks : [],
        baseUpdatedAt: entry.baseUpdatedAt,
      });
    } catch {
      stoppedOnError = true;
      break;
    }

    if (result.ok) {
      await deps.removeEntry(entry.key);
      synced += 1;
      deps.onSynced?.(entry, result.data);
      if (result.data.conflictCopy) {
        const conflict = {
          originalNoteId: result.data.id,
          copyId: result.data.conflictCopy.id,
          copyTitle: result.data.conflictCopy.title,
        };
        conflicts.push(conflict);
        deps.onConflictCopy?.(conflict);
      }
      continue;
    }

    const code = result.error.code;
    await deps.updateEntry({
      ...entry,
      lastError: result.error.message,
    });

    // Stop on network, rate-limit, server, or auth errors so no subsequent edits race or get lost.
    if (RETRYABLE_ERROR_CODES.has(code) || code === "UNAUTHORIZED") {
      stoppedOnError = true;
      break;
    }

    stoppedOnError = true;
    break;
  }

  const remaining = (await deps.listEntries(studentId)).length;
  return { synced, remaining, stoppedOnError, conflicts };
}

export const NOTE_SYNCED_EVENT = "weave:note-synced";
export const NOTE_CONFLICT_EVENT = "weave:note-conflict";

let activeSyncPromise: Promise<SyncQueueSummary> | null = null;

/**
 * Serialized browser sync runner backed by IndexedDB. Prevents concurrent
 * replays when `online`, `visibilitychange`, and startup fire close together.
 */
export function runOfflineNoteSync(
  studentId: string,
  saveNote: (input: SyncSaveInput) => Promise<SyncSaveResult>,
): Promise<SyncQueueSummary> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = syncOfflineQueue(studentId, {
    listEntries: (id) => listOfflineNotes(id),
    removeEntry: (key) => removeOfflineNote(key),
    updateEntry: async (entry) => {
      await putOfflineNote(entry);
    },
    saveNote,
    isOnline: () => (typeof navigator === "undefined" ? true : navigator.onLine),
    onSynced: (entry, data) => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(NOTE_SYNCED_EVENT, {
            detail: { noteId: entry.noteId, serverId: data.id, updatedAt: data.updatedAt },
          }),
        );
      }
    },
    onConflictCopy: (conflict) => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(NOTE_CONFLICT_EVENT, { detail: conflict }));
      }
    },
  }).finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}
