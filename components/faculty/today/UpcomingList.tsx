import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import type { FacultyAssignmentRow } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { DataRow } from "@/components/faculty/ui/DataRow";
import { Section } from "@/components/faculty/ui/Section";
import { APP_TIME_ZONE, formatDayNumber, formatWeekday, toDate } from "@/components/nav/time";
import { ArrowIcon } from "@/components/ui/icons";

export type UpcomingListProps = {
  items: FacultyAssignmentRow[];
  panelId: string;
  openId: string | null;
  onSelect: (item: FacultyAssignmentRow) => void;
};

export function upcomingRowButtonId(assignmentId: string): string {
  return `today-upcoming-row-${assignmentId}`;
}

const istTimeParts = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function formatDueTime(date: Date): string {
  const parts = istTimeParts.formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const period = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toLowerCase();
  return `${hour}:${minute} ${period}`;
}

/**
 * "Due this week" hairline list on `/faculty`: date block, assignment title button
 * opening `AssignmentPanel` from the right, class tags, due time, and sliding arrow.
 */
export function UpcomingList({ items, panelId, openId, onSelect }: UpcomingListProps) {
  return (
    <div style={step(4)} className="stagger animate-fade-up">
      <Section
        title="Due this week"
        count={items.length > 0 ? items.length : undefined}
        action={{ href: "/faculty/assignments", label: "All assignments" }}
      >
        {items.length === 0 ? (
          <p className="border-t border-line py-5 text-small text-muted">
            Nothing due in the next 7 days.
          </p>
        ) : (
          <div className="border-t border-line">
            {items.map((item, index) => {
              const dueDate = toDate(item.dueAt);
              const isOpen = item.id === openId;
              return (
                <DataRow
                  key={item.id}
                  columns="grid-cols-1"
                  style={step(index)}
                  className={cx(
                    "group relative scroll-my-28 animate-lift delay-list focus-within:bg-surface",
                    isOpen && "bg-surface",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <span className="grid w-11 flex-none place-items-center rounded-sm border border-line bg-app py-1.5">
                        <small className="font-mono text-mono-2xs tracking-label text-muted uppercase">
                          {formatWeekday(dueDate)}
                        </small>
                        <b className="font-display text-row leading-none font-black text-ink tabular-nums">
                          {formatDayNumber(dueDate)}
                        </b>
                      </span>

                      <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-3">
                        <button
                          type="button"
                          id={upcomingRowButtonId(item.id)}
                          data-panel-trigger
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => onSelect(item)}
                          className="w-full min-w-0 scroll-my-28 rounded-xs text-left text-row font-bold text-ink after:absolute after:inset-0 after:z-1 after:rounded-sm md:w-auto md:flex-1"
                        >
                          <span className="block truncate">{item.title}</span>
                        </button>

                        {item.divisions.length > 0 ? (
                          <span className="flex flex-none flex-wrap items-center gap-1.5">
                            {item.divisions.map((division) => (
                              <ClassTag
                                key={division.id}
                                colorIndex={item.colorIndex}
                                short={item.subjectShort}
                                division={division.name}
                              />
                            ))}
                          </span>
                        ) : null}
                      </div>

                      <span className="flex-none text-right font-mono text-mono whitespace-nowrap text-muted tabular-nums uppercase">
                        {formatDueTime(dueDate)}
                      </span>
                    </div>

                    <ArrowIcon
                      className={cx(
                        "size-4 flex-none text-muted opacity-40 transition duration-fast ease-out group-focus-within:translate-x-1 group-focus-within:text-ink group-focus-within:opacity-100 group-hover:translate-x-1 group-hover:text-ink group-hover:opacity-100",
                        isOpen && "translate-x-1 text-ink opacity-100",
                      )}
                    />
                  </div>
                </DataRow>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}
