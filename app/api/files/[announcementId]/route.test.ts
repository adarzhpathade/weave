import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionFaculty } from "@/lib/auth/faculty";
import type { SessionStudent } from "@/lib/auth/session";
import type { HeadObjectResult } from "@/lib/storage/objects";
import { GET } from "./route";

vi.mock("server-only", () => ({}));

const mockGetSessionFaculty = vi.fn<() => Promise<SessionFaculty | null>>();
vi.mock("@/lib/auth/faculty", () => ({
  getSessionFaculty: () => mockGetSessionFaculty(),
}));

const mockGetSessionStudent = vi.fn<() => Promise<SessionStudent | null>>();
vi.mock("@/lib/auth/session", () => ({
  getSessionStudent: () => mockGetSessionStudent(),
}));

const mockGetVisibleSubjectIds = vi.fn<() => Promise<Set<string>>>();
vi.mock("@/lib/db/queries/visibleSubjects", () => ({
  getVisibleSubjectIds: () => mockGetVisibleSubjectIds(),
}));

const mockHeadStoredObject = vi.fn<(key: string) => Promise<HeadObjectResult>>();
vi.mock("@/lib/storage/objects", () => ({
  headStoredObject: (key: string) => mockHeadStoredObject(key),
}));

const mockPresignUrl = vi.fn();
vi.mock("@/lib/storage/presign", () => ({
  presignUrl: (input: unknown) => mockPresignUrl(input),
}));

const selectQueue: unknown[][] = [];
function createSelectChain() {
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    limit: () => Promise.resolve(selectQueue.shift() ?? []),
  };
  return chain;
}

vi.mock("@/lib/db", () => ({
  db: {
    select: () => createSelectChain(),
  },
}));

const TEACHER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_TEACHER_ID = "11111111-1111-4111-8111-111111111112";
const STUDENT_ID = "22222222-2222-4222-8222-222222222221";
const STUDENT_USER_ID = "22222222-2222-4222-8222-222222222222";
const DIV_CSIT_1 = "33333333-3333-4333-8333-333333333331";
const DIV_CSIT_2 = "33333333-3333-4333-8333-333333333332";
const PROGRAM_CSIT = "33333333-3333-4333-8333-333333333339";
const SUBJECT_CN = "44444444-4444-4444-8444-444444444441";
const SUBJECT_ELECTIVE_B = "44444444-4444-4444-8444-444444444442";
const ANN_ID = "55555555-5555-4555-8555-555555555551";
const FILE_KEY = `announcements/${TEACHER_ID}/66666666-6666-4666-8666-666666666661/Unit-3-Slides.pdf`;

const TEACHER: SessionFaculty = {
  userId: TEACHER_ID,
  name: "Prof. Meera Joshi",
  email: "meera@weave.test",
  teaching: [],
};

const STUDENT: SessionStudent = {
  studentId: STUDENT_ID,
  userId: STUDENT_USER_ID,
  email: "student@weave.test",
  firstName: "Aarav",
  fullName: "Aarav Sharma",
  divisionCode: "CSIT-2",
  programCode: "CSIT",
  semester: 5,
  onboardedAt: new Date("2026-08-01T00:00:00Z"),
};

function makeRequest(id: string): [NextRequest, { params: Promise<{ announcementId: string }> }] {
  return [
    new NextRequest(`http://localhost:3000/api/files/${id}`),
    { params: Promise.resolve({ announcementId: id }) },
  ];
}

