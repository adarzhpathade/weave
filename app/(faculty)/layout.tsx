import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { FacultyShell } from "@/components/faculty/shell/FacultyShell";
import { signOutFaculty } from "@/lib/actions/auth";
import { getSessionFaculty } from "@/lib/auth/faculty";

async function AuthenticatedFacultyShell({ children }: { children: ReactNode }) {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    redirect("/login?expired=1");
  }

  return (
    <FacultyShell
      faculty={{
        name: faculty.name,
        email: faculty.email,
        teaching: faculty.teaching,
      }}
      signOutAction={signOutFaculty}
    >
      {children}
    </FacultyShell>
  );
}

export default function FacultyLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AuthenticatedFacultyShell>{children}</AuthenticatedFacultyShell>
    </Suspense>
  );
}
