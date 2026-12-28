"use client";

import { useFormStatus } from "react-dom";
import { step } from "@/components/faculty/format";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { Button } from "@/components/ui/button";

export type AdminProfileScreenProps = {
  admin: {
    name: string;
    email: string;
  };
  signOutAction: () => Promise<void>;
};

export function AdminProfileScreen({ admin, signOutAction }: AdminProfileScreenProps) {
  return (
    <FacultyPage>
      <PageHead label="Admin · CSIT" title={admin.name} />

      <dl
        aria-label="Account"
        style={step(1)}
        className="stagger grid animate-fade-up grid-cols-1 gap-x-6 gap-y-4 border-y border-line py-4 md:grid-cols-12 md:gap-x-0 md:gap-y-0"
      >
        <div className="min-w-0 md:col-span-6 md:pr-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Email</dt>
          <dd className="mt-1 text-row font-bold break-all text-ink">{admin.email}</dd>
        </div>
        <div className="min-w-0 md:col-span-3 md:border-l md:border-line md:px-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Role</dt>
          <dd className="mt-1 text-row font-bold text-ink">Department admin</dd>
        </div>
        <div className="min-w-0 md:col-span-3 md:border-l md:border-line md:px-6">
          <dt className="font-mono text-label tracking-label text-muted uppercase">Session</dt>
          <dd className="mt-1 text-row font-bold text-ink">12 hours</dd>
        </div>
      </dl>

      <form
        action={signOutAction}
        style={step(2)}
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
