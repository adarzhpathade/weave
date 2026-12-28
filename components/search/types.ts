export const SEARCH_QUERY_MIN_LENGTH = 2;
export const SEARCH_QUERY_MAX_LENGTH = 100;

export type SearchAssignmentStatus = "pending" | "submitted" | "late" | "not_submitted";

export type SearchTopicResult = {
  id: string;
  title: string;
  unitOrder: number;
  unitTitle: string;
  subjectId: string;
  subjectShort: string;
  subjectName: string;
  colorIndex: number;
  href: string;
};

export type SearchNoteResult = {
  id: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  href: string;
};

export type SearchAssignmentResult = {
  id: string;
  title: string;
  subjectId: string;
  subjectShort: string;
  subjectCode: string;
  colorIndex: number;
  dueAt: string;
  status: SearchAssignmentStatus;
  href: string;
};

export type SearchMaterialResult = {
  id: string;
  title: string;
  subjectId: string;
  subjectShort: string;
  colorIndex: number;
  unitOrder: number | null;
  unitLabel: string | null;
  pageCount: number | null;
  sizeBytes: number;
  teacherName: string | null;
  createdAt: string;
  href: string;
};

export type SearchPageData = {
  divisionCode: string;
  semester: number;
  query: string;
  isIdle: boolean;
  topics: SearchTopicResult[];
  notes: SearchNoteResult[];
  assignments: SearchAssignmentResult[];
  materials: SearchMaterialResult[];
};
