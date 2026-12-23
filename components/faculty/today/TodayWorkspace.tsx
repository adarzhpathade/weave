"use client";

import { useCallback, useState, type ReactNode } from "react";
import { AnnouncementPanel } from "@/components/faculty/announcements/AnnouncementPanel";
import { AssignmentPanel } from "@/components/faculty/assignments/AssignmentPanel";
import { ClassPanel } from "@/components/faculty/classes/ClassPanel";
import type {
  FacultyAnnouncement,
  FacultyAssignmentRow,
  FacultyClassCard,
} from "@/components/faculty/types";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { ClassTiles, classTileButtonId, classTileKey } from "./ClassTiles";
import { LastAnnouncement, lastAnnouncementButtonId } from "./LastAnnouncement";
import { UpcomingList, upcomingRowButtonId } from "./UpcomingList";

export type TodayWorkspaceProps = {
  now: string;
  classes: FacultyClassCard[];
  upcoming: FacultyAssignmentRow[];
  lastAnnouncement: FacultyAnnouncement | null;
  children: ReactNode;
};

type TodayPanelSelection =
  | { kind: "assignment"; id: string }
  | { kind: "class"; id: string }
  | { kind: "announcement"; id: string };

const ASSIGNMENT_PANEL_ID = "today-assignment-panel";
const CLASS_PANEL_ID = "today-class-panel";
const ANNOUNCEMENT_PANEL_ID = "today-announcement-panel";

/**
 * Interactive Today dashboard body (`/faculty`): full-width "Your classes" tiles,
 * 2/3 "Due this week" + 1/3 "Last announcement" row, and one shared selection state
 * driving `AssignmentPanel`, `ClassPanel`, and `AnnouncementPanel` outside `FacultyPage`.
 */
export function TodayWorkspace({
  now,
  classes,
  upcoming,
  lastAnnouncement,
  children,
}: TodayWorkspaceProps) {
  const [selected, setSelected] = useState<TodayPanelSelection | null>(null);

  const openAssignment =
    selected?.kind === "assignment"
      ? (upcoming.find((item) => item.id === selected.id) ?? null)
      : null;
  const openClass =
    selected?.kind === "class"
      ? (classes.find((cls) => classTileKey(cls) === selected.id) ?? null)
      : null;
  const openAnnouncement =
    selected?.kind === "announcement" &&
    lastAnnouncement !== null &&
    lastAnnouncement.id === selected.id
      ? lastAnnouncement
      : null;

  if (
    selected !== null &&
    openAssignment === null &&
    openClass === null &&
    openAnnouncement === null
  ) {
    setSelected(null);
  }

  // Keep each kind's last item in state so its content remains visible while sliding out.
  const [shownAssignment, setShownAssignment] = useState<FacultyAssignmentRow | null>(
    openAssignment,
  );
  if (openAssignment !== null && openAssignment !== shownAssignment) {
    setShownAssignment(openAssignment);
  }

  const [shownClass, setShownClass] = useState<FacultyClassCard | null>(openClass);
  if (openClass !== null && openClass !== shownClass) {
    setShownClass(openClass);
  }

  const [shownAnnouncement, setShownAnnouncement] = useState<FacultyAnnouncement | null>(
    openAnnouncement,
  );
  if (openAnnouncement !== null && openAnnouncement !== shownAnnouncement) {
    setShownAnnouncement(openAnnouncement);
  }

  const closePanel = useCallback(() => setSelected(null), []);

  function toggleSelection(next: TodayPanelSelection) {
    setSelected((current) =>
      current !== null && current.kind === next.kind && current.id === next.id ? null : next,
    );
  }

  return (
    <>
      <FacultyPage>
        {children}

        <ClassTiles
          classes={classes}
          panelId={CLASS_PANEL_ID}
          openKey={openClass ? classTileKey(openClass) : null}
          onSelect={(cls) => toggleSelection({ kind: "class", id: classTileKey(cls) })}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start lg:gap-8">
          <div className="min-w-0 lg:col-span-2">
            <UpcomingList
              items={upcoming}
              panelId={ASSIGNMENT_PANEL_ID}
              openId={openAssignment?.id ?? null}
              onSelect={(item) => toggleSelection({ kind: "assignment", id: item.id })}
            />
          </div>

          <div className="min-w-0 lg:col-span-1">
            <LastAnnouncement
              announcement={lastAnnouncement}
              now={now}
              panelId={ANNOUNCEMENT_PANEL_ID}
              open={openAnnouncement !== null}
              onSelect={(item) => toggleSelection({ kind: "announcement", id: item.id })}
            />
          </div>
        </div>
      </FacultyPage>

      <AssignmentPanel
        id={ASSIGNMENT_PANEL_ID}
        open={openAssignment !== null}
        row={shownAssignment}
        now={now}
        returnFocusId={shownAssignment ? upcomingRowButtonId(shownAssignment.id) : undefined}
        onClose={closePanel}
      />

      <ClassPanel
        id={CLASS_PANEL_ID}
        open={openClass !== null}
        cls={shownClass}
        returnFocusId={
          shownClass ? classTileButtonId(shownClass.subjectId, shownClass.divisionId) : undefined
        }
        onClose={closePanel}
      />

      <AnnouncementPanel
        id={ANNOUNCEMENT_PANEL_ID}
        open={openAnnouncement !== null}
        announcement={shownAnnouncement}
        now={now}
        returnFocusId={
          shownAnnouncement ? lastAnnouncementButtonId(shownAnnouncement.id) : undefined
        }
        onClose={closePanel}
      />
    </>
  );
}
