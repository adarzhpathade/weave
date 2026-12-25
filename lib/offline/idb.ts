import type { LinkTarget } from "@/components/notes/types";

export type OfflineNoteEntry = {
  key: string; // `${studentId}:${noteId}`
  studentId: string;
  noteId: string;
  isNew: boolean;
  title: string;
  contentMd: string;
  baseUpdatedAt: string | null;
  pendingLinks: LinkTarget[];
  queuedAt: number;
  lastError: string | null;
  revision: string;
};

const DB_NAME = "weave-offline";
const DB_VERSION = 1;
const STORE_NAME = "noteQueue";
const STUDENT_INDEX = "byStudent";

export function offlineEntryKey(studentId: string, noteId: string): string {
  return `${studentId}:${noteId}`;
}

export function newOfflineRevision(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error("IndexedDB is not available."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
        store.createIndex(STUDENT_INDEX, "studentId", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

function runTx<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openOfflineDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const request = fn(store);

        let result: T;
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => {
          reject(request.error ?? new Error("IndexedDB request failed."));
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction failed."));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction aborted."));
        };
      }),
  );
}

export async function putOfflineNote(
  entry: Omit<OfflineNoteEntry, "key" | "revision"> & { key?: string; revision?: string },
): Promise<OfflineNoteEntry> {
  if (!hasIndexedDb()) {
    throw new Error("IndexedDB is not available.");
  }
  const full: OfflineNoteEntry = {
    ...entry,
    key: entry.key ?? offlineEntryKey(entry.studentId, entry.noteId),
    revision: newOfflineRevision(),
  };
  await runTx("readwrite", (store) => store.put(full));
  return full;
}

export async function getOfflineNoteByKey(key: string): Promise<OfflineNoteEntry | null> {
  if (!hasIndexedDb()) return null;
  try {
    const result = await runTx<OfflineNoteEntry | undefined>("readonly", (store) =>
      store.get(key),
    );
    return result ? { ...result, revision: result.revision ?? "" } : null;
  } catch {
    return null;
  }
}

export async function getOfflineNote(
  studentId: string,
  noteId: string,
): Promise<OfflineNoteEntry | null> {
  return getOfflineNoteByKey(offlineEntryKey(studentId, noteId));
}

export async function removeOfflineNote(key: string): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx("readwrite", (store) => store.delete(key));
}

/**
 * Finalizes a synced offline note in one readwrite transaction:
 * deletes it only when its revision still matches what was sent; otherwise keeps
 * the newer local text and updates `baseUpdatedAt` and `isNew`.
 */
export async function completeSyncedOfflineNote(
  key: string,
  expectedRevision: string,
  updatedAt: string,
): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(key);

    getReq.onsuccess = () => {
      const current = getReq.result as OfflineNoteEntry | undefined;
      if (!current) return;
      const currentRevision = current.revision ?? "";
      if (currentRevision === expectedRevision) {
        store.delete(key);
      } else {
        store.put({
          ...current,
          baseUpdatedAt: updatedAt,
          isNew: false,
        });
      }
    };
    getReq.onerror = () => {
      reject(getReq.error ?? new Error("Failed to read offline note."));
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to finalize offline note."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Offline note transaction aborted."));
    };
  });
}

/**
 * Updates only `lastError` in one readwrite transaction when the entry's
 * revision is still unchanged, so newer edits are never overwritten.
 */
export async function setOfflineNoteError(
  key: string,
  expectedRevision: string,
  lastError: string | null,
): Promise<void> {
  if (!hasIndexedDb()) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(key);

    getReq.onsuccess = () => {
      const current = getReq.result as OfflineNoteEntry | undefined;
      if (!current) return;
      const currentRevision = current.revision ?? "";
      if (currentRevision !== expectedRevision) return;
      store.put({
        ...current,
        lastError,
      });
    };
    getReq.onerror = () => {
      reject(getReq.error ?? new Error("Failed to read offline note."));
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to update offline note error."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Offline note transaction aborted."));
    };
  });
}

export async function listOfflineNotes(studentId?: string): Promise<OfflineNoteEntry[]> {
  if (!hasIndexedDb()) return [];
  try {
    const rows = await runTx<OfflineNoteEntry[]>("readonly", (store) => {
      if (studentId) {
        return store.index(STUDENT_INDEX).getAll(studentId);
      }
      return store.getAll();
    });
    return (rows ?? [])
      .map((row) => ({ ...row, revision: row.revision ?? "" }))
      .sort((a, b) => a.queuedAt - b.queuedAt);
  } catch {
    return [];
  }
}

export async function countUnsyncedNotes(studentId?: string): Promise<number> {
  const entries = await listOfflineNotes(studentId);
  return entries.length;
}

export async function clearOfflineQueue(studentId?: string): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    if (!studentId) {
      await runTx("readwrite", (store) => store.clear());
      return;
    }
    const entries = await listOfflineNotes(studentId);
    if (entries.length === 0) return;
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      for (const entry of entries) {
        store.delete(entry.key);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error("Failed to clear offline queue."));
      };
    });
  } catch (error) {
    console.error("clearOfflineQueue failed:", error);
  }
}
