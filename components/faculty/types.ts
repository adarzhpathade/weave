import type { ProgressStatusBand } from "@/lib/progress";

export type MarkStatus = "submitted" | "late" | "not_submitted";
export type AnnouncementKind = "exam" | "material" | "class" | "assignment";
export type AssignmentState = "to_mark" | "open" | "done";

export type FacultyClassRef = {
  subjectId: string;
  subjectCode: string; // "CSIT-501"
  subjectName: string; // "Computer Networking"
  subjectShort: string; // "CN"
  colorIndex: number; // 1-based position in the semester plan, same colour students see
  divisionId: string;
  divisionName: string; // "CSIT-2"
  programCode: string; // "CSIT"
  semester: number; // 5
};

export type ClassLowestTopic = {
  title: string;
  coveredPercent: number;
};

export type FacultyClassCard = FacultyClassRef & {
  studentCount: number;
  averagePercent: number; // 0–100, class average of Subject %
  bands: Record<ProgressStatusBand, number>; // number of students per band
  lowestTopic: ClassLowestTopic | null; // least-covered topic (< 60%), null when none
  openAssignments: number; // due in the future
  papersToMark: number; // unmarked papers on past-due assignments
};

export type FacultyAssignmentRow = {
  id: string;
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  colorIndex: number;
  unitLabel: string | null; // "2 · Process scheduling"
  dueAt: string; // ISO
  maxMarks: number | null;
  divisions: { id: string; name: string }[]; // only divisions this teacher teaches
  studentCount: number;
  submitted: number;
  late: number;
  notSubmitted: number;
  marked: number; // submitted + late + notSubmitted
  state: AssignmentState; // done: all marked (and studentCount > 0) · open: due later · to_mark: past due, some unmarked
  canEdit: boolean; // teacher teaches the subject in EVERY division of the assignment
  description: string; // full instructions, "" when none
  averageMarks: number | null; // over this teacher's submitted/late papers that have marks
  marksCount: number; // how many marks that average covers
};

export type FacultyAnnouncement = {
  id: string;
  kind: AnnouncementKind;
  title: string;
  body: string;
  fileName: string | null;
  subjectId: string | null;
  subjectShort: string | null;
  colorIndex: number | null;
  divisionName: string | null; // null = whole department
  createdAt: string; // ISO
  readCount: number;
  audienceCount: number;
};

export type FacultyTodayData = {
  now: string;
  toMark: FacultyAssignmentRow | null; // past due with the most unmarked papers (tie: oldest due)
  papersToMark: number; // across all assignments
  assignmentsToMark: number;
  upcoming: FacultyAssignmentRow[]; // due in the next 7 days, soonest first, max 4
  classes: FacultyClassCard[];
  lastAnnouncement: FacultyAnnouncement | null;
};

export type ClassTopicProgress = { id: string; order: number; title: string; coveredPercent: number }; // % of students who covered it
export type ClassUnitProgress = {
  id: string;
  order: number;
  title: string;
  averagePercent: number;
  topics: ClassTopicProgress[];
};
export type ClassRosterWorkItem = {
  assignmentId: string;
  title: string;
  dueAt: string; // ISO
  status: MarkStatus | null; // null = not marked yet
};
export type ClassRosterRow = {
  studentId: string;
  fullName: string;
  enrollmentNo: string;
  submitted: number;
  late: number;
  notSubmitted: number;
  unmarked: number; // over this class's past-due assignments
  work: ClassRosterWorkItem[]; // past-due assignments for this class, newest first
};
export type FacultyClassDetail = FacultyClassCard & {
  now: string;
  units: ClassUnitProgress[];
  assignments: FacultyAssignmentRow[];
  roster: ClassRosterRow[]; // by enrollment no.
};

export type MarkingStudent = {
  studentId: string;
  fullName: string;
  enrollmentNo: string;
  divisionId: string;
  divisionName: string;
  status: MarkStatus | null; // null = not marked yet
  marks: number | null;
  remark: string | null;
};
export type MarkingData = {
  now: string;
  assignment: FacultyAssignmentRow;
  students: MarkingStudent[];
};

export type AssignmentFormOptions = {
  now: string;
  classes: FacultyClassRef[];
  unitsBySubject: Record<string, { id: string; order: number; title: string }[]>;
};
export type AssignmentFormValue = {
  id: string;
  subjectId: string;
  divisionIds: string[];
  unitId: string | null;
  title: string;
  description: string;
  dueDate: string /* YYYY-MM-DD in IST */;
  dueTime: string /* HH:mm in IST */;
  maxMarks: number | null;
  markedCount: number;
};
