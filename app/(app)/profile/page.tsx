import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ProfileScreen } from "@/components/profile/ProfileScreen";
import { signOut } from "@/lib/actions/auth";
import { saveElectives } from "@/lib/actions/onboarding";
import { updateNotify } from "@/lib/actions/profile";
import { getSessionStudent } from "@/lib/auth/session";
import { getProfile } from "@/lib/db/queries/profile";

export const metadata = { title: "Profile" };

async function ProfileContent() {
  const student = await getSessionStudent();
  if (!student) {
    redirect("/login?expired=1");
  }

  const profile = await getProfile(student.studentId);
  if (!profile) {
    redirect("/login?expired=1");
  }

  return <ProfileScreen data={profile} actions={{ updateNotify, saveElectives, signOut }} />;
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  );
}