describe("GET /api/files/[announcementId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectQueue.length = 0;
    mockGetSessionFaculty.mockResolvedValue(null);
    mockGetSessionStudent.mockResolvedValue(null);
  });

  it("returns 401 with private no-store when no session is present", async () => {
    const [req, ctx] = makeRequest(ANN_ID);
    const res = await GET(req, ctx);

    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns 404 when a student belongs to another division", async () => {
    mockGetSessionStudent.mockResolvedValueOnce(STUDENT);
    // Announcement belongs to CSIT-1; student is in CSIT-2
    selectQueue.push([
      {
        id: ANN_ID,
        authorUserId: TEACHER_ID,
        divisionId: DIV_CSIT_1,
        subjectId: SUBJECT_CN,
        fileKey: FILE_KEY,
      },
    ]);
    selectQueue.push([
      {
        id: STUDENT_ID,
        divisionId: DIV_CSIT_2,
        programId: PROGRAM_CSIT,
        currentSemester: 5,
      },
    ]);

    const [req, ctx] = makeRequest(ANN_ID);
    const res = await GET(req, ctx);

    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).not.toContain(FILE_KEY);
    expect(mockHeadStoredObject).not.toHaveBeenCalled();
  });

  it("returns 404 when a student does not take the announcement's elective subject", async () => {
    mockGetSessionStudent.mockResolvedValueOnce(STUDENT);
    selectQueue.push([
      {
        id: ANN_ID,
        authorUserId: TEACHER_ID,
        divisionId: DIV_CSIT_2,
        subjectId: SUBJECT_ELECTIVE_B,
        fileKey: FILE_KEY,
      },
    ]);
    selectQueue.push([
      {
        id: STUDENT_ID,
        divisionId: DIV_CSIT_2,
        programId: PROGRAM_CSIT,
        currentSemester: 5,
      },
    ]);
    mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([SUBJECT_CN]));

    const [req, ctx] = makeRequest(ANN_ID);
    const res = await GET(req, ctx);

    expect(res.status).toBe(404);
    expect(mockHeadStoredObject).not.toHaveBeenCalled();
  });

  it("redirects 302 to a 60s presigned PDF URL for an eligible student", async () => {
    mockGetSessionStudent.mockResolvedValueOnce(STUDENT);
    selectQueue.push([
      {
        id: ANN_ID,
        authorUserId: TEACHER_ID,
        divisionId: DIV_CSIT_2,
        subjectId: SUBJECT_CN,
        fileKey: FILE_KEY,
      },
    ]);
    selectQueue.push([
      {
        id: STUDENT_ID,
        divisionId: DIV_CSIT_2,
        programId: PROGRAM_CSIT,
        currentSemester: 5,
      },
    ]);
    mockGetVisibleSubjectIds.mockResolvedValueOnce(new Set([SUBJECT_CN]));
    mockHeadStoredObject.mockResolvedValueOnce({
      exists: true,
      contentLength: 1024,
      contentType: "application/pdf",
    });
    mockPresignUrl.mockReturnValueOnce("https://storage.test/signed-get");

    const [req, ctx] = makeRequest(ANN_ID);
    const res = await GET(req, ctx);

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://storage.test/signed-get");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(mockPresignUrl).toHaveBeenCalledWith({
      method: "GET",
      key: FILE_KEY,
      expiresInSeconds: 60,
      query: {
        "response-content-type": "application/pdf",
        "response-content-disposition": 'inline; filename="Unit-3-Slides.pdf"',
      },
    });
  });

  it("allows the teacher who authored the announcement and refuses other teachers", async () => {
    // Author -> 302
    mockGetSessionFaculty.mockResolvedValueOnce(TEACHER);
    selectQueue.push([
      {
        id: ANN_ID,
        authorUserId: TEACHER_ID,
        divisionId: DIV_CSIT_1,
        subjectId: SUBJECT_CN,
        fileKey: FILE_KEY,
      },
    ]);
    mockHeadStoredObject.mockResolvedValueOnce({
      exists: true,
      contentLength: 2048,
      contentType: "application/pdf",
    });
    mockPresignUrl.mockReturnValueOnce("https://storage.test/signed-teacher-get");

    const [req1, ctx1] = makeRequest(ANN_ID);
    const res1 = await GET(req1, ctx1);
    expect(res1.status).toBe(302);
    expect(res1.headers.get("location")).toBe("https://storage.test/signed-teacher-get");

    // Different teacher -> 404
    mockGetSessionFaculty.mockResolvedValueOnce({ ...TEACHER, userId: OTHER_TEACHER_ID });
    selectQueue.push([
      {
        id: ANN_ID,
        authorUserId: TEACHER_ID,
        divisionId: DIV_CSIT_1,
        subjectId: SUBJECT_CN,
        fileKey: FILE_KEY,
      },
    ]);

    const [req2, ctx2] = makeRequest(ANN_ID);
    const res2 = await GET(req2, ctx2);
    expect(res2.status).toBe(404);
  });

  it("returns 404 plain text when a demo announcement's object is missing on HEAD", async () => {
    mockGetSessionFaculty.mockResolvedValueOnce(TEACHER);
    selectQueue.push([
      {
        id: ANN_ID,
        authorUserId: TEACHER_ID,
        divisionId: DIV_CSIT_2,
        subjectId: SUBJECT_CN,
        fileKey: "materials/csit-502/unit-4-virtual-memory-sheet.pdf",
      },
    ]);
    mockHeadStoredObject.mockResolvedValueOnce({ exists: false, status: 404 });

    const [req, ctx] = makeRequest(ANN_ID);
    const res = await GET(req, ctx);

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).toBe("This file is no longer available.");
    expect(mockPresignUrl).not.toHaveBeenCalled();
  });
});
