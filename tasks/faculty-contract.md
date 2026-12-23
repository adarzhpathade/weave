# Faculty app — shared contract (every faculty task reads this; names and types are EXACT)

Do not rename, "improve" or duplicate anything here. If something is missing, use the closest item and write it under
"Requests" in REPORT.md. Other workers build against the same contract at the same time, so files owned by another task
may not exist in your worktree yet: import them by the exact path/name below and do NOT create or stub them.

## Product rules
- Teachers use the same Weave app, under `/faculty`. This version covers **Semester 5** divisions.
- A **class** = one subject taught to one division ("CN · CSIT-2").
- Submission is offline on paper. Teachers only record: Submitted / Late / Not submitted (+ marks, remark).
- **Privacy:** teachers never see notes, note titles, or one student's syllabus progress. Class progress is totals and
  averages only. Per-student data is limited to assignment status and marks.
- **Electives:** a class list holds only students who take the subject (core for their program, or picked in
  `student_electives`) and whose `status = 'active'`. Use `takesSubject()` everywhere; never "all students of the division".
- A teacher may only touch subject+division pairs in `faculty_teaching`. Checked on the server in every query and action.
- All dates/times are Asia/Kolkata (`components/nav/time.ts`). DB driver is neon-http: **no `db.transaction`**; use
  `db.batch([...])` when several writes must succeed together.
- `cacheComponents` is on: every page is `export default` sync component → `<Suspense fallback={<…Skeleton/>}>` → async content.

## Ownership map
| File | Task |
|---|---|
| `lib/db/schema/**`, `lib/db/seed/**`, `lib/auth/**`, `lib/actions/auth.ts`, `proxy.ts`, `app/page.tsx`, `app/(public)/login/**`, `lib/db/queries/faculty/shared.ts` | t1-faculty-core |
| `components/faculty/types.ts`, `components/faculty/ui/**`, `components/faculty/shell/**`, `components/faculty/format.ts`, `components/faculty/profile/**`, `app/(faculty)/layout.tsx`, `app/(faculty)/faculty/profile/**`, `app/globals.css`, `components/nav/MenuPanel.tsx`, `components/nav/sections.ts` | t2-faculty-shell |
| `lib/db/queries/faculty/assignments.ts`, `lib/actions/facultyAssignments.ts` | t3-faculty-assignments-api |
| `lib/db/queries/faculty/classes.ts`, `today.ts`, `announcements.ts`, `lib/actions/facultyAnnouncements.ts`, `lib/push/announcements.ts` | t4-faculty-classes-api |
| screens under `app/(faculty)/faculty/**` and `components/faculty/{today,classes,assignments,marking,announcements}/**` | later tasks |

## Types — `components/faculty/types.ts` (created by t2, verbatim)
```ts
import type { ProgressStatusBand } from "@/lib/progress";

export type MarkStatus = "submitted" | "late" | "not_submitted";
export type AnnouncementKind = "exam" | "material" | "class" | "assignment";
export type AssignmentState = "to_mark" | "open" | "done";

export type FacultyClassRef = {
  subjectId: string;
  subjectCode: string;   // "CSIT-501"
  subjectName: string;   // "Computer Networking"
  subjectShort: string;  // "CN"
  colorIndex: number;    // 1-based position in the semester plan, same colour students see
  divisionId: string;
  divisionName: string;  // "CSIT-2"
  programCode: string;   // "CSIT"
  semester: number;      // 5
};

export type FacultyClassCard = FacultyClassRef & {
  studentCount: number;
  averagePercent: number;      // 0–100, class average of Subject %
  openAssignments: number;     // due in the future
  papersToMark: number;        // unmarked papers on past-due assignments
};

export type FacultyAssignmentRow = {
  id: string;
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  subjectShort: string;
  colorIndex: number;
  unitLabel: string | null;    // "2 · Process scheduling"
  dueAt: string;               // ISO
  maxMarks: number | null;
  divisions: { id: string; name: string }[]; // only divisions this teacher teaches
  studentCount: number;
  submitted: number;
  late: number;
  notSubmitted: number;
  marked: number;              // submitted + late + notSubmitted
  state: AssignmentState;      // done: all marked (and studentCount > 0) · open: due later · to_mark: past due, some unmarked
  canEdit: boolean;            // teacher teaches the subject in EVERY division of the assignment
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
  createdAt: string;           // ISO
  readCount: number;
  audienceCount: number;
};

export type FacultyTodayData = {
  now: string;
  toMark: FacultyAssignmentRow | null;   // past due with the most unmarked papers (tie: oldest due)
  papersToMark: number;                  // across all assignments
  assignmentsToMark: number;
  upcoming: FacultyAssignmentRow[];      // due in the next 7 days, soonest first, max 4
  classes: FacultyClassCard[];
  lastAnnouncement: FacultyAnnouncement | null;
};

export type ClassTopicProgress = { id: string; order: number; title: string; coveredPercent: number }; // % of students who covered it
export type ClassUnitProgress = { id: string; order: number; title: string; averagePercent: number; topics: ClassTopicProgress[] };
export type ClassRosterRow = {
  studentId: string; fullName: string; enrollmentNo: string;
  submitted: number; late: number; notSubmitted: number; unmarked: number; // over this class's past-due assignments
};
export type FacultyClassDetail = FacultyClassCard & {
  now: string;
  bands: Record<ProgressStatusBand, number>;   // number of students per band
  units: ClassUnitProgress[];
  assignments: FacultyAssignmentRow[];
  roster: ClassRosterRow[];                    // by enrollment no.
};

export type MarkingStudent = {
  studentId: string; fullName: string; enrollmentNo: string;
  divisionId: string; divisionName: string;
  status: MarkStatus | null;                   // null = not marked yet
  marks: number | null; remark: string | null;
};
export type MarkingData = { now: string; assignment: FacultyAssignmentRow & { description: string }; students: MarkingStudent[] };

export type AssignmentFormOptions = {
  now: string;
  classes: FacultyClassRef[];
  unitsBySubject: Record<string, { id: string; order: number; title: string }[]>;
};
export type AssignmentFormValue = {
  id: string; subjectId: string; divisionIds: string[]; unitId: string | null; title: string; description: string;
  dueDate: string /* YYYY-MM-DD in IST */; dueTime: string /* HH:mm in IST */; maxMarks: number | null; markedCount: number;
};
```

