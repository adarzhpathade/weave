import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FacultyAssignmentRow, FacultyClassRef } from "@/components/faculty/types";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { getFacultyClassDetail, getFacultyClasses } from "./classes";

vi.mock("server-only", () => ({}));

const selectQueue: unknown[] = [];
const selectedProjections: Record<string, unknown>[] = [];

function createThenableQuery(rows: unknown) {
  const query = {
    from: vi.fn(() => query),
    innerJoin: vi.fn(() => query),
    leftJoin: vi.fn(() => query),
    where: vi.fn(() => query),
    orderBy: vi.fn(() => query),
    groupBy: vi.fn(() => query),
    limit: vi.fn(() => query),
    then: (
      onFulfilled: (value: unknown) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(rows).then(onFulfilled, onRejected),
  };
  return query;
}

const mockSelect = vi.fn((projection: Record<string, unknown>) => {
  selectedProjections.push(projection);
  const rows = selectQueue.shift() ?? [];
  return createThenableQuery(rows);
});

vi.mock("@/lib/db", () => ({
  db: {
    select: (projection: Record<string, unknown>) => mockSelect(projection),
  },
}));

vi.mock("@/lib/db/schema", () => ({
  assignmentDivisions: { assignmentId: "ad.assignmentId", divisionId: "ad.divisionId" },
  assignmentMarks: {
    assignmentId: "am.assignmentId",
    studentId: "am.studentId",
    status: "am.status",
    marks: "am.marks",
  },
  assignments: { id: "a.id", subjectId: "a.subjectId", dueAt: "a.dueAt" },
  divisions: { id: "d.id" },
  facultyTeaching: {
    userId: "ft.userId",
    subjectId: "ft.subjectId",
    divisionId: "ft.divisionId",
  },
  noteLinks: { noteId: "nl.noteId", topicId: "nl.topicId" },
  notes: { id: "n.id", ownerId: "n.ownerId" },
  quizAttempts: {
    userId: "qa.userId",
    unitId: "qa.unitId",
    topicId: "qa.topicId",
    score: "qa.score",
  },
  students: {
    id: "s.id",
    userId: "s.userId",
    fullName: "s.fullName",
    enrollmentNo: "s.enrollmentNo",
    divisionId: "s.divisionId",
    status: "s.status",
  },
  topics: { id: "t.id", unitId: "t.unitId", order: "t.order", title: "t.title" },
  units: { id: "u.id", subjectId: "u.subjectId", order: "u.order", title: "u.title" },
}));

vi.mock("@/lib/auth/faculty", () => ({
  canTeach: (f: Pick<SessionFaculty, "teaching">, subjectId: string, divisionId: string) =>
    f.teaching.some((cls) => cls.subjectId === subjectId && cls.divisionId === divisionId),
}));

const mockGetFacultyAssignments = vi.fn();
vi.mock("./assignments", () => ({
  getFacultyAssignments: (f: SessionFaculty) => mockGetFacultyAssignments(f),
}));

vi.mock("./shared", () => ({
  takesSubject: vi.fn(() => "takes_subject_sql"),
  assignmentState: (input: { dueAt: Date; now: Date; marked: number; studentCount: number }) => {
    if (input.studentCount > 0 && input.marked >= input.studentCount) {
      return "done";
    }
    if (input.dueAt.getTime() > input.now.getTime()) {
      return "open";
    }
    return "to_mark";
  },
}));

const SUBJECT_CN = "11111111-1111-4111-8111-111111111111";
const SUBJECT_OS = "22222222-2222-4222-8222-222222222222";
const DIV_CSIT_1 = "33333333-3333-4333-8333-333333333331";
const DIV_CSIT_2 = "33333333-3333-4333-8333-333333333332";
const USER_ID = "44444444-4444-4444-8444-444444444444";

const CLASS_CN_2: FacultyClassRef = {
  subjectId: SUBJECT_CN,
  subjectCode: "CSIT-501",
  subjectName: "Computer Networking",
  subjectShort: "CN",
  colorIndex: 1,
  divisionId: DIV_CSIT_2,
  divisionName: "CSIT-2",
  programCode: "CSIT",
  semester: 5,
};

const CLASS_OS_1: FacultyClassRef = {
  subjectId: SUBJECT_OS,
  subjectCode: "CSIT-502",
  subjectName: "Operating Systems",
  subjectShort: "OS",
  colorIndex: 2,
  divisionId: DIV_CSIT_1,
  divisionName: "CSIT-1",
  programCode: "CSIT",
  semester: 5,
};

const FACULTY: SessionFaculty = {
  userId: USER_ID,
  name: "Prof. Sharma",
  email: "sharma@college.edu",
  teaching: [CLASS_CN_2, CLASS_OS_1],
};

function collectAllKeys(value: unknown, keys: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectAllKeys(item, keys);
    }
    return keys;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      keys.push(key);
      collectAllKeys(nested, keys);
    }
  }
  return keys;
}

