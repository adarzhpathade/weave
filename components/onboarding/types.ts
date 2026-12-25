import type { ActionResult } from "@/lib/actions/types";

export type ElectiveKind = "dept_elective" | "open_elective";

export type ElectiveOption = {
  subjectId: string;
  code: string;
  name: string;
  shortName: string;
};

export type ElectiveGroup = {
  electiveGroup: string;
  semester: number;
  kind: ElectiveKind;
  selectedSubjectId: string | null;
  options: ElectiveOption[];
};

export type OnboardingStudentInfo = {
  studentId: string;
  fullName: string;
  enrollmentNo: string;
  programCode: string;
  divisionCode: string;
  semester: number;
};

export type OnboardingData = {
  student: OnboardingStudentInfo;
  electiveGroups: ElectiveGroup[];
};

export type ElectivePickInput = {
  electiveGroup: string;
  subjectId: string;
};

export type OnboardingActions = {
  saveElectives: (input: {
    picks: ElectivePickInput[];
  }) => Promise<ActionResult<{ savedCount: number }>>;
  finishOnboarding: () => Promise<ActionResult<{ onboardedAt: string }>>;
  signOut: () => Promise<void>;
};
