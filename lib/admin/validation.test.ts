import { describe, expect, it } from "vitest";
import {
  advanceSemesterSchema,
  createDivisionSchema,
  updateDivisionNameSchema,
} from "./classesSchema";
import {
  csvStudentRowSchema,
  csvSyllabusRowSchema,
  csvTeacherRowSchema,
} from "./csvImportValidation";
import { createStudentSchema } from "./studentsSchema";
import {
  createSubjectSchema,
  planTwoPhaseReorder,
  REORDER_TEMP_OFFSET,
  swapAdjacentId,
} from "./syllabusSchema";
import { createTeacherSchema } from "./teachersSchema";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("admin row and form validation", () => {
  it("validates CSV student rows and normalizes fields", () => {
    const ok = csvStudentRowSchema.safeParse({
      enrollmentNo: " 0827ci241031 ",
      fullName: " Aarav Sharma ",
      email: " AARAV@COLLEGE.AC.IN ",
      programCode: " csit ",
      divisionName: " CSIT-2 ",
      admissionYear: "2024",
      phone: " ",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.enrollmentNo).toBe("0827CI241031");
      expect(ok.data.email).toBe("aarav@college.ac.in");
      expect(ok.data.programCode).toBe("CSIT");
      expect(ok.data.phone).toBeNull();
    }

    const badEmail = csvStudentRowSchema.safeParse({
      enrollmentNo: "0827CI241031",
      fullName: "Aarav",
      email: "not-an-email",
      programCode: "CSIT",
      divisionName: "CSIT-2",
      admissionYear: "2024",
      phone: "",
    });
    expect(badEmail.success).toBe(false);

    const badYear = csvStudentRowSchema.safeParse({
      enrollmentNo: "0827CI241031",
      fullName: "Aarav",
      email: "aarav@college.ac.in",
      programCode: "CSIT",
      divisionName: "CSIT-2",
      admissionYear: "1999",
      phone: "",
    });
    expect(badYear.success).toBe(false);
  });

  it("validates CSV teacher rows", () => {
    const ok = csvTeacherRowSchema.safeParse({
      name: " Prof. Meera Joshi ",
      email: " MEERA@COLLEGE.AC.IN ",
      subjectCode: " csit-501 ",
      programCode: " csit ",
      divisionName: "CSIT-2",
      admissionYear: "2024",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("meera@college.ac.in");
      expect(ok.data.subjectCode).toBe("CSIT-501");
    }

    const missingSubject = csvTeacherRowSchema.safeParse({
      name: "Prof. Meera Joshi",
      email: "meera@college.ac.in",
      subjectCode: "",
      programCode: "CSIT",
      divisionName: "CSIT-2",
      admissionYear: "2024",
    });
    expect(missingSubject.success).toBe(false);
  });

  it("enforces core vs elective_group invariant on syllabus CSV and subject plans", () => {
    const coreWithGroup = csvSyllabusRowSchema.safeParse({
      programCode: "CSIT",
      semester: "5",
      kind: "core",
      electiveGroup: "CSIT-503",
      subjectCode: "CSIT-501",
      subjectName: "Computer Networking",
      shortName: "CN",
      unitNo: "1",
      unitTitle: "Introduction",
      topic: "OSI Model",
    });
    expect(coreWithGroup.success).toBe(false);

    const electiveWithoutGroup = csvSyllabusRowSchema.safeParse({
      programCode: "CSIT",
      semester: "5",
      kind: "departmental_elective",
      electiveGroup: "",
      subjectCode: "CSIT-503A",
      subjectName: "Theory of Computation",
      shortName: "TOC",
      unitNo: "1",
      unitTitle: "Automata",
      topic: "DFA",
    });
    expect(electiveWithoutGroup.success).toBe(false);

    const badSemester = csvSyllabusRowSchema.safeParse({
      programCode: "CSIT",
      semester: "2",
      kind: "core",
      electiveGroup: "",
      subjectCode: "CSIT-201",
      subjectName: "First Year",
      shortName: "FY",
      unitNo: "1",
      unitTitle: "Intro",
      topic: "Basics",
    });
    expect(badSemester.success).toBe(false);

    const validSubject = createSubjectSchema.safeParse({
      code: "csit-503a",
      name: "Theory of Computation",
      shortName: "TOC",
      colorToken: "subject-2",
      placements: [
        {
          programId: VALID_UUID,
          semester: 5,
          order: 3,
          kind: "departmental_elective",
          electiveGroup: "csit-503",
        },
      ],
    });
    expect(validSubject.success).toBe(true);
  });

  it("validates student, teacher, and class schemas", () => {
    expect(
      createStudentSchema.safeParse({
        fullName: "Aarav Sharma",
        email: "aarav@college.ac.in",
        enrollmentNo: "0827CI241031",
        divisionId: VALID_UUID,
      }).success,
    ).toBe(true);

    expect(
      createTeacherSchema.safeParse({
        name: "Prof. Meera",
        email: "meera@college.ac.in",
        classes: [{ divisionId: VALID_UUID, subjectId: VALID_UUID }],
      }).success,
    ).toBe(true);

    expect(
      createDivisionSchema.safeParse({
        programId: VALID_UUID,
        name: "CSIT-2",
        admissionYear: 2024,
        currentSemester: 5,
      }).success,
    ).toBe(true);

    expect(updateDivisionNameSchema.safeParse({ id: VALID_UUID, name: "" }).success).toBe(false);
    expect(
      advanceSemesterSchema.safeParse({ id: VALID_UUID, expectedSemester: 8 }).success,
    ).toBe(false);
  });

  it("plans two-phase +1000 then 1..N reorder steps without unique-order collisions", () => {
    const ids = ["u1", "u2", "u3"];
    const swapped = swapAdjacentId(ids, "u2", "up");
    expect(swapped).toEqual(["u2", "u1", "u3"]);
    expect(swapAdjacentId(ids, "u1", "up")).toBeNull();
    expect(swapAdjacentId(ids, "u3", "down")).toBeNull();

    const plan = planTwoPhaseReorder(swapped!);
    expect(plan.tempSteps).toEqual([
      { id: "u2", order: REORDER_TEMP_OFFSET + 1 },
      { id: "u1", order: REORDER_TEMP_OFFSET + 2 },
      { id: "u3", order: REORDER_TEMP_OFFSET + 3 },
    ]);
    expect(plan.finalSteps).toEqual([
      { id: "u2", order: 1 },
      { id: "u1", order: 2 },
      { id: "u3", order: 3 },
    ]);
  });
});
