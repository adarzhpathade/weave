export type MaterialRow = {
  id: string;
  title: string;
  subjectId: string;
  subjectShortName: string;
  colorIndex: number;
  unitId: string | null;
  unitLabel: string | null;
  pageCount: number | null;
  sizeBytes: number;
  teacherName: string | null;
  createdAt: string;
  href: string;
};

export type MaterialsPageData = {
  now: string;
  subjects: { id: string; shortName: string; name: string; colorIndex: number }[];
  items: MaterialRow[];
};
