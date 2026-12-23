import type { MarkingData, MarkingStudent, MarkStatus } from "@/components/faculty/types";

export const SAVE_BATCH_SIZE = 200;

export type StatusFilter = "all" | "left" | "submitted" | "late" | "not_submitted";

export type RowDraft = {
  status: MarkStatus | null;
  marksText: string;
  remark: string;
};

export type EffectiveMarkingRow = {
  status: MarkStatus | null;
  marksText: string;
  marks: number | null;
  marksError: string | null;
  remark: string;
  isDirty: boolean;
};

export type SaveMarkRow = {
  studentId: string;
  status: MarkStatus | null;
  marks: number | null;
  remark: string | null;
};

export type MarkingStats = {
  total: number;
  submitted: number;
  late: number;
  notSubmitted: number;
  marked: number;
  left: number;
  marksCount: number;
  averageMarks: number | null;
};

export type MarkingState = {
  maxMarks: number | null;
  serverRows: readonly MarkingStudent[];
  drafts: Readonly<Record<string, RowDraft>>;
  query: string;
  statusFilter: StatusFilter;
  divisionFilter: string;
  activeStudentId: string | null;
  reachedFromFind: boolean;
  /** Keeps the row just edited visible while filtering by status until the teacher moves on. */
  pinnedStudentId: string | null;
};

export type MarkingAction =
  | { type: "SET_QUERY"; query: string }
  | { type: "SET_STATUS_FILTER"; filter: StatusFilter }
  | { type: "SET_DIVISION_FILTER"; divisionId: string }
  | { type: "RESET_FILTERS" }
  | { type: "SET_ACTIVE"; studentId: string | null; reachedFromFind?: boolean }
  | { type: "SET_STATUS"; studentId: string; status: MarkStatus | null; pin?: boolean }
  | { type: "SET_MARKS"; studentId: string; raw: string }
  | { type: "APPLY_DIGIT_SHORTCUT"; studentId: string; digit: string }
  | { type: "SET_REMARK"; studentId: string; remark: string }
  | { type: "TRIM_REMARK"; studentId: string }
  | { type: "FILL_REMAINING_SUBMITTED" }
  | { type: "FINISH_PAPER" }
  | { type: "MOVE_ACTIVE"; delta: -1 | 1 }
  | { type: "DISCARD_ALL" }
  | { type: "COMMIT_SAVED_BATCH"; savedRows: readonly SaveMarkRow[] };

/** Strips everything except ASCII digits so marks inputs only ever hold non-negative integers. */
export function normalizeMarksInput(raw: string): string {
  return raw.replace(/\D+/g, "");
}

/** Validates raw digit text against the assignment's `maxMarks` (integers 0–max, or empty). */
export function validateMarksText(
  marksText: string,
  maxMarks: number | null,
): { value: number | null; error: string | null } {
  const trimmed = marksText.trim();
  if (trimmed === "") {
    return { value: null, error: null };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "Whole numbers only" };
  }
  if (maxMarks === null) {
    return { value: null, error: "No marks for this assignment" };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed > maxMarks) {
    return { value: parsed, error: `Max ${maxMarks}` };
  }
  return { value: parsed, error: null };
}

/** Splits an enrollment number into muted prefix + emphasized last 3 characters. */
export function splitEnrollmentNo(enrollmentNo: string): { prefix: string; suffix: string } {
  if (enrollmentNo.length <= 3) {
    return { prefix: "", suffix: enrollmentNo };
  }
  return {
    prefix: enrollmentNo.slice(0, -3),
    suffix: enrollmentNo.slice(-3),
  };
}

function serverToDraft(student: MarkingStudent): RowDraft {
  return {
    status: student.status,
    marksText: student.marks === null ? "" : String(student.marks),
    remark: student.remark ?? "",
  };
}

