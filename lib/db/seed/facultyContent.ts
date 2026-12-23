export type SeedFacultySpec = {
  key: string;
  name: string;
  email: string;
};

export const SEED_FACULTY_USERS: readonly SeedFacultySpec[] = [
  {
    key: "demo",
    name: "Prof. Meera Joshi",
    email: "demo.faculty@weave.test",
  },
  {
    key: "vikram.kulkarni",
    name: "Dr. Vikram Kulkarni",
    email: "vikram.kulkarni@weave.test",
  },
  {
    key: "anjali.deshpande",
    name: "Prof. Anjali Deshpande",
    email: "anjali.deshpande@weave.test",
  },
  {
    key: "sandeep.tiwari",
    name: "Prof. Sandeep Tiwari",
    email: "sandeep.tiwari@weave.test",
  },
];

export const SEM5_CSIT_DIVISION_KEYS = ["CSIT-1:2024", "CSIT-2:2024"] as const;
export type Sem5CsitDivisionKey = (typeof SEM5_CSIT_DIVISION_KEYS)[number];

export type SeedTeachingAssignment = {
  teacherKey: SeedFacultySpec["key"];
  subjectCode: string;
  divisionKeys: readonly Sem5CsitDivisionKey[];
};

export const SEM5_FACULTY_TEACHING: readonly SeedTeachingAssignment[] = [
  { teacherKey: "demo", subjectCode: "CSIT-501", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "demo", subjectCode: "CSIT-502", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "vikram.kulkarni", subjectCode: "CSIT-503A", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "anjali.deshpande", subjectCode: "CSIT-503B", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "sandeep.tiwari", subjectCode: "CSIT-503C", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "vikram.kulkarni", subjectCode: "CSIT-504A", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "anjali.deshpande", subjectCode: "CSIT-504B", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
  { teacherKey: "sandeep.tiwari", subjectCode: "CSIT-504C", divisionKeys: SEM5_CSIT_DIVISION_KEYS },
];

export type MeeraAssignmentSpec = {
  key: string;
  subjectCode: "CSIT-501" | "CSIT-502";
  unitOrder: number;
  divisionKeys: readonly Sem5CsitDivisionKey[];
  title: string;
  description: string;
  dueOffsetDays: number;
  maxMarks: number | null;
  markMode: "none" | "partial_18" | "all";
  markedOffsetDays?: number;
};

export const MEERA_SEM5_ASSIGNMENTS: readonly MeeraAssignmentSpec[] = [
  {
    key: "meera-os-sem5-page-replacement",
    subjectCode: "CSIT-502",
    unitOrder: 4,
    divisionKeys: ["CSIT-1:2024", "CSIT-2:2024"],
    title: "Page Replacement Algorithms Trace",
    description:
      "Trace FIFO, Optimal, and LRU page replacement on the reference string from class with 3 and 4 frames. Record total page faults and explain Belady's anomaly on A4 sheets.",
    dueOffsetDays: -1,
    maxMarks: 20,
    markMode: "none",
  },
  {
    key: "meera-cn-csit1-tcp-congestion",
    subjectCode: "CSIT-501",
    unitOrder: 4,
    divisionKeys: ["CSIT-1:2024"],
    title: "TCP Congestion Window Exercise",
    description:
      "Plot cwnd growth over 14 RTTs showing slow start, congestion avoidance, and fast recovery after triple duplicate ACKs. Submit handwritten sheets during the tutorial slot.",
    dueOffsetDays: -3,
    maxMarks: 10,
    markMode: "partial_18",
    markedOffsetDays: -1,
  },
  {
    key: "meera-cn-sem5-routing-tables",
    subjectCode: "CSIT-501",
    unitOrder: 3,
    divisionKeys: ["CSIT-1:2024", "CSIT-2:2024"],
    title: "Dijkstra & Distance-Vector Routing Worksheet",
    description:
      "Compute shortest-path routing tables for the 6-node topology using Dijkstra's algorithm and show two rounds of Bellman-Ford distance-vector updates. Submit neatly drawn tables in class.",
    dueOffsetDays: 2,
    maxMarks: 15,
    markMode: "none",
  },
  {
    key: "meera-os-csit1-disk-scheduling",
    subjectCode: "CSIT-502",
    unitOrder: 5,
    divisionKeys: ["CSIT-1:2024"],
    title: "Disk Scheduling Head-Movement Practice",
    description:
      "Plot head movement for FCFS, SSTF, SCAN, and C-SCAN on the given cylinder queue and compare total seek distance. Hand in your practice sheet before Friday's lab.",
    dueOffsetDays: 6,
    maxMarks: null,
    markMode: "none",
  },
  {
    key: "meera-cn-csit2-framing-aloha",
    subjectCode: "CSIT-501",
    unitOrder: 2,
    divisionKeys: ["CSIT-2:2024"],
    title: "Framing, Bit Stuffing & ALOHA Problems",
    description:
      "Apply HDLC bit stuffing to the listed bitstreams and calculate throughput for Pure and Slotted ALOHA under the given load values. Submit handwritten solutions in the tutorial class.",
    dueOffsetDays: -12,
    maxMarks: 15,
    markMode: "all",
    markedOffsetDays: -9,
  },
];

export type MeeraAnnouncementSpec = {
  key: string;
  kind: "class" | "exam" | "material";
  subjectCode: "CSIT-501" | "CSIT-502";
  divisionKey: Sem5CsitDivisionKey;
  title: string;
  body: string;
  fileKey: string | null;
  /** Offset in hours before seed time (within the last 5 days). */
  createdOffsetHours: number;
  /** Number of students in the target division who have read the announcement. */
  readCount: number;
};

export const MEERA_SEM5_ANNOUNCEMENTS: readonly MeeraAnnouncementSpec[] = [
  {
    key: "meera-ann-os-tutorial-shift",
    kind: "class",
    subjectCode: "CSIT-502",
    divisionKey: "CSIT-1:2024",
    title: "OS tutorial shifted to Thursday 2 PM",
    body: "CSIT-1 Operating System tutorial on demand paging and page replacement is moved to Thursday at 2:00 PM in Room 208. Bring your Unit 4 numerical sheets.",
    fileKey: null,
    createdOffsetHours: 8,
    readCount: 19,
  },
  {
    key: "meera-ann-cn-midsem-syllabus",
    kind: "exam",
    subjectCode: "CSIT-501",
    divisionKey: "CSIT-2:2024",
    title: "CN mid-semester syllabus and weightage",
    body: "The Computer Networking mid-semester paper covers Units 1 to 3 (OSI/TCP-IP, Data-Link ARQ/MAC, and IPv4 subnetting and routing). Practice at least two VLSM numericals before the exam.",
    fileKey: null,
    createdOffsetHours: 52,
    readCount: 24,
  },
  {
    key: "meera-ann-os-unit4-sheet",
    kind: "material",
    subjectCode: "CSIT-502",
    divisionKey: "CSIT-2:2024",
    title: "Unit 4 virtual memory reference sheet",
    body: "Uploaded the reference sheet for demand paging, TLB effective access time formulas, and thrashing prevention for Operating System Unit 4.",
    fileKey: "materials/csit-502/unit-4-virtual-memory-sheet.pdf",
    createdOffsetHours: 108,
    readCount: 26,
  },
];
