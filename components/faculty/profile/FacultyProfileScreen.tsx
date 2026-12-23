"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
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
 * Teacher profile screen (`/faculty/profile`): two-column desktop layout with taught classes
 * on the left and account details + sign out on the right.
 */
export function FacultyProfileScreen({ faculty, signOutAction }: FacultyProfileScreenProps) {
  const { honorific, first, last } = splitTeacherName(faculty.name);
  const primaryTitle = [honorific, first].filter(Boolean).join(" ") || faculty.name;

  return (
    <FacultyPage>
      <PageHead label="Teacher · CSIT" title={primaryTitle} muted={last || undefined} />

      <div className="grid gap-10 lg:grid-cols-faculty lg:items-start lg:gap-14">
        <div className="min-w-0">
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
              <div className="border-t border-line">
                {faculty.teaching.map((cls, index) => (
                  <DataRow
                    key={`${cls.subjectId}-${cls.divisionId}`}
                    href={`/faculty/classes/${cls.subjectId}/${cls.divisionId}`}
                    columns="grid-cols-1"
                    style={step(index + 1)}
                    className="animate-lift delay-list"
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
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-8 lg:border-l lg:border-line lg:pl-10">
          <Section title="Account">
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
        </aside>
      </div>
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
