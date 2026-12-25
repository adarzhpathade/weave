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
};

const DB_NAME = "weave-offline";
const DB_VERSION = 1;
const STORE_NAME = "noteQueue";
const STUDENT_INDEX = "byStudent";

export function offlineEntryKey(studentId: string, noteId: string): string {
  return `${studentId}:${noteId}`;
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
  entry: Omit<OfflineNoteEntry, "key"> & { key?: string },
): Promise<OfflineNoteEntry> {
  if (!hasIndexedDb()) {
    throw new Error("IndexedDB is not available.");
  }
  const full: OfflineNoteEntry = {
    ...entry,
    key: entry.key ?? offlineEntryKey(entry.studentId, entry.noteId),
  };
  await runTx("readwrite", (store) => store.put(full));
  return full;
}

export async function getOfflineNote(
  studentId: string,
  noteId: string,
): Promise<OfflineNoteEntry | null> {
  if (!hasIndexedDb()) return null;
  try {
    const key = offlineEntryKey(studentId, noteId);
    const result = await runTx<OfflineNoteEntry | undefined>("readonly", (store) =>
      store.get(key),
    );
    return result ?? null;
  } catch {
    return null;
  }
}

export async function removeOfflineNote(key: string): Promise<void> {
  if (!hasIndexedDb()) return;
  await runTx("readwrite", (store) => store.delete(key));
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
    return (rows ?? []).sort((a, b) => a.queuedAt - b.queuedAt);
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
