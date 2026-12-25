import { describe, expect, it, vi } from "vitest";
import type { OfflineNoteEntry } from "./idb";
import { syncOfflineQueue, type SyncQueueDeps } from "./sync";

function makeEntry(overrides: Partial<OfflineNoteEntry> = {}): OfflineNoteEntry {
  const noteId = overrides.noteId ?? "11111111-1111-4111-8111-111111111111";
  const studentId = overrides.studentId ?? "student-1";
  return {
    key: `${studentId}:${noteId}`,
    studentId,
    noteId,
    isNew: false,
    title: "Draft title",
    contentMd: "Draft body",
    baseUpdatedAt: "2026-12-25T10:00:00.000Z",
    pendingLinks: [],
    queuedAt: 1000,
    lastError: null,
    ...overrides,
  };
}

function makeMemoryDeps(
  initial: OfflineNoteEntry[],
  saveNote: SyncQueueDeps["saveNote"],
  online = true,
) {
  let store = [...initial];
  const removed: string[] = [];
  const updated: OfflineNoteEntry[] = [];
  const synced: string[] = [];
  const conflicts: Array<{ originalNoteId: string; copyId: string; copyTitle: string }> = [];

  const deps: SyncQueueDeps = {
    listEntries: async (studentId) => store.filter((e) => e.studentId === studentId),
    removeEntry: async (key) => {
      removed.push(key);
      store = store.filter((e) => e.key !== key);
    },
    updateEntry: async (entry) => {
      updated.push(entry);
      store = store.map((e) => (e.key === entry.key ? entry : e));
    },
    saveNote,
    isOnline: () => online,
    onSynced: (entry) => synced.push(entry.noteId),
    onConflictCopy: (info) => conflicts.push(info),
  };

  return { deps, getStore: () => store, removed, updated, synced, conflicts };
}

describe("syncOfflineQueue", () => {
  it("replays entries sequentially in queuedAt order", async () => {
    const order: string[] = [];
    const e2 = makeEntry({
      noteId: "22222222-2222-4222-8222-222222222222",
      queuedAt: 2000,
      isNew: true,
      baseUpdatedAt: null,
    });
    const e1 = makeEntry({
      noteId: "11111111-1111-4111-8111-111111111111",
      queuedAt: 1000,
    });

    const { deps, getStore, synced } = makeMemoryDeps([e2, e1], async (input) => {
      order.push(input.id);
      return {
        ok: true,
        data: { id: input.id, updatedAt: "2026-12-25T10:05:00.000Z" },
      };
    });

    const summary = await syncOfflineQueue("student-1", deps);

    expect(order).toEqual([e1.noteId, e2.noteId]);
    expect(synced).toEqual([e1.noteId, e2.noteId]);
    expect(summary).toEqual({
      synced: 2,
      remaining: 0,
      stoppedOnError: false,
      conflicts: [],
    });
    expect(getStore()).toEqual([]);
  });

  it("stops on network failure and never drops queued entries", async () => {
    const e1 = makeEntry({ noteId: "note-1", queuedAt: 1000 });
    const e2 = makeEntry({ noteId: "note-2", queuedAt: 2000 });
    const saveNote = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        data: { id: "note-1", updatedAt: "2026-12-25T10:05:00.000Z" },
      })
      .mockRejectedValueOnce(new Error("Network offline"));

    const { deps, getStore } = makeMemoryDeps([e1, e2], saveNote);
    const summary = await syncOfflineQueue("student-1", deps);

    expect(summary).toEqual({
      synced: 1,
      remaining: 1,
      stoppedOnError: true,
      conflicts: [],
    });
    expect(getStore()).toHaveLength(1);
    expect(getStore()[0]?.noteId).toBe("note-2");
  });

  it("stops on RATE_LIMITED and records lastError without losing the entry", async () => {
    const e1 = makeEntry({ noteId: "note-1", queuedAt: 1000 });
    const e2 = makeEntry({ noteId: "note-2", queuedAt: 2000 });
    const saveNote = vi.fn().mockResolvedValueOnce({
      ok: false,
      error: { code: "RATE_LIMITED", message: "Too many saves", retryAfterSeconds: 12 },
    });

    const { deps, getStore } = makeMemoryDeps([e1, e2], saveNote);
    const summary = await syncOfflineQueue("student-1", deps);

    expect(saveNote).toHaveBeenCalledTimes(1);
    expect(summary.stoppedOnError).toBe(true);
    expect(summary.remaining).toBe(2);
    expect(getStore()[0]?.lastError).toBe("Too many saves");
  });

  it("removes entry and emits conflict info when server creates a conflict copy", async () => {
    const e1 = makeEntry({ noteId: "note-1", title: "My notes" });
    const { deps, getStore, conflicts } = makeMemoryDeps([e1], async () => ({
      ok: true,
      data: {
        id: "note-1",
        updatedAt: "2026-12-25T10:06:00.000Z",
        conflictCopy: {
          id: "copy-99",
          title: "My notes (copy from this device)",
        },
      },
    }));

    const summary = await syncOfflineQueue("student-1", deps);

    expect(summary.synced).toBe(1);
    expect(summary.remaining).toBe(0);
    expect(conflicts).toEqual([
      {
        originalNoteId: "note-1",
        copyId: "copy-99",
        copyTitle: "My notes (copy from this device)",
      },
    ]);
    expect(getStore()).toEqual([]);
  });

  it("does not replay when offline", async () => {
    const e1 = makeEntry({ noteId: "note-1" });
    const saveNote = vi.fn();
    const { deps } = makeMemoryDeps([e1], saveNote, false);

    const summary = await syncOfflineQueue("student-1", deps);

    expect(saveNote).not.toHaveBeenCalled();
    expect(summary).toEqual({
      synced: 0,
      remaining: 1,
      stoppedOnError: false,
      conflicts: [],
    });
  });
});
