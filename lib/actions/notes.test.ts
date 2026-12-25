import { beforeEach, describe, expect, it, vi } from "vitest";
import { save } from "./notes";
import { buildConflictCopyTitle, hasNoteConflict } from "./notesHelpers";

vi.mock("server-only", () => ({}));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => mockRevalidatePath(path),
}));

const mockGetSessionStudent = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  getSessionStudent: () => mockGetSessionStudent(),
}));

const mockHitRateLimit = vi.fn();
vi.mock("@/lib/rateLimit", () => ({
  hitRateLimit: (input: unknown) => mockHitRateLimit(input),
}));

vi.mock("@/lib/db/queries/visibleSubjects", () => ({
  getVisibleSubjectIds: vi.fn(async () => new Set()),
}));

let insertReturningRows: Array<Record<string, unknown>> = [];
let selectExistingRows: Array<Record<string, unknown>> = [];
let selectQueue: Array<Array<Record<string, unknown>>> = [];
let updateReturningRows: Array<Record<string, unknown>> = [];
let capturedInsertValues: Record<string, unknown> | null = null;

const mockInsertReturning = vi.fn(async () => insertReturningRows);
const mockInsertOnConflict = vi.fn(() => ({ returning: mockInsertReturning }));
const mockInsertValues = vi.fn((vals: Record<string, unknown>) => {
  capturedInsertValues = vals;
  return {
    onConflictDoNothing: mockInsertOnConflict,
    returning: mockInsertReturning,
  };
});

const mockSelectLimit = vi.fn(async () =>
  selectQueue.length > 0 ? selectQueue.shift()! : selectExistingRows,
);
const mockSelectWhere = vi.fn(() => ({ limit: mockSelectLimit }));
const mockSelectFrom = vi.fn(() => ({ where: mockSelectWhere }));

const mockUpdateReturning = vi.fn(async () => updateReturningRows);
const mockUpdateWhere = vi.fn(() => ({ returning: mockUpdateReturning }));
const mockUpdateSet = vi.fn(() => ({ where: mockUpdateWhere }));

vi.mock("@/lib/db", () => ({
  db: {
    insert: () => ({ values: mockInsertValues }),
    select: () => ({ from: mockSelectFrom }),
    update: () => ({ set: mockUpdateSet }),
  },
}));

vi.mock("@/lib/db/schema", () => ({
  divisions: { programId: "d.programId", currentSemester: "d.currentSemester" },
  noteLinks: { noteId: "nl.noteId" },
  notes: { id: "n.id", ownerId: "n.ownerId", updatedAt: "n.updatedAt" },
  students: { id: "s.id", divisionId: "s.divisionId" },
  topics: { id: "t.id", unitId: "t.unitId" },
  units: { id: "u.id", subjectId: "u.subjectId" },
}));

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const NOTE_ID = "33333333-3333-4333-8333-333333333333";
const COPY_ID = "44444444-4444-4444-8444-444444444444";

describe("notesHelpers", () => {
  it("detects conflicts only when server updatedAt is strictly newer than baseUpdatedAt", () => {
    const server = new Date("2026-12-25T10:05:00.000Z");
    expect(hasNoteConflict(server, null)).toBe(false);
    expect(hasNoteConflict(server, undefined)).toBe(false);
    expect(hasNoteConflict(server, "2026-12-25T10:05:00.000Z")).toBe(false);
    expect(hasNoteConflict(server, "2026-12-25T10:06:00.000Z")).toBe(false);
    expect(hasNoteConflict(server, "2026-12-25T10:04:59.000Z")).toBe(true);
  });

  it("formats conflict copy title", () => {
    expect(buildConflictCopyTitle("CPU Scheduling")).toBe("CPU Scheduling (copy from this device)");
    expect(buildConflictCopyTitle("")).toBe("Untitled (copy from this device)");
  });
});

