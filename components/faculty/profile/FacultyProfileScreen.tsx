"use client";

import type { ReactNode } from "react";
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
 * Teacher profile screen (`/faculty/profile`): full-width taught classes list
 * (2 columns at `xl` when multiple classes) paired with account details and sign out in the sidebar.
 */
export function FacultyProfileScreen({ faculty, signOutAction }: FacultyProfileScreenProps) {
  const { honorific, first, last } = splitTeacherName(faculty.name);
  const primaryTitle = [honorific, first].filter(Boolean).join(" ") || faculty.name;
  const multiColumn = faculty.teaching.length > 1;

  const sideContent = (
    <div className="grid min-w-0 gap-6">
      <Section title="Account" className="border-t-0 pt-0">
        <dl className="grid border-t border-line">
          <AccountRow label="Email">
            <span className="break-all">{faculty.email}</span>
          </AccountRow>
          <AccountRow label="Department">CSIT</AccountRow>
        </dl>
      </Section>

      <form action={signOutAction}>
        <SignOutSubmit />
      </form>
    </div>
  );

  return (
    <FacultyPage side={sideContent} sideLabel="Account">
      <PageHead label="Teacher · CSIT" title={primaryTitle} muted={last || undefined} />

      <Section
        title="Classes"
        count={faculty.teaching.length}
        action={faculty.teaching.length > 0 ? { href: "/faculty/classes", label: "All classes" } : undefined}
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
                style={step(index + 1)}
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
    </FacultyPage>
  );
}

function AccountRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-small">
      <dt className="flex-none text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-bold text-ink">{children}</dd>
    </div>
  );
}

function SignOutSubmit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" size="wide" disabled={pending} aria-busy={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
