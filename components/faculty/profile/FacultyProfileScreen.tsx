"use client";

import { useFormStatus } from "react-dom";
import { cx } from "@/components/assignments/classes";
import { splitTeacherName, step } from "@/components/faculty/format";
import type { FacultyClassRef } from "@/components/faculty/types";
import { ClassTag } from "@/components/faculty/ui/ClassTag";
import { DataRow } from "@/components/faculty/ui/DataRow";
import { EmptyState } from "@/components/faculty/ui/EmptyState";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Section } from "@/components/faculty/ui/Section";
import { Button } from "@/components/ui/button";

export type FacultyProfileData = {
  name: string;
  email: string;
  teaching: FacultyClassRef[];
};

export type FacultyProfileScreenProps = {
  faculty: FacultyProfileData;
  signOutAction: () => Promise<void>;
};

/**
 * Teacher profile screen (`/faculty/profile`): full-width account hairline strip
 * (Email, Department, Classes), taught classes list (2 columns at `xl` when multiple classes),
 * and Sign out action at the end.
 */
export function FacultyProfileScreen({ faculty, signOutAction }: FacultyProfileScreenProps) {
  const { honorific, first, last } = splitTeacherName(faculty.name);
  const primaryTitle = [honorific, first].filter(Boolean).join(" ") || faculty.name;
  const multiColumn = faculty.teaching.length > 1;

  return (
    <FacultyPage>
      <PageHead label="Teacher · CSIT" title={primaryTitle} muted={last || undefined} />

      <dl
        aria-label="Account"
        style={step(1)}
        className="stagger grid animate-fade-up grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 md:grid-cols-12 md:gap-x-0 md:gap-y-0"
      >
        <div className="col-span-2 min-w-0 md:col-span-6 md:pr-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Email</dt>
          <dd className="mt-1 text-row font-bold break-all text-ink">{faculty.email}</dd>
        </div>
        <div className="min-w-0 md:col-span-3 md:border-l md:border-line md:px-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Department</dt>
          <dd className="mt-1 text-row font-bold text-ink">CSIT</dd>
        </div>
        <div className="min-w-0 border-l border-line pl-6 md:col-span-3 md:px-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Classes</dt>
          <dd className="mt-1 text-row font-bold tabular-nums text-ink">{faculty.teaching.length}</dd>
        </div>
      </dl>

      <Section
        title="Classes"
        count={faculty.teaching.length}
        action={faculty.teaching.length > 0 ? { href: "/faculty/classes", label: "All classes" } : undefined}
        className="border-t-0 pt-0"
      >
        {faculty.teaching.length === 0 ? (
          <EmptyState
            title="No classes assigned yet"
            body="You don't teach any classes yet. Ask the department to add you."
          />
        ) : (
          <div className={cx("grid grid-cols-1", multiColumn && "xl:grid-cols-2 xl:gap-x-8")}>
            {faculty.teaching.map((cls, index) => (
              <DataRow
                key={`${cls.subjectId}-${cls.divisionId}`}
                href={`/faculty/classes/${cls.subjectId}/${cls.divisionId}`}
                columns="grid-cols-1"
                style={step(index + 2)}
                className={cx(
                  "animate-lift delay-list",
                  index === 0 && "border-t border-line",
                  multiColumn && index === 1 && "xl:border-t xl:border-line",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <ClassTag
                      colorIndex={cls.colorIndex}
                      short={cls.subjectShort}
                      division={cls.divisionName}
                    />
                    <span className="truncate text-row font-bold text-ink">{cls.subjectName}</span>
                  </div>
                  <span className="font-mono text-mono tracking-status whitespace-nowrap text-muted tabular-nums uppercase">
                    {`${cls.subjectCode} · Sem ${cls.semester}`}
                  </span>
                </div>
              </DataRow>
            ))}
          </div>
        )}
      </Section>

      <form
        action={signOutAction}
        style={step(Math.min(faculty.teaching.length + 2, 8))}
        className="stagger animate-fade-up border-t border-line pt-6"
      >
        <SignOutSubmit />
      </form>
    </FacultyPage>
  );
}

function SignOutSubmit() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="ghost"
      disabled={pending}
      aria-busy={pending}
      className="w-full md:w-auto"
    >
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
