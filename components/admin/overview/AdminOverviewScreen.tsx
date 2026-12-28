import Link from "next/link";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import { DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Section } from "@/components/faculty/ui/Section";
import type { AdminOverviewData } from "@/lib/db/queries/admin/overview";

export type AdminOverviewScreenProps = {
  adminName: string;
  data: AdminOverviewData;
};

const QUICK_LINK_CLASS =
  "inline-flex h-11 items-center justify-center gap-2 rounded-pill stroke-field border-line bg-transparent px-4.5 text-small font-bold whitespace-nowrap text-ink transition-[transform,border-color,background-color] duration-fast ease-out select-none hover:border-ink hover:bg-surface active:scale-95";

export function AdminOverviewScreen({ adminName, data }: AdminOverviewScreenProps) {
  return (
    <FacultyPage>
      <PageHead
        label={`Admin · CSIT · ${adminName}`}
        title="Department"
        muted="overview"
        actions={
          <>
            <Link href="/admin/students?import=1" className={QUICK_LINK_CLASS}>
              Import students
            </Link>
            <Link
              href="/admin/teachers"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-pill bg-ink px-4.5 text-small font-bold whitespace-nowrap text-app transition-[transform,opacity] duration-fast ease-out select-none hover:opacity-90 active:scale-95"
            >
              Manage teachers
            </Link>
          </>
        }
      />

      <dl
        style={step(1)}
        aria-label="Department totals"
        className="stagger grid animate-fade-up grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-4 md:grid-cols-4 md:gap-0"
      >
        <div className="min-w-0 md:pr-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Students</dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-display text-count font-extrabold tracking-display text-ink tabular-nums">
              {data.activeStudents}
            </span>
            <span className="font-mono text-mono text-muted tabular-nums">
              {`${data.signedInStudents} signed in`}
            </span>
          </dd>
        </div>

        <div className="min-w-0 border-l border-line pl-4 md:px-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Teachers</dt>
          <dd className="mt-1 font-display text-count font-extrabold tracking-display text-ink tabular-nums">
            {data.teacherCount}
          </dd>
        </div>

        <div className="min-w-0 border-t border-line pt-3 md:border-t-0 md:border-l md:px-6 md:pt-0">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Classes</dt>
          <dd className="mt-1 font-display text-count font-extrabold tracking-display text-ink tabular-nums">
            {data.classCount}
          </dd>
        </div>

        <div className="min-w-0 border-t border-l border-line pt-3 pl-4 md:border-t-0 md:pt-0 md:pl-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Subjects</dt>
          <dd className="mt-1 font-display text-count font-extrabold tracking-display text-ink tabular-nums">
            {data.subjectCount}
          </dd>
        </div>
      </dl>

      <Section
        title="Needs attention"
        count={data.attention.length}
        className="border-t-0 pt-0"
      >
        {data.attention.length === 0 ? (
          <EmptyState
            title="Everything is set up."
            body="Every active class has students, every current-semester subject has a teacher, and every subject has units and topics."
          />
        ) : (
          <div className="border-t border-line">
            {data.attention.map((item, index) => (
              <DataRow
                key={item.id}
                href={item.href}
                columns="grid-cols-1 sm:grid-cols-12"
                style={step(Math.min(index + 2, 10))}
                className="animate-lift delay-list"
              >
                <div className="min-w-0 sm:col-span-3">
                  <span
                    className={cx(
                      "inline-flex h-6.5 items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 font-mono text-mono font-medium tracking-status whitespace-nowrap text-ink uppercase",
                      item.kind === "missing_teacher" && "before:size-1.5 before:rounded-full before:bg-missing",
                      item.kind === "incomplete_syllabus" && "before:size-1.5 before:rounded-full before:bg-late",
                      item.kind === "teacher_no_class" && "before:size-1.5 before:rounded-full before:bg-muted",
                      item.kind === "empty_class" && "before:size-1.5 before:rounded-full before:bg-late",
                    )}
                  >
                    {item.badge}
                  </span>
                </div>

                <div className="grid min-w-0 gap-0.5 sm:col-span-9">
                  <span className="truncate text-row font-bold text-ink">{item.title}</span>
                  <span className="truncate font-mono text-mono-xs text-muted">{item.detail}</span>
                </div>
              </DataRow>
            ))}
          </div>
        )}
      </Section>
    </FacultyPage>
  );
}