## Database table (t1) — `faculty_teaching` in `lib/db/schema/people.ts`, exported as `facultyTeaching`
`id uuid pk default random`, `userId → users.id (cascade)`, `subjectId → subjects.id (restrict)`,
`divisionId → divisions.id (restrict)`, `...timestamps`; unique index (user_id, subject_id, division_id); index (division_id, subject_id).

## Auth (t1) — `lib/auth/faculty.ts` (`import "server-only"`)
```ts
export type SessionFaculty = { userId: string; name: string; email: string; teaching: FacultyClassRef[] };
export const getSessionFaculty: () => Promise<SessionFaculty | null>;  // React cache(); never throws for a bad cookie
export async function createFacultySession(userId: string): Promise<void>;  // also clears the student cookie
export async function destroyFacultySession(): Promise<void>;
export function canTeach(f: Pick<SessionFaculty, "teaching">, subjectId: string, divisionId: string): boolean;
```
`lib/actions/auth.ts` also exports `signOutFaculty(): Promise<void>` (clears the cookie, redirects to `/login`).
Pages: `const faculty = await getSessionFaculty(); if (!faculty) redirect("/login");`
Actions: no session → `{ ok: false, error: { code: "UNAUTHORIZED", message: "Please sign in again." } }`;
not their class → `{ code: "NOT_YOUR_CLASS", message: "You don't teach this class." }`.

## Shared query helper (t1) — `lib/db/queries/faculty/shared.ts`
```ts
/** SQL condition: the student in this query is active and takes this subject (core, or their picked elective).
 *  The query must already join `students` and `divisions`. */
export function takesSubject(subjectId: AnyColumn | string): SQL;
/** Dates: "2026-12-24" + "17:00" in IST → Date, and back. */
export function istToDate(date: string, time: string): Date;
export function dateToIst(date: Date): { date: string; time: string };
export function assignmentState(input: { dueAt: Date; now: Date; marked: number; studentCount: number }): AssignmentState;
```

## Queries (server-only). First argument is always the `SessionFaculty`.
```ts
// lib/db/queries/faculty/assignments.ts (t3)
getFacultyAssignments(f): Promise<{ now: string; items: FacultyAssignmentRow[] }>   // for all taught classes; dueAt desc
getMarkingData(f, assignmentId): Promise<MarkingData | null>                         // null = not found or not theirs
getAssignmentFormOptions(f): Promise<AssignmentFormOptions>
getAssignmentForEdit(f, assignmentId): Promise<AssignmentFormValue | null>           // null when !canEdit
// lib/db/queries/faculty/classes.ts (t4)
getFacultyClasses(f): Promise<FacultyClassCard[]>
getFacultyClassDetail(f, subjectId, divisionId): Promise<FacultyClassDetail | null>
// lib/db/queries/faculty/today.ts (t4)
getFacultyToday(f): Promise<FacultyTodayData>
// lib/db/queries/faculty/announcements.ts (t4)
getFacultyAnnouncements(f): Promise<FacultyAnnouncement[]>                           // authored by this teacher, newest first, max 50
```

## Actions (`"use server"`, `ActionResult` from `lib/actions/types.ts`)
```ts
// lib/actions/facultyAssignments.ts (t3)
createAssignment(input: { subjectId: string; divisionIds: string[]; unitId: string | null; title: string; description: string;
  dueDate: string; dueTime: string; maxMarks: number | null }): Promise<ActionResult<{ id: string }>>
updateAssignment(input: { id: string; unitId: string | null; title: string; description: string;
  dueDate: string; dueTime: string; maxMarks: number | null }): Promise<ActionResult<null>>
deleteAssignment(id: string): Promise<ActionResult<null>>        // code "HAS_MARKS" if any student is marked
saveMarks(input: { assignmentId: string; marks: { studentId: string; status: MarkStatus | null; marks: number | null;
  remark: string | null }[] }): Promise<ActionResult<{ saved: number }>>   // status null = clear the mark
// lib/actions/facultyAnnouncements.ts (t4)
createAnnouncement(input: { subjectId: string; divisionIds: string[]; kind: "exam" | "class" | "material"; title: string;
  body: string }): Promise<ActionResult<{ count: number }>>      // one row per division
deleteAnnouncement(id: string): Promise<ActionResult<null>>      // own rows only
```
Limits: title 3–120, description/body ≤ 2000, remark ≤ 300, maxMarks 1–100, marks 0–maxMarks (integers).

## Routes
`/faculty` Today · `/faculty/classes` · `/faculty/classes/[subjectId]/[divisionId]` · `/faculty/assignments` ·
`/faculty/assignments/new` (`?subject=&division=` prefill) · `/faculty/assignments/[assignmentId]` (marking) ·
`/faculty/assignments/[assignmentId]/edit` · `/faculty/announcements` (`?new=1` opens the composer) · `/faculty/profile`
