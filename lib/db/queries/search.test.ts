import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionStudent } from "@/lib/auth/session";
import {
  assignments,
  notes,
  programSubjects,
  resources,
  students,
  topics,
} from "@/lib/db/schema";
import {
  SEARCH_QUERY_MAX_LENGTH,
  escapeIlikePattern,
  normalizeSearchQuery,
  searchStudentContent,
  toIlikeContainsPattern,
} from "./search";

vi.mock("server-only", () => ({}));

const mockGetVisibleSubjectIds = vi.fn<
  (studentId: string, programId: string, currentSemester: number) => Promise<Set<string>>
>();
vi.mock("./visibleSubjects", () => ({
  getVisibleSubjectIds: (studentId: string, programId: string, currentSemester: number) =>
    mockGetVisibleSubjectIds(studentId, programId, currentSemester),
}));

type RecordedQuery = {
  fromTable: unknown;
  whereSql: string;
  whereParams: unknown[];
  limitCount: number | null;
};

const dialect = new PgDialect();
const recordedQueries: RecordedQuery[] = [];
let mockRowsByTable = new Map<unknown, Array<Record<string, unknown>>>();

function compileWhere(condition: SQL | undefined): { sql: string; params: unknown[] } {
  if (!condition) {
    return { sql: "", params: [] };
  }
  const built = dialect.sqlToQuery(condition);
  return { sql: built.sql, params: built.params };
}

