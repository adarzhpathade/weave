import type { LinkTarget } from "@/components/notes/types";
import { buildConflictCopyTitle } from "@/lib/actions/notesHelpers";
import {
  completeSyncedOfflineNote,
  getOfflineNoteByKey,
  listOfflineNotes,
  setOfflineNoteError,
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
        conflictCopy?: { id: string; title: string; updatedAt: string };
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

export type ConflictInfo = {
  originalNoteId: string;
  /** True when the original was deleted on another device, so there is nothing to link back to. */
  originalDeleted: boolean;
  copyId: string;
  copyTitle: string;
  copyUpdatedAt: string;
};

export type SyncQueueDeps = {
  listEntries: (studentId: string) => Promise<OfflineNoteEntry[]>;
  getEntry: (key: string) => Promise<OfflineNoteEntry | null>;
  completeEntry: (key: string, expectedRevision: string, updatedAt: string) => Promise<void>;
  setEntryError: (key: string, expectedRevision: string, lastError: string | null) => Promise<void>;
  saveNote: (input: SyncSaveInput) => Promise<SyncSaveResult>;
  isOnline: () => boolean;
  withLock?: <T>(noteId: string, fn: () => Promise<T>) => Promise<T>;
  createId?: () => string;
  onSynced?: (
    entry: OfflineNoteEntry,
    result: { id: string; updatedAt: string },
  ) => void;
  onConflictCopy?: (info: ConflictInfo) => void;
  onEntryError?: (entry: OfflineNoteEntry, message: string) => void;
};

export type SyncQueueSummary = {
  synced: number;
  remaining: number;
  stoppedOnError: boolean;
  conflicts: ConflictInfo[];
};

const STOP_ERROR_CODES = new Set([
  "NETWORK",
  "network",
  "RATE_LIMITED",
  "UNAUTHORIZED",
  "SAVE_FAILED",
]);

const inProcessNoteLocks = new Map<string, Promise<unknown>>();

function defaultCreateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Serializes note saves and offline sync per `noteId` across tabs (Web Locks API)
 * and within the current module when `navigator.locks` is unavailable.
 */
export async function withNoteLock<T>(noteId: string, fn: () => Promise<T>): Promise<T> {
  if (
    typeof navigator !== "undefined" &&
    navigator.locks &&
    typeof navigator.locks.request === "function"
  ) {
    return navigator.locks.request(`weave-note-${noteId}`, async () => fn());
  }

  const prev = inProcessNoteLocks.get(noteId) ?? Promise.resolve();
  const next = prev.then(
    () => fn(),
    () => fn(),
  );
  const tracked = next.then(
    () => undefined,
    () => undefined,
  );
  inProcessNoteLocks.set(noteId, tracked);
  try {
    return await next;
  } finally {
    if (inProcessNoteLocks.get(noteId) === tracked) {
      inProcessNoteLocks.delete(noteId);
    }
  }
}

/**
 * Replays queued offline note edits sequentially (oldest first).
 * Stops on network / rate-limit / auth / save errors and skips deleted entries
 * or handles bad entries without blocking later notes.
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
  const runWithLock = deps.withLock ?? withNoteLock;
  const createId = deps.createId ?? defaultCreateId;

  for (let i = 0; i < entries.length; i += 1) {
    const initialEntry = entries[i]!;
    if (!deps.isOnline()) {
      stoppedOnError = true;
      break;
    }

    const shouldStop = await runWithLock(initialEntry.noteId, async (): Promise<boolean> => {
      const entry = await deps.getEntry(initialEntry.key);
      if (!entry) {
        return false;
      }
      if (!deps.isOnline()) {
        return true;
      }

      const send = async (input: SyncSaveInput): Promise<SyncSaveResult | null> => {
        try {
          return await deps.saveNote(input);
        } catch {
          return null;
        }
      };

      const initialResult = await send({
        id: entry.noteId,
        isNew: entry.isNew,
        title: entry.title,
        contentMd: entry.contentMd,
        pendingLinks: entry.isNew ? entry.pendingLinks : [],
        baseUpdatedAt: entry.baseUpdatedAt,
      });

      if (!initialResult) {
        return true;
      }

      let finalResult: SyncSaveResult = initialResult;

      // Deleted on another device -> save once as a new conflict copy.
      if (!finalResult.ok && finalResult.error.code === "NOT_FOUND" && !entry.isNew) {
        const copyId = createId();
        const copyTitle = buildConflictCopyTitle(entry.title);
        const copyResult = await send({
          id: copyId,
          isNew: true,
          title: copyTitle,
          contentMd: entry.contentMd,
          pendingLinks: [],
          baseUpdatedAt: null,
        });

        if (!copyResult) {
          return true;
        }

        if (copyResult.ok) {
          await deps.completeEntry(entry.key, entry.revision, copyResult.data.updatedAt);
          synced += 1;
          const conflict = {
            originalNoteId: entry.noteId,
            originalDeleted: true,
            copyId: copyResult.data.id,
            copyTitle,
            copyUpdatedAt: copyResult.data.updatedAt,
          };
          conflicts.push(conflict);
          deps.onConflictCopy?.(conflict);
          return false;
        }

        finalResult = copyResult;
      } else if (
        !finalResult.ok &&
        entry.isNew &&
        entry.pendingLinks.length > 0 &&
        (finalResult.error.code === "NOT_FOUND" || finalResult.error.code === "FORBIDDEN")
      ) {
        // New note rejected because of its links -> retry once without pendingLinks.
        const retryResult = await send({
          id: entry.noteId,
          isNew: true,
          title: entry.title,
          contentMd: entry.contentMd,
          pendingLinks: [],
          baseUpdatedAt: entry.baseUpdatedAt,
        });

        if (!retryResult) {
          return true;
        }
        finalResult = retryResult;
      }

      if (finalResult.ok) {
        // After a conflict, text typed meanwhile keeps its old base: sending it later makes
        // another copy instead of overwriting the newer server version.
        const nextBase =
          finalResult.data.conflictCopy && entry.baseUpdatedAt
            ? entry.baseUpdatedAt
            : finalResult.data.updatedAt;
        await deps.completeEntry(entry.key, entry.revision, nextBase);
        synced += 1;
        deps.onSynced?.(entry, finalResult.data);
        if (finalResult.data.conflictCopy) {
          const conflict = {
            originalNoteId: finalResult.data.id,
            originalDeleted: false,
            copyId: finalResult.data.conflictCopy.id,
            copyTitle: finalResult.data.conflictCopy.title,
            copyUpdatedAt: finalResult.data.conflictCopy.updatedAt,
          };
          conflicts.push(conflict);
          deps.onConflictCopy?.(conflict);
        }
        return false;
      }

      await deps.setEntryError(entry.key, entry.revision, finalResult.error.message);
      deps.onEntryError?.(entry, finalResult.error.message);

      if (STOP_ERROR_CODES.has(finalResult.error.code)) {
        return true;
      }

      // Non-retryable error on this entry: keep it with lastError and move on to the next entry.
      return false;
    });

    if (shouldStop) {
      stoppedOnError = true;
      break;
    }
  }

  const remaining = (await deps.listEntries(studentId)).length;
  return { synced, remaining, stoppedOnError, conflicts };
}

export const NOTE_SYNCED_EVENT = "weave:note-synced";
export const NOTE_CONFLICT_EVENT = "weave:note-conflict";
export const NOTE_QUEUE_ERROR_EVENT = "weave:note-queue-error";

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
    getEntry: (key) => getOfflineNoteByKey(key),
    completeEntry: (key, expectedRevision, updatedAt) =>
      completeSyncedOfflineNote(key, expectedRevision, updatedAt),
    setEntryError: (key, expectedRevision, lastError) =>
      setOfflineNoteError(key, expectedRevision, lastError),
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
    onEntryError: (entry, message) => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(NOTE_QUEUE_ERROR_EVENT, {
            detail: { noteId: entry.noteId, message },
          }),
        );
      }
    },
  }).finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}