function normalizeRemark(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isMarksEqualToServer(marksText: string, serverMarks: number | null): boolean {
  const trimmed = marksText.trim();
  if (trimmed === "") {
    return serverMarks === null;
  }
  if (!/^\d+$/.test(trimmed) || serverMarks === null) {
    return false;
  }
  return Number.parseInt(trimmed, 10) === serverMarks;
}

function isDraftEqualToServer(draft: RowDraft, server: MarkingStudent): boolean {
  if (draft.status !== server.status) {
    return false;
  }
  if (!isMarksEqualToServer(draft.marksText, server.marks)) {
    return false;
  }
  return draft.remark === (server.remark ?? "");
}

function findServerRow(
  serverRows: readonly MarkingStudent[],
  studentId: string,
): MarkingStudent | undefined {
  return serverRows.find((row) => row.studentId === studentId);
}

function withUpdatedDraft(
  state: MarkingState,
  studentId: string,
  nextDraft: RowDraft,
  extra?: Partial<Pick<MarkingState, "pinnedStudentId" | "activeStudentId">>,
): MarkingState {
  const server = findServerRow(state.serverRows, studentId);
  if (!server) {
    return state;
  }

  const nextDrafts: Record<string, RowDraft> = { ...state.drafts };
  if (isDraftEqualToServer(nextDraft, server)) {
    delete nextDrafts[studentId];
  } else {
    nextDrafts[studentId] = nextDraft;
  }

  return {
    ...state,
    ...extra,
    drafts: nextDrafts,
  };
}

/** Merges server state and any unsaved draft for a single student row. */
export function getEffectiveRow(
  student: MarkingStudent,
  draft: RowDraft | undefined,
  maxMarks: number | null,
): EffectiveMarkingRow {
  const source = draft ?? serverToDraft(student);
  const effectiveMarksText = source.status === "not_submitted" ? "" : source.marksText;
  const { value, error } =
    source.status === "not_submitted" || source.status === null
      ? { value: null, error: null }
      : validateMarksText(effectiveMarksText, maxMarks);

  return {
    status: source.status,
    marksText: effectiveMarksText,
    marks: value,
    marksError: error,
    remark: source.status === null ? "" : source.remark,
    isDirty: draft !== undefined,
  };
}

/**
 * Ranks a student against the Find box query (lower number = better match, `null` = no match).
 * Digits of length 1–3 match only inside the last 3 characters of the enrollment number
 * (exact roll number before suffix before inside-last-3), never the shared prefix.
 * Digits longer than 3 match the whole enrollment number; letters match the name first.
 */
export function rankStudentMatch(student: MarkingStudent, rawQuery: string): number | null {
  const query = rawQuery.trim().toLowerCase();
  if (query === "") {
    return 0;
  }

  const enrollment = student.enrollmentNo.toLowerCase();
  const fullName = student.fullName.toLowerCase();
  const isDigitsOnly = /^\d+$/.test(query);

  if (isDigitsOnly) {
    if (query.length <= 3) {
      const tail = enrollment.slice(-3);
      if (tail.endsWith(query)) {
        if (
          tail === query ||
          (/^\d+$/.test(tail) && Number.parseInt(tail, 10) === Number.parseInt(query, 10))
        ) {
          return 0;
        }
        return 1;
      }
      if (tail.includes(query)) {
        return 2;
      }
      return null;
    }

    if (enrollment.endsWith(query)) {
      return 0;
    }
    if (enrollment.includes(query)) {
      return 2;
    }
    if (fullName.includes(query)) {
      return 3;
    }
    return null;
  }

  if (fullName.startsWith(query)) {
    return 0;
  }
  const words = fullName.split(/\s+/);
  if (words.some((word) => word.startsWith(query))) {
    return 1;
  }
  if (fullName.includes(query)) {
    return 2;
  }
  if (enrollment.endsWith(query)) {
    return 3;
  }
  if (enrollment.includes(query)) {
    return 4;
  }
  return null;
}

function matchesStatusFilter(status: MarkStatus | null, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "left") return status === null;
  return status === filter;
}

