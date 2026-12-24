export type ResourceStatus = "processing" | "ready" | "failed";

export type FacultyMaterialRow = {
  id: string;
  title: string;
  subjectId: string;
  subjectShortName: string;
  colorIndex: number;
  unitId: string | null;
  unitLabel: string | null;
  divisions: { id: string; name: string }[];
  fileName: string;
  pageCount: number | null;
  sizeBytes: number;
  status: ResourceStatus;
  statusMessage: string | null;
  canRetry: boolean;
  createdAt: string;
  href: string;
};

export type MaterialUnitOption = {
  id: string;
  subjectId: string;
  label: string;
};

export type FacultyMaterialsPageData = {
  now: string;
  items: FacultyMaterialRow[];
  units: MaterialUnitOption[];
  aiConfigured: boolean;
};