function createSelectChain() {
  let fromTable: unknown = null;
  let whereSql = "";
  let whereParams: unknown[] = [];
  let limitCount: number | null = null;
  let recorded = false;

  const finalize = () => {
    if (!recorded) {
      recorded = true;
      recordedQueries.push({ fromTable, whereSql, whereParams, limitCount });
    }
    return mockRowsByTable.get(fromTable) ?? [];
  };

  const chain = {
    from(table: unknown) {
      fromTable = table;
      return chain;
    },
    innerJoin() {
      return chain;
    },
    leftJoin() {
      return chain;
    },
    where(condition: SQL | undefined) {
      const compiled = compileWhere(condition);
      whereSql = compiled.sql;
      whereParams = compiled.params;
      return chain;
    },
    orderBy() {
      return chain;
    },
    limit(count: number) {
      limitCount = count;
      return chain;
    },
    then<TResult1 = Array<Record<string, unknown>>, TResult2 = never>(
      onfulfilled?:
        | ((value: Array<Record<string, unknown>>) => TResult1 | PromiseLike<TResult1>)
        | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2> {
      return Promise.resolve(finalize()).then(onfulfilled, onrejected);
    },
  };

  return chain;
}

vi.mock("@/lib/db", () => ({
  db: {
    select: () => createSelectChain(),
  },
}));

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_USER_ID = "99999999-9999-4999-8999-999999999999";
const DIVISION_ID = "33333333-3333-4333-8333-333333333333";
const PROGRAM_ID = "44444444-4444-4444-8444-444444444444";
const VISIBLE_SUBJECT_ID = "55555555-5555-4555-8555-555555555555";
const TOPIC_ID = "66666666-6666-4666-8666-666666666666";
const NOTE_ID = "77777777-7777-4777-8777-777777777777";
const ASSIGNMENT_ID = "88888888-8888-4888-8888-888888888888";
const MATERIAL_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const SESSION_STUDENT: SessionStudent = {
  studentId: STUDENT_ID,
  userId: USER_ID,
  email: "aarav@college.ac.in",
  firstName: "Aarav",
  fullName: "Aarav Sharma",
  divisionCode: "CSIT-2",
  programCode: "CSIT",
  semester: 5,
  onboardedAt: new Date("2026-12-01T00:00:00.000Z"),
};

function findQuery(table: unknown): RecordedQuery | undefined {
  return recordedQueries.find((q) => q.fromTable === table);
}

describe("search query helpers", () => {
  it("normalizes whitespace and clamps queries to 100 characters", () => {
    expect(normalizeSearchQuery("   binary   search\n\ttrees  ")).toBe("binary search trees");
    const overLimit = "a".repeat(140);
    expect(normalizeSearchQuery(overLimit)).toHaveLength(SEARCH_QUERY_MAX_LENGTH);
  });

  it("escapes %, _ and \\ for PostgreSQL ILIKE patterns", () => {
    expect(escapeIlikePattern("100%_test\\path")).toBe("100\\%\\_test\\\\path");
    expect(toIlikeContainsPattern("100%_test\\path")).toBe("%100\\%\\_test\\\\path%");
  });
});

describe("searchStudentContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    recordedQueries.length = 0;
    mockRowsByTable = new Map<unknown, Array<Record<string, unknown>>>([
      [
        students,
        [
          {
            id: STUDENT_ID,
            userId: USER_ID,
            divisionId: DIVISION_ID,
            divisionName: "CSIT-2",
            programId: PROGRAM_ID,
            currentSemester: 5,
          },
        ],
      ],
      [programSubjects, [{ subjectId: VISIBLE_SUBJECT_ID, semester: 5 }]],
      [topics, []],
      [notes, []],
      [assignments, []],
      [resources, []],
    ]);
    mockGetVisibleSubjectIds.mockResolvedValue(new Set([VISIBLE_SUBJECT_ID]));
  });

  it("returns null when the student row does not exist or is inactive", async () => {
    mockRowsByTable.set(students, []);

    const result = await searchStudentContent(SESSION_STUDENT, "deadlocks");
    expect(result).toBeNull();
    expect(recordedQueries).toHaveLength(1);
    const studentQuery = findQuery(students);
    expect(studentQuery?.whereParams).toEqual([STUDENT_ID, USER_ID, "active"]);
  });

  it("returns idle without running search queries when query is empty or under 2 characters", async () => {
    const emptyRes = await searchStudentContent(SESSION_STUDENT, "   ");
    expect(emptyRes).toEqual({
      divisionCode: "CSIT-2",
      semester: 5,
      query: "",
      isIdle: true,
      topics: [],
      notes: [],
      assignments: [],
      materials: [],
    });
    expect(recordedQueries).toHaveLength(1);

    recordedQueries.length = 0;
    const oneCharRes = await searchStudentContent(SESSION_STUDENT, " a ");
    expect(oneCharRes?.isIdle).toBe(true);
    expect(oneCharRes?.query).toBe("a");
    expect(recordedQueries).toHaveLength(1);
  });

  it("always scopes notes to notes.owner_id = student.userId with parenthesized OR so another student's note can never appear", async () => {
    const now = new Date("2026-12-28T10:00:00.000Z");
    mockRowsByTable.set(notes, [
      {
        id: NOTE_ID,
        title: "Deadlock avoidance",
        contentMd: "# Heading\nBanker's algorithm for **safe state**.",
        updatedAt: now,
      },
    ]);

    const result = await searchStudentContent(SESSION_STUDENT, "safe_100%\\state");
    expect(result).not.toBeNull();
    expect(result?.notes).toEqual([
      {
        id: NOTE_ID,
        title: "Deadlock avoidance",
        excerpt: "Banker's algorithm for safe state.",
        updatedAt: now.toISOString(),
        href: `/notes/${NOTE_ID}`,
      },
    ]);

    const notesQuery = findQuery(notes);
    expect(notesQuery).toBeDefined();
    expect(notesQuery?.limitCount).toBe(8);
    expect(notesQuery?.whereSql).toMatch(
      /^\("notes"\."owner_id" = \$\d+ and \("notes"\."title" ilike \$\d+ or "notes"\."content_md" ilike \$\d+\)\)$/,
    );
    expect(notesQuery?.whereParams[0]).toBe(USER_ID);
    expect(notesQuery?.whereParams[0]).not.toBe(OTHER_USER_ID);
    expect(notesQuery?.whereParams[1]).toBe("%safe\\_100\\%\\\\state%");
    expect(notesQuery?.whereParams[2]).toBe("%safe\\_100\\%\\\\state%");
  });

  it("applies visible subjects, division, semester and limit(8) filters across topics, assignments and materials", async () => {
    const dueAt = new Date("2026-12-30T17:00:00.000Z");
    const createdAt = new Date("2026-12-20T09:00:00.000Z");

    mockRowsByTable.set(topics, [
      {
        id: TOPIC_ID,
        title: "Paging",
        unitOrder: 3,
        unitTitle: "Memory Management",
        subjectId: VISIBLE_SUBJECT_ID,
        subjectShort: "OS",
        subjectName: "Operating Systems",
      },
    ]);
    mockRowsByTable.set(assignments, [
      {
        id: ASSIGNMENT_ID,
        title: "Paging lab",
        dueAt,
        subjectId: VISIBLE_SUBJECT_ID,
        subjectShort: "OS",
        subjectCode: "CS501",
        markStatus: null,
      },
    ]);
    mockRowsByTable.set(resources, [
      {
        id: MATERIAL_ID,
        title: "Paging slides",
        subjectId: VISIBLE_SUBJECT_ID,
        subjectShort: "OS",
        unitOrder: 3,
        unitTitle: "Memory Management",
        pageCount: 24,
        sizeBytes: 520_000,
        teacherName: "Prof. Meera Joshi",
        createdAt,
      },
    ]);

    const result = await searchStudentContent(SESSION_STUDENT, "Paging");
    expect(result).not.toBeNull();
    expect(result?.isIdle).toBe(false);
    expect(result?.topics).toHaveLength(1);
    expect(result?.topics[0]?.href).toBe(`/subjects/${VISIBLE_SUBJECT_ID}`);
    expect(result?.assignments).toHaveLength(1);
    expect(result?.assignments[0]).toMatchObject({
      id: ASSIGNMENT_ID,
      status: "pending",
      href: `/assignments?open=${ASSIGNMENT_ID}`,
    });
    expect(result?.materials).toHaveLength(1);
    expect(result?.materials[0]).toMatchObject({
      id: MATERIAL_ID,
      unitLabel: "3 · Memory Management",
      href: `/api/files/materials/${MATERIAL_ID}`,
    });

    expect(mockGetVisibleSubjectIds).toHaveBeenCalledWith(STUDENT_ID, PROGRAM_ID, 5);

    const topicsQuery = findQuery(topics);
    expect(topicsQuery?.limitCount).toBe(8);
    expect(topicsQuery?.whereSql).toContain('"subjects"."id" in');
    expect(topicsQuery?.whereSql).toContain('"topics"."title" ilike');
    expect(topicsQuery?.whereParams).toEqual([VISIBLE_SUBJECT_ID, "%Paging%"]);

    const assignmentsQuery = findQuery(assignments);
    expect(assignmentsQuery?.limitCount).toBe(8);
    expect(assignmentsQuery?.whereSql).toContain('"assignment_divisions"."division_id" =');
    expect(assignmentsQuery?.whereSql).toContain('"assignments"."subject_id" in');
    expect(assignmentsQuery?.whereParams).toEqual([
      DIVISION_ID,
      VISIBLE_SUBJECT_ID,
      "%Paging%",
      "%Paging%",
    ]);

    const materialsQuery = findQuery(resources);
    expect(materialsQuery?.limitCount).toBe(8);
    expect(materialsQuery?.whereSql).toContain('"resource_divisions"."division_id" =');
    expect(materialsQuery?.whereSql).toContain('"resources"."subject_id" in');
    expect(materialsQuery?.whereParams).toEqual([
      DIVISION_ID,
      VISIBLE_SUBJECT_ID,
      "%Paging%",
      "%Paging%",
      "%Paging%",
    ]);
  });

  it("still searches the student's own notes even when visible subjects are empty", async () => {
    mockGetVisibleSubjectIds.mockResolvedValue(new Set());
    const now = new Date("2026-12-28T10:00:00.000Z");
    mockRowsByTable.set(notes, [
      {
        id: NOTE_ID,
        title: "Personal study plan",
        contentMd: "Finish revision notes.",
        updatedAt: now,
      },
    ]);

    const result = await searchStudentContent(SESSION_STUDENT, "study");
    expect(result?.topics).toEqual([]);
    expect(result?.assignments).toEqual([]);
    expect(result?.materials).toEqual([]);
    expect(result?.notes).toHaveLength(1);
    expect(findQuery(topics)).toBeUndefined();
    expect(findQuery(assignments)).toBeUndefined();
    expect(findQuery(resources)).toBeUndefined();
    expect(findQuery(notes)?.whereParams[0]).toBe(USER_ID);
  });
});