/** Returns students passing division + status filters and ranked by the Find box query. */
export function getVisibleStudents(state: MarkingState): MarkingStudent[] {
  const query = state.query.trim();
  const ranked: { student: MarkingStudent; rank: number; index: number }[] = [];

  for (let i = 0; i < state.serverRows.length; i += 1) {
    const student = state.serverRows[i]!;
    if (state.divisionFilter !== "all" && student.divisionId !== state.divisionFilter) {
      continue;
    }

    const effectiveStatus = (state.drafts[student.studentId] ?? serverToDraft(student)).status;
    const isPinned = state.pinnedStudentId === student.studentId;
    if (!isPinned && !matchesStatusFilter(effectiveStatus, state.statusFilter)) {
      continue;
    }

    const rank = rankStudentMatch(student, query);
    if (rank === null) {
      continue;
    }

    ranked.push({ student, rank, index: i });
  }

  if (query !== "") {
    ranked.sort((a, b) => a.rank - b.rank || a.index - b.index);
  }

  return ranked.map((entry) => entry.student);
}

/** Computes live counts and class average from server rows + drafts (optionally scoped to a division). */
export function computeMarkingStats(
  state: Pick<MarkingState, "serverRows" | "drafts" | "maxMarks">,
  divisionFilter = "all",
): MarkingStats {
  let total = 0;
  let submitted = 0;
  let late = 0;
  let notSubmitted = 0;
  let marksSum = 0;
  let marksCount = 0;

  for (const student of state.serverRows) {
    if (divisionFilter !== "all" && student.divisionId !== divisionFilter) {
      continue;
    }
    total += 1;
    const effective = getEffectiveRow(student, state.drafts[student.studentId], state.maxMarks);
    if (effective.status === "submitted") {
      submitted += 1;
    } else if (effective.status === "late") {
      late += 1;
    } else if (effective.status === "not_submitted") {
      notSubmitted += 1;
    }

    if (
      state.maxMarks !== null &&
      (effective.status === "submitted" || effective.status === "late") &&
      effective.marksError === null &&
      effective.marks !== null
    ) {
      marksSum += effective.marks;
      marksCount += 1;
    }
  }

  const marked = submitted + late + notSubmitted;
  const left = Math.max(0, total - marked);
  const averageMarks = marksCount > 0 ? Math.round((marksSum / marksCount) * 10) / 10 : null;

  return {
    total,
    submitted,
    late,
    notSubmitted,
    marked,
    left,
    marksCount,
    averageMarks,
  };
}

/** Counts students per division across the whole assignment roster. */
export function computeDivisionCounts(
  serverRows: readonly MarkingStudent[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const student of serverRows) {
    counts[student.divisionId] = (counts[student.divisionId] ?? 0) + 1;
  }
  return counts;
}

/**
 * Finds the next unmarked student in `visibleIds` after `currentId`, wrapping around to the top.
 * Returns `null` if every student in `visibleIds` already has a status.
 */
export function findNextUnmarkedStudentId(
  visibleIds: readonly string[],
  currentId: string | null,
  state: Pick<MarkingState, "serverRows" | "drafts">,
): string | null {
  if (visibleIds.length === 0) {
    return null;
  }

  const serverById = new Map<string, MarkingStudent>();
  for (const row of state.serverRows) {
    serverById.set(row.studentId, row);
  }

  const isUnmarked = (studentId: string): boolean => {
    const draft = state.drafts[studentId];
    if (draft !== undefined) {
      return draft.status === null;
    }
    const server = serverById.get(studentId);
    return server ? server.status === null : false;
  };

  const currentIndex = currentId !== null ? visibleIds.indexOf(currentId) : -1;
  const start = currentIndex >= 0 ? currentIndex + 1 : 0;

  for (let offset = 0; offset < visibleIds.length; offset += 1) {
    const idx = (start + offset) % visibleIds.length;
    const candidateId = visibleIds[idx]!;
    if (candidateId === currentId && currentIndex >= 0) {
      continue;
    }
    if (isUnmarked(candidateId)) {
      return candidateId;
    }
  }

  return null;
}

/** Returns the first student (in roster order) whose draft contains a marks validation error. */
export function findFirstMarksErrorStudentId(
  state: Pick<MarkingState, "serverRows" | "drafts" | "maxMarks">,
): string | null {
  for (const student of state.serverRows) {
    const draft = state.drafts[student.studentId];
    if (!draft) continue;
    const effective = getEffectiveRow(student, draft, state.maxMarks);
    if (effective.marksError !== null) {
      return student.studentId;
    }
  }
  return null;
}

