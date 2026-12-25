import type { ElectiveGroup, ElectivePickInput } from "@/components/onboarding/types";
import type { ActionResult } from "@/lib/actions/types";

export type NotifyPrefs = {
  deadline: boolean;
  newAssignment: boolean;
  status: boolean;
  announcement: boolean;
};

export type ProfileData = {
  studentId: string;
  fullName: string;
  email: string;
  enrollmentNo: string;
  programCode: string;
  divisionCode: string;
  semester: number;
  phone: string | null;
  notify: NotifyPrefs;
  electives: ElectiveGroup[];
};

export type ProfileActions = {
  updateNotify: (input: NotifyPrefs) => Promise<ActionResult<null>>;
  saveElectives: (input: { picks: ElectivePickInput[] }) => Promise<ActionResult<{ savedCount: number }>>;
  signOut: () => Promise<void>;
};
