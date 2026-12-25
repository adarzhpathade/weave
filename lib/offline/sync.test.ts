import { describe, expect, it, vi } from "vitest";
import { newOfflineRevision, type OfflineNoteEntry } from "./idb";
import { syncOfflineQueue, withNoteLock, type SyncQueueDeps } from "./sync";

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
    revision: newOfflineRevision(),
    ...overrides,
  };
}

function makeMemoryDeps(
  initial: OfflineNoteEntry[],
  saveNote: SyncQueueDeps["saveNote"],
  online = true,
  extra: Partial<SyncQueueDeps> = {},
) {
  let store = [...initial];
  const synced: string[] = [];
  const conflicts: Array<{ originalNoteId: string; copyId: string; copyTitle: string }> = [];

  const put = (
    patch: Omit<OfflineNoteEntry, "key" | "revision"> & { key?: string },
  ): OfflineNoteEntry => {
    const key = patch.key ?? `${patch.studentId}:${patch.noteId}`;
    const full: OfflineNoteEntry = {
      ...patch,
      key,
      revision: newOfflineRevision(),
    };
    const exists = store.some((e) => e.key === key);
    store = exists ? store.map((e) => (e.key === key ? full : e)) : [...store, full];
    return full;
  };

  const remove = (key: string) => {
    store = store.filter((e) => e.key !== key);
  };

  const deps: SyncQueueDeps = {
    listEntries: async (studentId) => store.filter((e) => e.studentId === studentId),
    getEntry: async (key) => store.find((e) => e.key === key) ?? null,
    completeEntry: async (key, expectedRevision, updatedAt) => {
      const current = store.find((e) => e.key === key);
      if (!current) return;
      if (current.revision === expectedRevision) {
        store = store.filter((e) => e.key !== key);
      } else {
        store = store.map((e) =>
          e.key === key ? { ...e, baseUpdatedAt: updatedAt, isNew: false } : e,
        );
      }
    },
    setEntryError: async (key, expectedRevision, lastError) => {
      const current = store.find((e) => e.key === key);
      if (!current || current.revision !== expectedRevision) return;
      store = store.map((e) => (e.key === key ? { ...e, lastError } : e));
    },
    saveNote,
    isOnline: () => online,
    onSynced: (entry) => synced.push(entry.noteId),
    onConflictCopy: (info) => conflicts.push(info),
    ...extra,
  };

  return { deps, getStore: () => store, put, remove, synced, conflicts };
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

  it("stops on RATE_LIMITED, UNAUTHORIZED, and SAVE_FAILED and records lastError", async () => {
    for (const code of ["RATE_LIMITED", "UNAUTHORIZED", "SAVE_FAILED"]) {
      const e1 = makeEntry({ noteId: "note-1", queuedAt: 1000 });
      const e2 = makeEntry({ noteId: "note-2", queuedAt: 2000 });
      const saveNote = vi.fn().mockResolvedValueOnce({
        ok: false,
        error: { code, message: `Failed with ${code}`, retryAfterSeconds: 12 },
      });

      const { deps, getStore } = makeMemoryDeps([e1, e2], saveNote);
      const summary = await syncOfflineQueue("student-1", deps);

      expect(saveNote).toHaveBeenCalledTimes(1);
      expect(summary.stoppedOnError).toBe(true);
      expect(summary.remaining).toBe(2);
      expect(getStore()[0]?.lastError).toBe(`Failed with ${code}`);
    }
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
          updatedAt: "2026-12-25T10:07:00.000Z",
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
        originalDeleted: false,
        copyTitle: "My notes (copy from this device)",
        copyUpdatedAt: "2026-12-25T10:07:00.000Z",
      },
    ]);
    expect(getStore()).toEqual([]);
  });

  it("keeps the old base for text typed while a conflicting send was in flight", async () => {
    const e1 = makeEntry({ noteId: "note-1", baseUpdatedAt: "2026-12-25T10:00:00.000Z" });
    const { deps } = makeMemoryDeps([e1], async () => ({
      ok: true,
      data: {
        id: "note-1",
        updatedAt: "2026-12-25T10:06:00.000Z",
        conflictCopy: { id: "copy-1", title: "Copy", updatedAt: "2026-12-25T10:07:00.000Z" },
      },
    }));
    const completeEntry = vi.fn(async () => {});

    await syncOfflineQueue("student-1", { ...deps, completeEntry });

    // The newer server time here would let the next send overwrite the other version.
    expect(completeEntry).toHaveBeenCalledWith(
      e1.key,
      e1.revision,
      "2026-12-25T10:00:00.000Z",
    );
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

  it("preserves newer edits typed while a successful sync is in flight and updates baseUpdatedAt + isNew", async () => {
    const e1 = makeEntry({
      noteId: "note-new",
      isNew: true,
      title: "First draft",
      contentMd: "v1",
      baseUpdatedAt: null,
    });

    const memory = makeMemoryDeps([e1], async (input) => {
      // Simulate the student typing newer text into IndexedDB while `saveNote` is in flight.
      memory.put({
        studentId: "student-1",
        noteId: "note-new",
        isNew: true,
        title: "First draft",
        contentMd: "v2 typed while saving",
        baseUpdatedAt: null,
        pendingLinks: [],
        queuedAt: 1500,
        lastError: null,
      });
      return {
        ok: true,
        data: { id: input.id, updatedAt: "2026-12-25T10:10:00.000Z" },
      };
    });

    const summary = await syncOfflineQueue("student-1", memory.deps);

    expect(summary.synced).toBe(1);
    expect(summary.remaining).toBe(1);
    expect(memory.getStore()[0]).toEqual(
      expect.objectContaining({
        noteId: "note-new",
        contentMd: "v2 typed while saving",
        isNew: false,
        baseUpdatedAt: "2026-12-25T10:10:00.000Z",
        lastError: null,
      }),
    );
  });

  it("does not overwrite newer text with stale lastError when a failing save is in flight", async () => {
    const e1 = makeEntry({
      noteId: "note-1",
      title: "Old title",
      contentMd: "Old body",
    });

    const memory = makeMemoryDeps([e1], async () => {
      memory.put({
        studentId: "student-1",
        noteId: "note-1",
        isNew: false,
        title: "Newer title",
        contentMd: "Newer body typed mid-request",
        baseUpdatedAt: "2026-12-25T10:00:00.000Z",
        pendingLinks: [],
        queuedAt: 1500,
        lastError: null,
      });
      return {
        ok: false,
        error: { code: "INVALID_INPUT", message: "Old error" },
      };
    });

    const summary = await syncOfflineQueue("student-1", memory.deps);

    expect(summary.remaining).toBe(1);
    expect(memory.getStore()[0]).toEqual(
      expect.objectContaining({
        title: "Newer title",
        contentMd: "Newer body typed mid-request",
        lastError: null,
      }),
    );
  });

  it("resaves a note deleted on another device as a new conflict copy once", async () => {
    const e1 = makeEntry({
      noteId: "deleted-note",
      isNew: false,
      title: "OS Scheduling",
      contentMd: "Local offline edit",
    });

    const saveNote = vi
      .fn<SyncQueueDeps["saveNote"]>()
      .mockResolvedValueOnce({
        ok: false,
        error: { code: "NOT_FOUND", message: "Note not found." },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { id: "new-copy-id", updatedAt: "2026-12-25T10:15:00.000Z" },
      });

    const { deps, getStore, conflicts } = makeMemoryDeps([e1], saveNote, true, {
      createId: () => "new-copy-id",
    });

    const summary = await syncOfflineQueue("student-1", deps);

    expect(saveNote).toHaveBeenCalledTimes(2);
    expect(saveNote).toHaveBeenNthCalledWith(2, {
      id: "new-copy-id",
      isNew: true,
      title: "OS Scheduling (copy from this device)",
      contentMd: "Local offline edit",
      pendingLinks: [],
      baseUpdatedAt: null,
    });
    expect(summary).toEqual({
      synced: 1,
      remaining: 0,
      stoppedOnError: false,
      conflicts: [
        {
          originalNoteId: "deleted-note",
          copyId: "new-copy-id",
          originalDeleted: true,
          copyTitle: "OS Scheduling (copy from this device)",
          copyUpdatedAt: "2026-12-25T10:15:00.000Z",
        },
      ],
    });
    expect(conflicts).toEqual(summary.conflicts);
    expect(getStore()).toEqual([]);
  });

  it("retries a new note without pendingLinks when rejected for invalid/forbidden links", async () => {
    const e1 = makeEntry({
      noteId: "new-note-1",
      isNew: true,
      baseUpdatedAt: null,
      pendingLinks: [{ kind: "topic", topicId: "topic-gone" }],
    });

    const saveNote = vi
      .fn<SyncQueueDeps["saveNote"]>()
      .mockResolvedValueOnce({
        ok: false,
        error: { code: "FORBIDDEN", message: "You can only link topics from your syllabus." },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { id: "new-note-1", updatedAt: "2026-12-25T10:20:00.000Z" },
      });

    const { deps, getStore } = makeMemoryDeps([e1], saveNote);
    const summary = await syncOfflineQueue("student-1", deps);

    expect(saveNote).toHaveBeenCalledTimes(2);
    expect(saveNote).toHaveBeenNthCalledWith(2, {
      id: "new-note-1",
      isNew: true,
      title: "Draft title",
      contentMd: "Draft body",
      pendingLinks: [],
      baseUpdatedAt: null,
    });
    expect(summary.synced).toBe(1);
    expect(getStore()).toEqual([]);
  });

  it("records lastError on non-retryable errors and continues syncing subsequent entries", async () => {
    const bad = makeEntry({
      noteId: "bad-note",
      queuedAt: 1000,
      title: "Too bad",
    });
    const good = makeEntry({
      noteId: "good-note",
      queuedAt: 2000,
      title: "Valid note",
    });

    const saveNote = vi
      .fn<SyncQueueDeps["saveNote"]>()
      .mockResolvedValueOnce({
        ok: false,
        error: { code: "INVALID_INPUT", message: "Title must be 200 characters or fewer." },
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { id: "good-note", updatedAt: "2026-12-25T10:25:00.000Z" },
      });

    const { deps, getStore } = makeMemoryDeps([bad, good], saveNote);
    const summary = await syncOfflineQueue("student-1", deps);

    expect(saveNote).toHaveBeenCalledTimes(2);
    expect(summary).toEqual({
      synced: 1,
      remaining: 1,
      stoppedOnError: false,
      conflicts: [],
    });
    expect(getStore()).toHaveLength(1);
    expect(getStore()[0]?.noteId).toBe("bad-note");
    expect(getStore()[0]?.lastError).toBe("Title must be 200 characters or fewer.");
  });

  it("re-reads the entry inside the note lock and skips if already removed", async () => {
    const e1 = makeEntry({ noteId: "note-1", queuedAt: 1000 });
    const saveNote = vi.fn();

    const customLock: NonNullable<SyncQueueDeps["withLock"]> = async (_id, fn) => {
      // Simulate the editor saving and removing the queued entry before sync enters the lock.
      memory.remove(e1.key);
      return fn();
    };

    const memory = makeMemoryDeps([e1], saveNote, true, { withLock: customLock });
    const summary = await syncOfflineQueue("student-1", memory.deps);

    expect(saveNote).not.toHaveBeenCalled();
    expect(summary).toEqual({
      synced: 0,
      remaining: 0,
      stoppedOnError: false,
      conflicts: [],
    });
  });
});

describe("withNoteLock", () => {
  it("serializes concurrent work for the same noteId", async () => {
    const events: string[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const p1 = withNoteLock("shared-note", async () => {
      events.push("start-1");
      await firstGate;
      events.push("end-1");
      return 1;
    });

    const p2 = withNoteLock("shared-note", async () => {
      events.push("start-2");
      events.push("end-2");
      return 2;
    });

    // Give microtasks a chance to run; p2 must still wait behind p1.
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual(["start-1"]);

    releaseFirst();
    const results = await Promise.all([p1, p2]);
    expect(results).toEqual([1, 2]);
    expect(events).toEqual(["start-1", "end-1", "start-2", "end-2"]);
  });

  it("uses navigator.locks.request when available", async () => {
    const requestMock = vi.fn(
      async (_name: string, cb: () => Promise<string>) => cb(),
    );
    vi.stubGlobal("navigator", { locks: { request: requestMock } });
    try {
      const value = await withNoteLock("abc-123", async () => "locked-ok");
      expect(value).toBe("locked-ok");
      expect(requestMock).toHaveBeenCalledWith("weave-note-abc-123", expect.any(Function));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
