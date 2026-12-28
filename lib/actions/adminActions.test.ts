import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  advanceDivisionSemester,
  createDivision,
  updateDivisionName,
} from "./adminClasses";
import { commitCsvImport, previewCsvImport } from "./adminCsvImport";
import { createStudent, setStudentStatus, updateStudent } from "./adminStudents";
import {
  addTopic,
  addUnit,
  createSubject,
  deleteTopic,
  deleteUnit,
  moveTopic,
  moveUnit,
  renameTopic,
  renameUnit,
  updateSubjectAndPlans,
} from "./adminSyllabus";
import {
  createTeacher,
  removeAllTeacherClasses,
  updateTeacher,
} from "./adminTeachers";

vi.mock("server-only", () => ({}));

const mockGetSessionAdmin = vi.fn();
vi.mock("@/lib/auth/admin", () => ({
  getSessionAdmin: () => mockGetSessionAdmin(),
}));

const mockRevalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string, type?: string) => mockRevalidatePath(path, type),
}));

const mockSelectLimit = vi.fn();
const mockSelectWhere = vi.fn(() => ({ limit: mockSelectLimit }));
const mockSelectFrom = vi.fn(() => ({ where: mockSelectWhere }));
const mockSelect = vi.fn(() => ({ from: mockSelectFrom }));

const mockUpdateReturning = vi.fn();
const mockUpdateWhere = vi.fn(() => ({ returning: mockUpdateReturning }));
const mockUpdateSet = vi.fn(() => ({ where: mockUpdateWhere }));
const mockUpdate = vi.fn(() => ({ set: mockUpdateSet }));

const mockBatch = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    select: () => mockSelect(),
    update: () => mockUpdate(),
    batch: (stmts: unknown[]) => mockBatch(stmts),
  },
}));

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const ADMIN_SESSION = {
  userId: "99999999-9999-4999-8999-999999999999",
  name: "HOD CSIT",
  email: "admin@weave.test",
};

describe("admin actions authorization and guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSessionAdmin.mockResolvedValue(null);
  });

  it("refuses every admin action when getSessionAdmin returns null", async () => {
    const calls = [
      createStudent({
        fullName: "Test Student",
        email: "t@college.ac.in",
        enrollmentNo: "0827CI241001",
        divisionId: VALID_UUID,
      }),
      updateStudent({
        id: VALID_UUID,
        fullName: "Test Student",
        email: "t@college.ac.in",
        enrollmentNo: "0827CI241001",
        divisionId: VALID_UUID,
      }),
      setStudentStatus({ id: VALID_UUID, status: "inactive" }),
      createTeacher({ name: "Prof. A", email: "a@college.ac.in", classes: [] }),
      updateTeacher({ id: VALID_UUID, name: "Prof. A", email: "a@college.ac.in", classes: [] }),
      removeAllTeacherClasses(VALID_UUID),
      createSubject({
        code: "CSIT-501",
        name: "CN",
        shortName: "CN",
        colorToken: "subject-1",
        placements: [
          {
            programId: VALID_UUID,
            semester: 5,
            order: 1,
            kind: "core",
            electiveGroup: null,
          },
        ],
      }),
      updateSubjectAndPlans({
        id: VALID_UUID,
        code: "CSIT-501",
        name: "CN",
        shortName: "CN",
        colorToken: "subject-1",
        placements: [
          {
            programId: VALID_UUID,
            semester: 5,
            order: 1,
            kind: "core",
            electiveGroup: null,
          },
        ],
      }),
      addUnit({ subjectId: VALID_UUID, title: "Unit 1" }),
      renameUnit({ unitId: VALID_UUID, title: "Unit 1" }),
      moveUnit({ unitId: VALID_UUID, direction: "up" }),
      deleteUnit(VALID_UUID),
      addTopic({ unitId: VALID_UUID, title: "Topic 1" }),
      renameTopic({ topicId: VALID_UUID, title: "Topic 1" }),
      moveTopic({ topicId: VALID_UUID, direction: "down" }),
      deleteTopic(VALID_UUID),
      createDivision({
        programId: VALID_UUID,
        name: "CSIT-1",
        admissionYear: 2024,
        currentSemester: 5,
      }),
      updateDivisionName({ id: VALID_UUID, name: "CSIT-1" }),
      advanceDivisionSemester({ id: VALID_UUID, expectedSemester: 5 }),
      previewCsvImport({ kind: "students", csvText: "a,b" }),
      commitCsvImport({ kind: "students", csvText: "a,b", skipProblems: false }),
    ];

    const results = await Promise.all(calls);
    for (const res of results) {
      expect(res).toEqual({
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Please sign in again.",
        },
      });
    }
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockBatch).not.toHaveBeenCalled();
  });

  it("blocks advancing semester 8 and detects double-click semester conflicts", async () => {
    mockGetSessionAdmin.mockResolvedValue(ADMIN_SESSION);

    // Rejects expectedSemester = 8 at validation before DB query
    const sem8 = await advanceDivisionSemester({ id: VALID_UUID, expectedSemester: 8 });
    expect(sem8.ok).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();

    // Rejects if DB already at semester 8
    mockSelectLimit.mockResolvedValueOnce([{ id: VALID_UUID, currentSemester: 8 }]);
    const already8 = await advanceDivisionSemester({ id: VALID_UUID, expectedSemester: 7 });
    expect(already8).toEqual({
      ok: false,
      error: {
        code: "MAX_SEMESTER",
        message: "Semester 8 can't move to another semester.",
      },
    });

    // Rejects double-click / concurrent move when WHERE current_semester = expected matches 0 rows
    mockSelectLimit.mockResolvedValueOnce([{ id: VALID_UUID, currentSemester: 6 }]);
    mockUpdateReturning.mockResolvedValueOnce([]);
    const conflict = await advanceDivisionSemester({ id: VALID_UUID, expectedSemester: 5 });
    expect(conflict).toEqual({
      ok: false,
      error: {
        code: "SEMESTER_CONFLICT",
        message: "This class was already moved. Refresh and check its current semester.",
      },
    });

    // Succeeds when current_semester matches expectedSemester
    mockSelectLimit.mockResolvedValueOnce([{ id: VALID_UUID, currentSemester: 5 }]);
    mockUpdateReturning.mockResolvedValueOnce([{ id: VALID_UUID, currentSemester: 6 }]);
    const moved = await advanceDivisionSemester({ id: VALID_UUID, expectedSemester: 5 });
    expect(moved).toEqual({ ok: true, data: { newSemester: 6 } });
    expect(mockRevalidatePath).toHaveBeenCalled();
  });
});