describe("notes.save server action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insertReturningRows = [];
    selectExistingRows = [];
    selectQueue = [];
    updateReturningRows = [];
    capturedInsertValues = null;
    mockHitRateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 60 });
    mockGetSessionStudent.mockResolvedValue({
      studentId: STUDENT_ID,
      userId: USER_ID,
      email: "aarav.sharma@college.ac.in",
      firstName: "Aarav",
      fullName: "Aarav Sharma",
      divisionCode: "CSIT-2",
      programCode: "CSIT",
      semester: 5,
      onboardedAt: new Date("2026-12-01T00:00:00.000Z"),
    });
  });

  it("enforces rate limit and returns retryAfterSeconds", async () => {
    mockHitRateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 17 });
    const res = await save({
      id: NOTE_ID,
      title: "Test",
      contentMd: "Body",
      pendingLinks: [],
    });
    expect(res).toEqual({
      ok: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many saves. Retrying in 17s.",
        retryAfterSeconds: 17,
      },
    });
  });

  it("creates a new note with a client-generated UUID", async () => {
    const updatedAt = new Date("2026-12-25T10:00:00.000Z");
    insertReturningRows = [{ id: NOTE_ID, updatedAt }];

    const res = await save({
      id: NOTE_ID,
      isNew: true,
      title: "Offline note",
      contentMd: "Created offline",
      pendingLinks: [],
    });

    expect(res).toEqual({
      ok: true,
      data: { id: NOTE_ID, updatedAt: updatedAt.toISOString() },
    });
    expect(capturedInsertValues).toEqual(
      expect.objectContaining({ id: NOTE_ID, ownerId: USER_ID }),
    );
  });

  it("rejects colliding client UUID if owned by another user", async () => {
    insertReturningRows = []; // ON CONFLICT DO NOTHING produced no row
    selectExistingRows = []; // not owned by USER_ID

    const res = await save({
      id: NOTE_ID,
      isNew: true,
      title: "Hijack attempt",
      contentMd: "Body",
      pendingLinks: [],
    });

    expect(res).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Note not found." },
    });
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("saves local text as a conflict copy when server copy is newer", async () => {
    const serverUpdatedAt = new Date("2026-12-25T10:10:00.000Z");
    selectExistingRows = [
      {
        id: NOTE_ID,
        title: "Deadlocks",
        contentMd: "Server edits",
        updatedAt: serverUpdatedAt,
      },
    ];
    insertReturningRows = [
      {
        id: COPY_ID,
        title: "Deadlocks (copy from this device)",
        updatedAt: new Date("2026-12-25T10:20:00.000Z"),
      },
    ];

    const res = await save({
      id: NOTE_ID,
      title: "Deadlocks",
      contentMd: "Offline edits",
      pendingLinks: [],
      baseUpdatedAt: "2026-12-25T10:00:00.000Z",
    });

    expect(res).toEqual({
      ok: true,
      data: {
        id: NOTE_ID,
        updatedAt: serverUpdatedAt.toISOString(),
        conflictCopy: {
          id: COPY_ID,
          title: "Deadlocks (copy from this device)",
          updatedAt: "2026-12-25T10:20:00.000Z",
        },
      },
    });
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("returns ok with no copy when server copy is newer but title and content match (lost-response retry)", async () => {
    const serverUpdatedAt = new Date("2026-12-25T10:10:00.000Z");
    selectExistingRows = [
      {
        id: NOTE_ID,
        title: "Deadlocks",
        contentMd: "Same body",
        updatedAt: serverUpdatedAt,
      },
    ];

    const res = await save({
      id: NOTE_ID,
      title: "Deadlocks",
      contentMd: "Same body",
      pendingLinks: [],
      baseUpdatedAt: "2026-12-25T10:00:00.000Z",
    });

    expect(res).toEqual({
      ok: true,
      data: {
        id: NOTE_ID,
        updatedAt: serverUpdatedAt.toISOString(),
      },
    });
    expect(mockInsertValues).not.toHaveBeenCalled();
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("treats a zero-row optimistic update as a conflict when someone saved in between", async () => {
    const t0 = new Date("2026-12-25T10:00:00.000Z");
    const tRace = new Date("2026-12-25T10:02:00.000Z");
    selectQueue = [
      [{ id: NOTE_ID, title: "Deadlocks", contentMd: "Old", updatedAt: t0 }],
      [{ id: NOTE_ID, title: "Deadlocks", contentMd: "Saved in between", updatedAt: tRace }],
    ];
    updateReturningRows = [];
    insertReturningRows = [
      {
        id: COPY_ID,
        title: "Deadlocks (copy from this device)",
        updatedAt: new Date("2026-12-25T10:20:00.000Z"),
      },
    ];

    const res = await save({
      id: NOTE_ID,
      title: "Deadlocks",
      contentMd: "My concurrent edit",
      pendingLinks: [],
      baseUpdatedAt: t0.toISOString(),
    });

    expect(mockUpdateWhere).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      ok: true,
      data: {
        id: NOTE_ID,
        updatedAt: tRace.toISOString(),
        conflictCopy: {
          id: COPY_ID,
          title: "Deadlocks (copy from this device)",
          updatedAt: "2026-12-25T10:20:00.000Z",
        },
      },
    });
  });

  it("updates normally without conflict when baseUpdatedAt matches server updatedAt", async () => {
    const t0 = new Date("2026-12-25T10:00:00.000Z");
    const t1 = new Date("2026-12-25T10:01:00.000Z");
    selectExistingRows = [
      { id: NOTE_ID, title: "Deadlocks", contentMd: "Old", updatedAt: t0 },
    ];
    updateReturningRows = [{ id: NOTE_ID, updatedAt: t1 }];

    const res = await save({
      id: NOTE_ID,
      title: "Deadlocks",
      contentMd: "Updated online",
      pendingLinks: [],
      baseUpdatedAt: t0.toISOString(),
    });

    expect(res).toEqual({
      ok: true,
      data: { id: NOTE_ID, updatedAt: t1.toISOString() },
    });
    expect(mockUpdateSet).toHaveBeenCalledTimes(1);
  });
});
