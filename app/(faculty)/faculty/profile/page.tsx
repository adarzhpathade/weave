import { Suspense } from "react";
import { redirect } from "next/navigation";
import { FacultyProfileScreen } from "@/components/faculty/profile/FacultyProfileScreen";
import { FacultyProfileSkeleton } from "@/components/faculty/profile/FacultyProfileSkeleton";
import { signOutFaculty } from "@/lib/actions/auth";
import { getSessionFaculty } from "@/lib/auth/faculty";

export const metadata = { title: "Profile" };

async function FacultyProfileContent() {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    redirect("/login?expired=1");
  }

  return (
    <FacultyProfileScreen
      faculty={{
        name: faculty.name,
        email: faculty.email,
        teaching: faculty.teaching,
      }}
      signOutAction={signOutFaculty}
    />
  );
}

export default function FacultyProfilePage() {
  return (
    <Suspense fallback={<FacultyProfileSkeleton />}>
      <FacultyProfileContent />
    </Suspense>
  );
}