/** Counts how many students currently have unsaved changes. */
export function countUnsavedChanges(
  state: Pick<MarkingState, "drafts">,
): number {
  return Object.keys(state.drafts).length;
}

/**
 * Builds the minimal array of changed rows to send to `saveMarks`.
 * Only includes rows whose normalized status, marks, or remark differ from the server row.
 */
export function buildDirtyPayload(
  state: Pick<MarkingState, "serverRows" | "drafts" | "maxMarks">,
): SaveMarkRow[] {
  const payload: SaveMarkRow[] = [];

  for (const student of state.serverRows) {
    const draft = state.drafts[student.studentId];
    if (!draft) continue;

    const effective = getEffectiveRow(student, draft, state.maxMarks);
    const nextStatus = effective.status;
    const nextMarks =
      nextStatus === "submitted" || nextStatus === "late" ? effective.marks : null;
    const nextRemark = nextStatus === null ? null : normalizeRemark(effective.remark);

    const serverRemark = normalizeRemark(student.remark);
    if (
      nextStatus === student.status &&
      nextMarks === student.marks &&
      nextRemark === serverRemark
    ) {
      continue;
    }

    payload.push({
      studentId: student.studentId,
      status: nextStatus,
      marks: nextMarks,
      remark: nextRemark,
    });
  }

  return payload;
}

/** Splits a save payload into chunks of at most `batchSize` rows (default 200). */
export function chunkSavePayload(
  rows: readonly SaveMarkRow[],
  batchSize = SAVE_BATCH_SIZE,
): SaveMarkRow[][] {
  const size = Math.max(1, Math.floor(batchSize));
  const chunks: SaveMarkRow[][] = [];
  for (let i = 0; i < rows.length; i += size) {
    chunks.push(rows.slice(i, i + size));
  }
  return chunks;
}

export function createInitialMarkingState(data: MarkingData): MarkingState {
  const firstUnmarked = data.students.find((s) => s.status === null);
  const initialActive = firstUnmarked?.studentId ?? data.students[0]?.studentId ?? null;

  return {
    maxMarks: data.assignment.maxMarks,
    serverRows: data.students,
    drafts: {},
    query: "",
    statusFilter: "all",
    divisionFilter: "all",
    activeStudentId: initialActive,
    reachedFromFind: false,
    pinnedStudentId: null,
  };
}