describe("faculty classes queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectQueue.length = 0;
    selectedProjections.length = 0;
  });

  describe("getFacultyClasses", () => {
    it("returns an empty array without querying when faculty teaches no classes", async () => {
      const result = await getFacultyClasses({ ...FACULTY, teaching: [] });

      expect(result).toEqual([]);
      expect(mockSelect).not.toHaveBeenCalled();
    });

    it("loads all taught classes in 5 parallel queries and preserves f.teaching order", async () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const futureDate = new Date(Date.now() + 48 * 60 * 60 * 1000);

      selectQueue.push(
        // 1. class students
        [
          { subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, studentId: "s1" },
          { subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, studentId: "s2" },
          { subjectId: SUBJECT_OS, divisionId: DIV_CSIT_1, studentId: "s3" },
        ],
        // 2. units + topics
        [
          { subjectId: SUBJECT_CN, unitId: "u1", topicId: "t1", topicTitle: "TCP" },
          { subjectId: SUBJECT_CN, unitId: "u1", topicId: "t2", topicTitle: "UDP" },
          { subjectId: SUBJECT_OS, unitId: "u2", topicId: "t3", topicTitle: "Paging" },
        ],
        // 3. covered (studentId, topicId) pairs
        [
          { studentId: "s1", topicId: "t1" },
          { studentId: "s1", topicId: "t2" },
        ],
        // 4. assignments
        [
          { assignmentId: "a1", subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, dueAt: pastDate },
          { assignmentId: "a2", subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, dueAt: futureDate },
          { assignmentId: "a3", subjectId: SUBJECT_OS, divisionId: DIV_CSIT_1, dueAt: pastDate },
        ],
        // 5. past-due marks
        [{ assignmentId: "a1", subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, markedCount: 1 }],
      );

      const cards = await getFacultyClasses(FACULTY);

      expect(mockSelect).toHaveBeenCalledTimes(5);
      // Privacy check: covered-pairs query selects only studentId & topicId
      expect(Object.keys(selectedProjections[2] ?? {}).sort()).toEqual(["studentId", "topicId"]);

      expect(cards).toEqual([
        {
          ...CLASS_CN_2,
          studentCount: 2,
          averagePercent: 50, // s1 = 100%, s2 = 0% -> 50%
          bands: {
            not_started: 1,
            low: 0,
            in_progress: 0,
            mastered: 1,
          },
          lowestTopic: { title: "TCP", coveredPercent: 50 },
          openAssignments: 1,
          papersToMark: 1, // 2 students - 1 marked on a1
        },
        {
          ...CLASS_OS_1,
          studentCount: 1,
          averagePercent: 0,
          bands: {
            not_started: 1,
            low: 0,
            in_progress: 0,
            mastered: 0,
          },
          lowestTopic: { title: "Paging", coveredPercent: 0 },
          openAssignments: 0,
          papersToMark: 1, // 1 student - 0 marked on a3
        },
      ]);
    });

    it("sets lowestTopic to null when every topic has at least 60% coverage or class is empty", async () => {
      selectQueue.push(
        [
          { subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, studentId: "s1" },
          { subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, studentId: "s2" },
        ],
        [
          { subjectId: SUBJECT_CN, unitId: "u1", topicId: "t1", topicTitle: "TCP" },
          { subjectId: SUBJECT_OS, unitId: "u2", topicId: "t2", topicTitle: "Paging" },
        ],
        [
          { studentId: "s1", topicId: "t1" },
          { studentId: "s2", topicId: "t1" },
        ],
        [],
        [],
      );

      const cards = await getFacultyClasses(FACULTY);

      expect(cards[0]?.bands).toEqual({
        not_started: 0,
        low: 0,
        in_progress: 0,
        mastered: 2,
      });
      expect(cards[0]?.lowestTopic).toBeNull();
      expect(cards[1]?.bands).toEqual({
        not_started: 0,
        low: 0,
        in_progress: 0,
        mastered: 0,
      });
      expect(cards[1]?.lowestTopic).toBeNull();
    });

    it("folds scoped quiz bests into class averages, bands, and lowestTopic with one grouped query", async () => {
      selectQueue.push(
        // 1. class students (s1/s2 in CN/CSIT-2, s3 in OS/CSIT-1)
        [
          { subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, studentId: "s1", userId: "u1" },
          { subjectId: SUBJECT_CN, divisionId: DIV_CSIT_2, studentId: "s2", userId: "u2" },
          { subjectId: SUBJECT_OS, divisionId: DIV_CSIT_1, studentId: "s3", userId: "u3" },
        ],
        // 2. units + topics
        [
          { subjectId: SUBJECT_CN, unitId: "u1", topicId: "t1", topicTitle: "TCP" },
          { subjectId: SUBJECT_CN, unitId: "u1", topicId: "t2", topicTitle: "UDP" },
          { subjectId: SUBJECT_OS, unitId: "u2", topicId: "t3", topicTitle: "Paging" },
        ],
        // 3. note coverage pairs: s1 has t1+t2, s2 has t1
        [
          { studentId: "s1", topicId: "t1" },
          { studentId: "s1", topicId: "t2" },
          { studentId: "s2", topicId: "t1" },
        ],
        // 4. assignments
        [],
        // 5. past-due marks
        [],
        // 6. getBestQuizScores grouped rows:
        //    s1 failed TCP (40) -> t1 uncovered; s2 passed TCP (80)
        //    s3 took whole-unit quiz in OS (80) without notes -> 0.3 * 80 = 24%
        [
          { userId: "u1", subjectId: SUBJECT_CN, unitId: "u1", topicId: "t1", bestScore: 40 },
          { userId: "u2", subjectId: SUBJECT_CN, unitId: "u1", topicId: "t1", bestScore: 80 },
          { userId: "u3", subjectId: SUBJECT_OS, unitId: "u2", topicId: null, bestScore: 80 },
        ],
      );

      const cards = await getFacultyClasses(FACULTY);

      // 5 base queries + 1 grouped quiz query (no N+1 per class)
      expect(mockSelect).toHaveBeenCalledTimes(6);

      // CN:
      //   s1: 1/2 covered (t1 failed) + quizAvg 40 -> round((0.7*0.5 + 0.3*0.4)*100) = 47% (in_progress)
      //   s2: 1/2 covered + quizAvg 80 -> round((0.7*0.5 + 0.3*0.8)*100) = 59% (in_progress)
      //   class avg = round((47 + 59) / 2) = 53%
      //   TCP covered by s2 only = 50% (< 60%), UDP covered by s1 only = 50% -> lowestTopic = TCP (50%)
      expect(cards[0]).toMatchObject({
        studentCount: 2,
        averagePercent: 53,
        bands: { not_started: 0, low: 0, in_progress: 2, mastered: 0 },
        lowestTopic: { title: "TCP", coveredPercent: 50 },
      });

      // OS:
      //   s3: 0/1 covered + whole-unit quiz 80 -> 24% (low)
      expect(cards[1]).toMatchObject({
        studentCount: 1,
        averagePercent: 24,
        bands: { not_started: 0, low: 1, in_progress: 0, mastered: 0 },
        lowestTopic: { title: "Paging", coveredPercent: 0 },
      });
    });
  });

  describe("getFacultyClassDetail", () => {
    it("returns null when subjectId or divisionId is not a valid UUID", async () => {
      expect(await getFacultyClassDetail(FACULTY, "not-a-uuid", DIV_CSIT_2)).toBeNull();
      expect(await getFacultyClassDetail(FACULTY, SUBJECT_CN, "bad-id")).toBeNull();
      expect(mockSelect).not.toHaveBeenCalled();
    });

    it("returns null when the teacher does not teach the class", async () => {
      expect(await getFacultyClassDetail(FACULTY, SUBJECT_CN, DIV_CSIT_1)).toBeNull();
      expect(mockSelect).not.toHaveBeenCalled();
    });

    it("scopes multi-division assignment counts to this division and exposes no note keys", async () => {
      const nowIso = "2026-12-23T12:00:00.000Z";
      const pastDueIso = "2026-12-20T12:00:00.000Z";
      const futureDueIso = "2026-12-28T12:00:00.000Z";

      // Multi-division assignment whose combined totals (60 students, 50 marked) must NOT leak into CSIT-2 (2 students)
      const sharedPastAssignment: FacultyAssignmentRow = {
      description: "",
      averageMarks: null,
      marksCount: 0,
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        title: "TCP Congestion Control",
        subjectId: SUBJECT_CN,
        subjectCode: "CSIT-501",
        subjectName: "Computer Networking",
        subjectShort: "CN",
        colorIndex: 1,
        unitLabel: "1 · Transport",
        dueAt: pastDueIso,
        maxMarks: 20,
        divisions: [
          { id: DIV_CSIT_1, name: "CSIT-1" },
          { id: DIV_CSIT_2, name: "CSIT-2" },
        ],
        studentCount: 60,
        submitted: 40,
        late: 5,
        notSubmitted: 5,
        marked: 50,
        state: "to_mark",
        canEdit: false,
      };

      const futureAssignment: FacultyAssignmentRow = {
      description: "",
      averageMarks: null,
      marksCount: 0,
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
        title: "Routing Protocols Lab",
        subjectId: SUBJECT_CN,
        subjectCode: "CSIT-501",
        subjectName: "Computer Networking",
        subjectShort: "CN",
        colorIndex: 1,
        unitLabel: null,
        dueAt: futureDueIso,
        maxMarks: 10,
        divisions: [{ id: DIV_CSIT_2, name: "CSIT-2" }],
        studentCount: 2,
        submitted: 0,
        late: 0,
        notSubmitted: 0,
        marked: 0,
        state: "open",
        canEdit: true,
      };

      mockGetFacultyAssignments.mockResolvedValueOnce({
        now: nowIso,
        items: [sharedPastAssignment, futureAssignment],
      });

      selectQueue.push(
        // 1. students in class
        [
          { studentId: "s1", fullName: "Aarav Patel", enrollmentNo: "23CSIT001" },
          { studentId: "s2", fullName: "Diya Shah", enrollmentNo: "23CSIT002" },
        ],
        // 2. units + topics
        [
          {
            unitId: "u1",
            unitOrder: 1,
            unitTitle: "Transport",
            topicId: "t1",
            topicOrder: 1,
            topicTitle: "TCP",
          },
          {
            unitId: "u1",
            unitOrder: 1,
            unitTitle: "Transport",
            topicId: "t2",
            topicOrder: 2,
            topicTitle: "UDP",
          },
        ],
        // 3. covered pairs
        [{ studentId: "s1", topicId: "t1" }],
        // 4. marks in this division
        [
          {
            assignmentId: sharedPastAssignment.id,
            studentId: "s1",
            status: "submitted",
          },
          {
            assignmentId: sharedPastAssignment.id,
            studentId: "s2",
            status: "late",
          },
        ],
      );

      const detail = await getFacultyClassDetail(FACULTY, SUBJECT_CN, DIV_CSIT_2);

      expect(detail).not.toBeNull();
      if (!detail) {
        return;
      }

      // Covered-pairs query must only project studentId and topicId
      expect(Object.keys(selectedProjections[2] ?? {}).sort()).toEqual(["studentId", "topicId"]);

      // Multi-division assignment is recomputed for CSIT-2 alone: 2/2 marked -> "done"
      expect(detail.assignments[0]).toMatchObject({
        id: sharedPastAssignment.id,
        studentCount: 2,
        submitted: 1,
        late: 1,
        notSubmitted: 0,
        marked: 2,
        state: "done",
      });
      expect(detail.openAssignments).toBe(1);
      expect(detail.papersToMark).toBe(0);
      expect(detail.averagePercent).toBe(25); // s1 = 50%, s2 = 0% -> 25%
      expect(detail.bands).toEqual({
        not_started: 1,
        low: 0,
        in_progress: 1,
        mastered: 0,
      });
      expect(detail.lowestTopic).toEqual({
        title: "UDP",
        coveredPercent: 0,
      });
      expect(detail.roster).toEqual([
        {
          studentId: "s1",
          fullName: "Aarav Patel",
          enrollmentNo: "23CSIT001",
          submitted: 1,
          late: 0,
          notSubmitted: 0,
          unmarked: 0,
          work: [
            {
              assignmentId: sharedPastAssignment.id,
              title: "TCP Congestion Control",
              dueAt: pastDueIso,
              status: "submitted",
            },
          ],
        },
        {
          studentId: "s2",
          fullName: "Diya Shah",
          enrollmentNo: "23CSIT002",
          submitted: 0,
          late: 1,
          notSubmitted: 0,
          unmarked: 0,
          work: [
            {
              assignmentId: sharedPastAssignment.id,
              title: "TCP Congestion Control",
              dueAt: pastDueIso,
              status: "late",
            },
          ],
        },
      ]);

      // Privacy invariant: no key anywhere in the class detail result may contain "note"
      const allKeys = collectAllKeys(detail);
      const noteKeys = allKeys.filter((key) => key.toLowerCase().includes("note"));
      expect(noteKeys).toEqual([]);
    });

    it("orders roster work newest first with null for unmarked past-due assignments and matching counts", async () => {
      const nowIso = "2026-12-23T12:00:00.000Z";
      const olderPastIso = "2026-12-10T12:00:00.000Z";
      const newerPastIso = "2026-12-20T12:00:00.000Z";
      const futureIso = "2026-12-28T12:00:00.000Z";

      const makeRow = (id: string, title: string, dueAt: string): FacultyAssignmentRow => ({
        id,
        title,
        subjectId: SUBJECT_CN,
        subjectCode: "CSIT-501",
        subjectName: "Computer Networking",
        subjectShort: "CN",
        colorIndex: 1,
        unitLabel: null,
        dueAt,
        maxMarks: 10,
        divisions: [{ id: DIV_CSIT_2, name: "CSIT-2" }],
        studentCount: 2,
        submitted: 0,
        late: 0,
        notSubmitted: 0,
        marked: 0,
        state: "to_mark",
        canEdit: true,
        description: "",
        averageMarks: null,
        marksCount: 0,
      });

      mockGetFacultyAssignments.mockResolvedValueOnce({
        now: nowIso,
        items: [
          makeRow("a-older", "Older Sheet", olderPastIso),
          makeRow("a-future", "Upcoming Sheet", futureIso),
          makeRow("a-newer", "Newer Sheet", newerPastIso),
        ],
      });

      selectQueue.push(
        [
          { studentId: "s1", fullName: "Aarav Patel", enrollmentNo: "23CSIT001" },
          { studentId: "s2", fullName: "Diya Shah", enrollmentNo: "23CSIT002" },
        ],
        [],
        [],
        [
          { assignmentId: "a-older", studentId: "s1", status: "not_submitted" },
          { assignmentId: "a-newer", studentId: "s1", status: "submitted" },
          { assignmentId: "a-older", studentId: "s2", status: "late" },
        ],
      );

      const detail = await getFacultyClassDetail(FACULTY, SUBJECT_CN, DIV_CSIT_2);
      expect(detail).not.toBeNull();
      if (!detail) return;

      expect(detail.roster).toEqual([
        {
          studentId: "s1",
          fullName: "Aarav Patel",
          enrollmentNo: "23CSIT001",
          submitted: 1,
          late: 0,
          notSubmitted: 1,
          unmarked: 0,
          work: [
            { assignmentId: "a-newer", title: "Newer Sheet", dueAt: newerPastIso, status: "submitted" },
            { assignmentId: "a-older", title: "Older Sheet", dueAt: olderPastIso, status: "not_submitted" },
          ],
        },
        {
          studentId: "s2",
          fullName: "Diya Shah",
          enrollmentNo: "23CSIT002",
          submitted: 0,
          late: 1,
          notSubmitted: 0,
          unmarked: 1,
          work: [
            { assignmentId: "a-newer", title: "Newer Sheet", dueAt: newerPastIso, status: null },
            { assignmentId: "a-older", title: "Older Sheet", dueAt: olderPastIso, status: "late" },
          ],
        },
      ]);

      for (const row of detail.roster) {
        expect(row.submitted).toBe(row.work.filter((w) => w.status === "submitted").length);
        expect(row.late).toBe(row.work.filter((w) => w.status === "late").length);
        expect(row.notSubmitted).toBe(row.work.filter((w) => w.status === "not_submitted").length);
        expect(row.unmarked).toBe(row.work.filter((w) => w.status === null).length);
      }
    });

    it("computes division-only averageMarks and marksCount from submitted and late papers", async () => {
      const nowIso = "2026-12-23T12:00:00.000Z";
      const dueIso = "2026-12-20T12:00:00.000Z";

      const multiDivGraded: FacultyAssignmentRow = {
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
        title: "Socket Lab",
        subjectId: SUBJECT_CN,
        subjectCode: "CSIT-501",
        subjectName: "Computer Networking",
        subjectShort: "CN",
        colorIndex: 1,
        unitLabel: null,
        dueAt: dueIso,
        maxMarks: 20,
        divisions: [
          { id: DIV_CSIT_1, name: "CSIT-1" },
          { id: DIV_CSIT_2, name: "CSIT-2" },
        ],
        studentCount: 60,
        submitted: 35,
        late: 5,
        notSubmitted: 2,
        marked: 42,
        state: "to_mark",
        canEdit: false,
        description: "",
        // Combined average across CSIT-1 and CSIT-2 from getFacultyAssignments
        averageMarks: 17.5,
        marksCount: 40,
      };

      const multiDivUnmarkedHere: FacultyAssignmentRow = {
        ...multiDivGraded,
        id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
        title: "DNS Lab",
        // Marks exist in CSIT-1, but none in CSIT-2
        averageMarks: 19,
        marksCount: 25,
      };

      mockGetFacultyAssignments.mockResolvedValueOnce({
        now: nowIso,
        items: [multiDivGraded, multiDivUnmarkedHere],
      });

      selectQueue.push(
        [
          { studentId: "s1", fullName: "Aarav Patel", enrollmentNo: "23CSIT001" },
          { studentId: "s2", fullName: "Diya Shah", enrollmentNo: "23CSIT002" },
          { studentId: "s3", fullName: "Kabir Mehta", enrollmentNo: "23CSIT003" },
          { studentId: "s4", fullName: "Meera Nair", enrollmentNo: "23CSIT004" },
        ],
        [],
        [],
        [
          { assignmentId: multiDivGraded.id, studentId: "s1", status: "submitted", marks: 11 },
          { assignmentId: multiDivGraded.id, studentId: "s2", status: "late", marks: 14 },
          { assignmentId: multiDivGraded.id, studentId: "s3", status: "submitted", marks: null },
          { assignmentId: multiDivGraded.id, studentId: "s4", status: "not_submitted", marks: 5 },
          { assignmentId: multiDivUnmarkedHere.id, studentId: "s1", status: "submitted", marks: null },
        ],
      );

      const detail = await getFacultyClassDetail(FACULTY, SUBJECT_CN, DIV_CSIT_2);
      expect(detail).not.toBeNull();
      if (!detail) return;

      expect(mockSelect).toHaveBeenCalledTimes(4);
      expect(selectedProjections[3]).toHaveProperty("marks");

      expect(detail.assignments[0]).toMatchObject({
        id: multiDivGraded.id,
        marksCount: 2,
        averageMarks: 12.5,
      });

      expect(detail.assignments[1]).toMatchObject({
        id: multiDivUnmarkedHere.id,
        marksCount: 0,
        averageMarks: null,
      });
    });

    it("applies scoped quiz bests to unit and topic progress without leaking student-level quiz or note keys", async () => {
      const nowIso = "2026-12-23T12:00:00.000Z";
      mockGetFacultyAssignments.mockResolvedValueOnce({
        now: nowIso,
        items: [],
      });

      selectQueue.push(
        // 1. students in class
        [
          { studentId: "s1", userId: "u1", fullName: "Aarav Patel", enrollmentNo: "23CSIT001" },
          { studentId: "s2", userId: "u2", fullName: "Diya Shah", enrollmentNo: "23CSIT002" },
        ],
        // 2. units + topics
        [
          {
            unitId: "u1",
            unitOrder: 1,
            unitTitle: "Transport",
            topicId: "t1",
            topicOrder: 1,
            topicTitle: "TCP",
          },
          {
            unitId: "u1",
            unitOrder: 1,
            unitTitle: "Transport",
            topicId: "t2",
            topicOrder: 2,
            topicTitle: "UDP",
          },
        ],
        // 3. note pairs: s1 has t1+t2, s2 has t1
        [
          { studentId: "s1", topicId: "t1" },
          { studentId: "s1", topicId: "t2" },
          { studentId: "s2", topicId: "t1" },
        ],
        // 4. assignment marks
        [],
        // 5. getBestQuizScores grouped rows for class students
        [
          { userId: "u1", subjectId: SUBJECT_CN, unitId: "u1", topicId: "t1", bestScore: 40 },
          { userId: "u2", subjectId: SUBJECT_CN, unitId: "u1", topicId: null, bestScore: 100 },
        ],
      );

      const detail = await getFacultyClassDetail(FACULTY, SUBJECT_CN, DIV_CSIT_2);
      expect(detail).not.toBeNull();
      if (!detail) return;

      expect(mockSelect).toHaveBeenCalledTimes(5);
      // s1: 1/2 covered (t1 failed 40%) + avg 40 -> 47%
      // s2: 1/2 covered + whole-unit quiz 100 -> 65%
      // class avg = round((47 + 65) / 2) = 56%
      expect(detail.averagePercent).toBe(56);
      expect(detail.bands).toEqual({
        not_started: 0,
        low: 0,
        in_progress: 2,
        mastered: 0,
      });
      expect(detail.units).toEqual([
        {
          id: "u1",
          order: 1,
          title: "Transport",
          averagePercent: 56,
          topics: [
            { id: "t1", order: 1, title: "TCP", coveredPercent: 50 },
            { id: "t2", order: 2, title: "UDP", coveredPercent: 50 },
          ],
        },
      ]);

      const allKeys = collectAllKeys(detail);
      expect(allKeys.filter((k) => k.toLowerCase().includes("note"))).toEqual([]);
      expect(allKeys.filter((k) => k.toLowerCase().includes("quiz"))).toEqual([]);
    });
  });
});
