import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildAssignmentMarksCsv,
  buildClassMarksCsv,
  buildCsv,
  buildExportFilename,
  formatCsvCell,
  UTF8_BOM,
} from "@/components/faculty/export/csv";
import type { FacultyClassRef } from "@/components/faculty/types";
import type { SessionFaculty } from "@/lib/auth/faculty";
import { exportAssignmentMarksCsv, exportClassMarksCsv } from "./facultyExport";

type SelectBuilder = {
  from: () => SelectBuilder;
  innerJoin: () => SelectBuilder;
  leftJoin: () => SelectBuilder;
  where: () => SelectBuilder;
  orderBy: () => SelectBuilder;
  getSQL: () => unknown;
  then: <TResult1 = unknown, TResult2 = never>(
    onFulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onRejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ) => Promise<TResult1 | TResult2>;
};

const mocks = vi.hoisted(() => {
  const selectQueue: unknown[] = [];
  let awaitedSelectCount = 0;

  const makeSelectBuilder = (): SelectBuilder => {
    const builder: SelectBuilder = {
      from: () => builder,
      innerJoin: () => builder,
      leftJoin: () => builder,
      where: () => builder,
      orderBy: () => builder,
      getSQL: () => "mock_subquery",
      then: (onFulfilled, onRejected) => {
        awaitedSelectCount += 1;
        const next = selectQueue.shift() ?? [];
        return Promise.resolve(next).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };

  return {
    selectQueue,
    getAwaitedSelectCount: () => awaitedSelectCount,
    getSessionFaculty: vi.fn(),
    select: vi.fn(() => makeSelectBuilder()),
    reset: () => {
      selectQueue.length = 0;
      awaitedSelectCount = 0;
    },
  };
});

vi.mock("server-only", () => ({}));

vi.mock("@/lib/auth/faculty", () => ({
  getSessionFaculty: () => mocks.getSessionFaculty(),
  canTeach: (
    f: Pick<SessionFaculty, "teaching">,
    subjectId: string,
    divisionId: string,
  ): boolean =>
    f.teaching.some((cls) => cls.subjectId === subjectId && cls.divisionId === divisionId),
}));

vi.mock("@/lib/db", () => ({
  db: {
    select: () => mocks.select(),
  },
}));

vi.mock("@/lib/db/queries/faculty/shared", async () => {
  const { sql } = await import("drizzle-orm");
  return {
    takesSubject: () => sql`true`,
  };
});

const USER_ID = "10000000-0000-4000-8000-000000000001";
const SUBJ_CN = "20000000-0000-4000-8000-000000000001";
const SUBJ_OS = "20000000-0000-4000-8000-000000000002";
const DIV_CSIT1 = "30000000-0000-4000-8000-000000000001";
const DIV_CSIT2 = "30000000-0000-4000-8000-000000000002";
const ASGN_1 = "40000000-0000-4000-8000-000000000001";
const ASGN_2 = "40000000-0000-4000-8000-000000000002";
const ASGN_3 = "40000000-0000-4000-8000-000000000003";
const STU_1 = "60000000-0000-4000-8000-000000000001";
const STU_2 = "60000000-0000-4000-8000-000000000002";

const CN_CSIT1: FacultyClassRef = {
  subjectId: SUBJ_CN,
  subjectCode: "CSIT-501",
  subjectName: "Computer Networking",
  subjectShort: "CN",
  colorIndex: 1,
  divisionId: DIV_CSIT1,
  divisionName: "CSIT-1",
  programCode: "CSIT",
  semester: 5,
};

function makeFaculty(teaching: FacultyClassRef[] = [CN_CSIT1]): SessionFaculty {
  return {
    userId: USER_ID,
    name: "Prof. Sharma",
    email: "sharma@college.edu",
    teaching,
  };
}

describe("pure CSV builder", () => {
  it("writes UTF-8 BOM, CRLF line endings, and RFC 4180 quoting", () => {
    const csv = buildCsv(
      ["Name", "Note, \"Quoted\""],
      [
        ["Aarav, Patel", 'Said "ok"\nNext line'],
        ["Diya", "Simple"],
      ],
    );

    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);

    const body = csv.slice(UTF8_BOM.length);
    expect(body).toBe(
      'Name,"Note, ""Quoted"""\r\n"Aarav, Patel","Said ""ok""\nNext line"\r\nDiya,Simple\r\n',
    );
  });

  it("neutralises formula injection triggers (= + - @ tab CR)", () => {
    expect(formatCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(formatCsvCell("+1+1")).toBe("'+1+1");
    expect(formatCsvCell("-cmd")).toBe("'-cmd");
    expect(formatCsvCell("@SUM(1,2)")).toBe('"\'@SUM(1,2)"');
    expect(formatCsvCell("\t123")).toBe("'\t123");
    expect(formatCsvCell("\r123")).toBe('"\'\r123"');
    expect(formatCsvCell(0)).toBe("0");
    expect(formatCsvCell(null)).toBe("");
  });

  it("builds safe lowercase export filenames", () => {
    expect(buildExportFilename("CN", "TCP / IP Lab #1", "marks")).toBe(
      "cn-tcp-ip-lab-1-marks.csv",
    );
    expect(buildExportFilename("---", "")).toBe("marks-export.csv");
  });

  it("formats one-assignment and class CSVs with exact headers and cell rules", () => {
    const single = buildAssignmentMarksCsv({
      subjectShort: "CN",
      title: "TCP Lab",
      maxMarks: 20,
      students: [
        {
          enrollmentNo: "0827CI221001",
          fullName: "Aarav Patel",
          divisionName: "CSIT-1",
          status: "submitted",
          marks: 0,
          remark: "=CMD()",
        },
        {
          enrollmentNo: "0827CI221002",
          fullName: "Diya Verma",
          divisionName: "CSIT-1",
          status: "not_submitted",
          marks: 10,
          remark: "Absent",
        },
        {
          enrollmentNo: "0827CI221003",
          fullName: "Kabir Mehta",
          divisionName: "CSIT-1",
          status: null,
          marks: null,
          remark: "Should hide",
        },
      ],
    });

    expect(single.filename).toBe("cn-tcp-lab-marks.csv");
    expect(single.csv).toBe(
      UTF8_BOM +
        [
          "Enrollment no,Name,Class,Status,Marks,Max marks,Remark",
          "0827CI221001,Aarav Patel,CSIT-1,Submitted,0,20,'=CMD()",
          "0827CI221002,Diya Verma,CSIT-1,Not submitted,,20,Absent",
          "0827CI221003,Kabir Mehta,CSIT-1,Not marked,,20,",
        ].join("\r\n") +
        "\r\n",
    );

    const cls = buildClassMarksCsv({
      subjectShort: "CN",
      divisionName: "CSIT-1",
      assignments: [
        { id: ASGN_1, title: "Lab 1", maxMarks: 20 },
        { id: ASGN_2, title: "Lab 2", maxMarks: null },
        { id: ASGN_3, title: "Lab 3", maxMarks: 30 },
      ],
      students: [
        { studentId: STU_1, enrollmentNo: "0827CI221001", fullName: "Aarav Patel" },
        { studentId: STU_2, enrollmentNo: "0827CI221002", fullName: "Diya Verma" },
      ],
      marks: [
        { studentId: STU_1, assignmentId: ASGN_1, status: "submitted", marks: 18 },
        { studentId: STU_1, assignmentId: ASGN_2, status: "submitted", marks: null },
        { studentId: STU_1, assignmentId: ASGN_3, status: "late", marks: 25 },
        { studentId: STU_2, assignmentId: ASGN_1, status: "not_submitted", marks: null },
        { studentId: STU_2, assignmentId: ASGN_3, status: "submitted", marks: 0 },
      ],
    });

    expect(cls.filename).toBe("cn-csit-1-marks.csv");
    expect(cls.csv).toBe(
      UTF8_BOM +
        [
          "Enrollment no,Name,Lab 1 (20),Lab 2,Lab 3 (30),Total marks,Total max",
          "0827CI221001,Aarav Patel,18,Submitted,25,43,50",
          "0827CI221002,Diya Verma,Not submitted,Not marked,0,0,50",
        ].join("\r\n") +
        "\r\n",
    );
  });
});

describe("facultyExport server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reset();
  });

  it("refuses unauthenticated callers", async () => {
    mocks.getSessionFaculty.mockResolvedValue(null);

    expect(await exportAssignmentMarksCsv(ASGN_1)).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in again." },
    });
    expect(
      await exportClassMarksCsv({ subjectId: SUBJ_CN, divisionId: DIV_CSIT1 }),
    ).toEqual({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Please sign in again." },
    });
    expect(mocks.getAwaitedSelectCount()).toBe(0);
  });

  it("validates UUID inputs with Zod before touching the database", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty());

    const badAssignment = await exportAssignmentMarksCsv("not-a-uuid");
    expect(badAssignment.ok).toBe(false);
    if (!badAssignment.ok) {
      expect(badAssignment.error.code).toBe("INVALID_INPUT");
    }

    const badClass = await exportClassMarksCsv({
      subjectId: "bad",
      divisionId: DIV_CSIT1,
    });
    expect(badClass.ok).toBe(false);
    if (!badClass.ok) {
      expect(badClass.error.code).toBe("INVALID_INPUT");
    }

    expect(mocks.getAwaitedSelectCount()).toBe(0);
  });

  it("refuses exporting an assignment or class the teacher does not teach", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));

    // Assignment exists only for CSIT-2 (untaught)
    mocks.selectQueue.push([
      {
        assignmentId: ASGN_1,
        assignmentTitle: "TCP Lab",
        maxMarks: 20,
        subjectId: SUBJ_CN,
        subjectShort: "CN",
        divisionId: DIV_CSIT2,
        divisionName: "CSIT-2",
        studentId: null,
        enrollmentNo: null,
        fullName: null,
        status: null,
        marks: null,
        remark: null,
      },
    ]);

    const deniedAssignment = await exportAssignmentMarksCsv(ASGN_1);
    expect(deniedAssignment).toEqual({
      ok: false,
      error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
    });
    expect(mocks.getAwaitedSelectCount()).toBe(1);

    // Untaught subject / division for class export -> zero DB queries
    const deniedSubject = await exportClassMarksCsv({
      subjectId: SUBJ_OS,
      divisionId: DIV_CSIT1,
    });
    expect(deniedSubject).toEqual({
      ok: false,
      error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
    });

    const deniedDivision = await exportClassMarksCsv({
      subjectId: SUBJ_CN,
      divisionId: DIV_CSIT2,
    });
    expect(deniedDivision).toEqual({
      ok: false,
      error: { code: "NOT_YOUR_CLASS", message: "You don't teach this class." },
    });
    expect(mocks.getAwaitedSelectCount()).toBe(1);
  });

  it("returns NOT_FOUND when an assignment does not exist", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
    mocks.selectQueue.push([]);

    const res = await exportAssignmentMarksCsv(ASGN_1);
    expect(res).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "Assignment not found." },
    });
    expect(mocks.getAwaitedSelectCount()).toBe(1);
  });

  it("exports one assignment in a single query scoped strictly to taught divisions", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
    mocks.selectQueue.push([
      {
        assignmentId: ASGN_1,
        assignmentTitle: "TCP Lab",
        maxMarks: 20,
        subjectId: SUBJ_CN,
        subjectShort: "CN",
        divisionId: DIV_CSIT1,
        divisionName: "CSIT-1",
        studentId: STU_1,
        enrollmentNo: "0827CI221001",
        fullName: "Aarav Patel",
        status: "submitted",
        marks: 19,
        remark: "+Well done",
      },
      // CSIT-2 row (untaught) must be excluded even if present in join
      {
        assignmentId: ASGN_1,
        assignmentTitle: "TCP Lab",
        maxMarks: 20,
        subjectId: SUBJ_CN,
        subjectShort: "CN",
        divisionId: DIV_CSIT2,
        divisionName: "CSIT-2",
        studentId: STU_2,
        enrollmentNo: "0827CI221099",
        fullName: "Other Division",
        status: "submitted",
        marks: 12,
        remark: null,
      },
    ]);

    const res = await exportAssignmentMarksCsv(ASGN_1);
    expect(mocks.getAwaitedSelectCount()).toBe(1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.filename).toBe("cn-tcp-lab-marks.csv");
    expect(res.data.csv).toBe(
      UTF8_BOM +
        [
          "Enrollment no,Name,Class,Status,Marks,Max marks,Remark",
          "0827CI221001,Aarav Patel,CSIT-1,Submitted,19,20,'+Well done",
        ].join("\r\n") +
        "\r\n",
    );
  });

  it("exports a whole class in a single query with chronological assignment columns and totals", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
    mocks.selectQueue.push([
      {
        studentId: STU_1,
        enrollmentNo: "0827CI221001",
        fullName: "Aarav Patel",
        assignmentId: ASGN_2,
        assignmentTitle: "Lab 2",
        maxMarks: 30,
        dueAt: new Date("2026-12-20T11:30:00.000Z"),
        assignmentCreatedAt: new Date("2026-12-10T10:00:00.000Z"),
        status: "late",
        marks: 24,
      },
      {
        studentId: STU_1,
        enrollmentNo: "0827CI221001",
        fullName: "Aarav Patel",
        assignmentId: ASGN_1,
        assignmentTitle: "Lab 1",
        maxMarks: 20,
        dueAt: new Date("2026-12-15T11:30:00.000Z"),
        assignmentCreatedAt: new Date("2026-12-05T10:00:00.000Z"),
        status: "submitted",
        marks: 18,
      },
      {
        studentId: STU_2,
        enrollmentNo: "0827CI221002",
        fullName: "Diya Verma",
        assignmentId: ASGN_1,
        assignmentTitle: "Lab 1",
        maxMarks: 20,
        dueAt: new Date("2026-12-15T11:30:00.000Z"),
        assignmentCreatedAt: new Date("2026-12-05T10:00:00.000Z"),
        status: null,
        marks: null,
      },
      {
        studentId: STU_2,
        enrollmentNo: "0827CI221002",
        fullName: "Diya Verma",
        assignmentId: ASGN_2,
        assignmentTitle: "Lab 2",
        maxMarks: 30,
        dueAt: new Date("2026-12-20T11:30:00.000Z"),
        assignmentCreatedAt: new Date("2026-12-10T10:00:00.000Z"),
        status: "not_submitted",
        marks: null,
      },
    ]);

    const res = await exportClassMarksCsv({
      subjectId: SUBJ_CN,
      divisionId: DIV_CSIT1,
    });
    expect(mocks.getAwaitedSelectCount()).toBe(1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.filename).toBe("cn-csit-1-marks.csv");
    expect(res.data.csv).toBe(
      UTF8_BOM +
        [
          "Enrollment no,Name,Lab 1 (20),Lab 2 (30),Total marks,Total max",
          "0827CI221001,Aarav Patel,18,24,42,50",
          "0827CI221002,Diya Verma,Not marked,Not submitted,0,50",
        ].join("\r\n") +
        "\r\n",
    );
  });

  it("handles a class with students and zero assignments without crashing", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
    mocks.selectQueue.push([
      {
        studentId: STU_1,
        enrollmentNo: "0827CI221001",
        fullName: "Aarav Patel",
        assignmentId: null,
        assignmentTitle: null,
        maxMarks: null,
        dueAt: null,
        assignmentCreatedAt: null,
        status: null,
        marks: null,
      },
    ]);

    const res = await exportClassMarksCsv({
      subjectId: SUBJ_CN,
      divisionId: DIV_CSIT1,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.csv).toBe(
      UTF8_BOM +
        ["Enrollment no,Name,Total marks,Total max", "0827CI221001,Aarav Patel,0,0"].join(
          "\r\n",
        ) +
        "\r\n",
    );
  });

  it("returns typed EXPORT_FAILED errors when a query rejects", async () => {
    mocks.getSessionFaculty.mockResolvedValue(makeFaculty([CN_CSIT1]));
    mocks.select.mockImplementationOnce(() => {
      throw new Error("Connection lost");
    });
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await exportAssignmentMarksCsv(ASGN_1);
    expect(res).toEqual({
      ok: false,
      error: {
        code: "EXPORT_FAILED",
        message: "Couldn't export marks right now. Please try again.",
      },
    });
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