export function markingReducer(state: MarkingState, action: MarkingAction): MarkingState {
  switch (action.type) {
    case "SET_QUERY": {
      const nextBase: MarkingState = {
        ...state,
        query: action.query,
        pinnedStudentId: null,
        reachedFromFind: action.query.trim() === "" ? false : state.reachedFromFind,
      };
      const visible = getVisibleStudents(nextBase);
      const nextActive =
        action.query.trim() !== ""
          ? (visible[0]?.studentId ?? null)
          : visible.some((s) => s.studentId === state.activeStudentId)
            ? state.activeStudentId
            : (visible[0]?.studentId ?? null);
      return {
        ...nextBase,
        activeStudentId: nextActive,
      };
    }

    case "SET_STATUS_FILTER": {
      const nextBase: MarkingState = {
        ...state,
        statusFilter: action.filter,
        pinnedStudentId: null,
      };
      const visible = getVisibleStudents(nextBase);
      const keepActive = visible.some((s) => s.studentId === state.activeStudentId);
      return {
        ...nextBase,
        activeStudentId: keepActive ? state.activeStudentId : (visible[0]?.studentId ?? null),
      };
    }

    case "SET_DIVISION_FILTER": {
      const nextBase: MarkingState = {
        ...state,
        divisionFilter: action.divisionId,
        pinnedStudentId: null,
      };
      const visible = getVisibleStudents(nextBase);
      const keepActive = visible.some((s) => s.studentId === state.activeStudentId);
      return {
        ...nextBase,
        activeStudentId: keepActive ? state.activeStudentId : (visible[0]?.studentId ?? null),
      };
    }

    case "RESET_FILTERS": {
      const nextBase: MarkingState = {
        ...state,
        query: "",
        statusFilter: "all",
        divisionFilter: "all",
        pinnedStudentId: null,
        reachedFromFind: false,
      };
      const visible = getVisibleStudents(nextBase);
      const keepActive = visible.some((s) => s.studentId === state.activeStudentId);
      return {
        ...nextBase,
        activeStudentId: keepActive ? state.activeStudentId : (visible[0]?.studentId ?? null),
      };
    }

    case "SET_ACTIVE": {
      const nextPinned =
        action.studentId === state.pinnedStudentId ? state.pinnedStudentId : null;
      return {
        ...state,
        activeStudentId: action.studentId,
        reachedFromFind:
          action.reachedFromFind !== undefined ? action.reachedFromFind : state.reachedFromFind,
        pinnedStudentId: nextPinned,
      };
    }

    case "SET_STATUS": {
      const server = findServerRow(state.serverRows, action.studentId);
      if (!server) return state;
      const current = state.drafts[action.studentId] ?? serverToDraft(server);

      const nextDraft: RowDraft =
        action.status === null
          ? { status: null, marksText: "", remark: "" }
          : action.status === "not_submitted"
            ? { status: "not_submitted", marksText: "", remark: current.remark }
            : { status: action.status, marksText: current.marksText, remark: current.remark };

      const shouldPin =
        action.pin === true && state.statusFilter !== "all" ? action.studentId : null;

      return withUpdatedDraft(state, action.studentId, nextDraft, {
        activeStudentId: action.studentId,
        pinnedStudentId: shouldPin,
      });
    }

    case "SET_MARKS": {
      if (state.maxMarks === null) return state;
      const server = findServerRow(state.serverRows, action.studentId);
      if (!server) return state;
      const current = state.drafts[action.studentId] ?? serverToDraft(server);
      if (current.status === "not_submitted") return state;

      const marksText = normalizeMarksInput(action.raw);
      const nextStatus: MarkStatus | null =
        current.status === null && marksText !== "" ? "submitted" : current.status;

      const shouldPin =
        state.statusFilter !== "all" && current.status !== nextStatus
          ? action.studentId
          : state.pinnedStudentId;

      return withUpdatedDraft(
        state,
        action.studentId,
        {
          status: nextStatus,
          marksText,
          remark: current.remark,
        },
        {
          activeStudentId: action.studentId,
          pinnedStudentId: shouldPin,
        },
      );
    }

    case "APPLY_DIGIT_SHORTCUT": {
      if (state.maxMarks === null) return state;
      const digit = normalizeMarksInput(action.digit).slice(0, 1);
      if (digit === "") return state;

      const server = findServerRow(state.serverRows, action.studentId);
      if (!server) return state;
      const current = state.drafts[action.studentId] ?? serverToDraft(server);
      if (current.status === "not_submitted") return state;

      const nextStatus: MarkStatus = current.status ?? "submitted";
      const shouldPin =
        state.statusFilter !== "all" ? action.studentId : state.pinnedStudentId;

      return withUpdatedDraft(
        state,
        action.studentId,
        {
          status: nextStatus,
          marksText: digit,
          remark: current.remark,
        },
        {
          activeStudentId: action.studentId,
          pinnedStudentId: shouldPin,
        },
      );
    }

    case "SET_REMARK": {
      const server = findServerRow(state.serverRows, action.studentId);
      if (!server) return state;
      const current = state.drafts[action.studentId] ?? serverToDraft(server);
      if (current.status === null) return state;

      const nextRemark = action.remark.slice(0, 300);
      return withUpdatedDraft(
        state,
        action.studentId,
        {
          status: current.status,
          marksText: current.marksText,
          remark: nextRemark,
        },
        { activeStudentId: action.studentId },
      );
    }

    case "TRIM_REMARK": {
      const server = findServerRow(state.serverRows, action.studentId);
      if (!server) return state;
      const current = state.drafts[action.studentId];
      if (!current) return state;

      const trimmed = current.remark.trim();
      if (trimmed === current.remark) {
        return state;
      }

      return withUpdatedDraft(state, action.studentId, {
        ...current,
        remark: trimmed,
      });
    }

    case "FILL_REMAINING_SUBMITTED": {
      const nextDrafts: Record<string, RowDraft> = { ...state.drafts };
      let changed = false;

      for (const student of state.serverRows) {
        if (state.divisionFilter !== "all" && student.divisionId !== state.divisionFilter) {
          continue;
        }
        const current = nextDrafts[student.studentId] ?? serverToDraft(student);
        if (current.status !== null) {
          continue;
        }
        const nextDraft: RowDraft = {
          status: "submitted",
          marksText: "",
          remark: "",
        };
        if (isDraftEqualToServer(nextDraft, student)) {
          delete nextDrafts[student.studentId];
        } else {
          nextDrafts[student.studentId] = nextDraft;
        }
        changed = true;
      }

      if (!changed) return state;

      return {
        ...state,
        drafts: nextDrafts,
        pinnedStudentId: null,
      };
    }

    case "FINISH_PAPER": {
      if (state.reachedFromFind) {
        const cleared: MarkingState = {
          ...state,
          query: "",
          reachedFromFind: false,
          pinnedStudentId: null,
        };
        const visible = getVisibleStudents(cleared);
        const keepActive = visible.some((s) => s.studentId === state.activeStudentId);
        return {
          ...cleared,
          activeStudentId: keepActive ? state.activeStudentId : (visible[0]?.studentId ?? null),
        };
      }

      const visibleWithPin = getVisibleStudents(state);
      const unpinned: MarkingState = { ...state, pinnedStudentId: null };
      const nextUnmarked = findNextUnmarkedStudentId(
        visibleWithPin.map((s) => s.studentId),
        state.activeStudentId,
        unpinned,
      );

      if (nextUnmarked !== null) {
        return {
          ...unpinned,
          activeStudentId: nextUnmarked,
        };
      }

      const visibleIds = getVisibleStudents(unpinned).map((s) => s.studentId);
      const keepActive = visibleIds.includes(state.activeStudentId ?? "");
      return {
        ...unpinned,
        activeStudentId: keepActive ? state.activeStudentId : (visibleIds[0] ?? null),
      };
    }

    case "MOVE_ACTIVE": {
      const visible = getVisibleStudents(state);
      if (visible.length === 0) return state;
      const currentIndex = visible.findIndex((s) => s.studentId === state.activeStudentId);
      const nextIndex =
        currentIndex < 0
          ? action.delta > 0
            ? 0
            : visible.length - 1
          : Math.max(0, Math.min(visible.length - 1, currentIndex + action.delta));
      const nextId = visible[nextIndex]!.studentId;
      return {
        ...state,
        activeStudentId: nextId,
        pinnedStudentId: nextId === state.pinnedStudentId ? state.pinnedStudentId : null,
      };
    }

    case "DISCARD_ALL": {
      if (Object.keys(state.drafts).length === 0) return state;
      return {
        ...state,
        drafts: {},
        pinnedStudentId: null,
      };
    }

    case "COMMIT_SAVED_BATCH": {
      if (action.savedRows.length === 0) return state;
      const savedById = new Map<string, SaveMarkRow>();
      for (const row of action.savedRows) {
        savedById.set(row.studentId, row);
      }

      const nextServerRows = state.serverRows.map((student) => {
        const saved = savedById.get(student.studentId);
        if (!saved) return student;
        return {
          ...student,
          status: saved.status,
          marks: saved.marks,
          remark: saved.remark,
        };
      });

      const nextDrafts: Record<string, RowDraft> = { ...state.drafts };
      for (const updatedServer of nextServerRows) {
        if (!savedById.has(updatedServer.studentId)) continue;
        const draft = nextDrafts[updatedServer.studentId];
        if (!draft) continue;
        const normalizedDraft: RowDraft = {
          status: draft.status,
          marksText: draft.marksText,
          remark: draft.remark.trim(),
        };
        if (isDraftEqualToServer(normalizedDraft, updatedServer)) {
          delete nextDrafts[updatedServer.studentId];
        }
      }

      return {
        ...state,
        serverRows: nextServerRows,
        drafts: nextDrafts,
      };
    }
  }
}
