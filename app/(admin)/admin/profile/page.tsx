import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminProfileScreen } from "@/components/admin/profile/AdminProfileScreen";
import { AdminProfileSkeleton } from "@/components/admin/profile/AdminProfileSkeleton";
import { signOutAdmin } from "@/lib/actions/auth";
import { getSessionAdmin } from "@/lib/auth/admin";

export const metadata: Metadata = { title: "Profile" };

async function AdminProfileContent() {
  const admin = await getSessionAdmin();
  if (!admin) {
    redirect("/login?expired=1");
  }

  return (
    <AdminProfileScreen
      admin={{
        name: admin.name,
        email: admin.email,
      }}
      signOutAction={signOutAdmin}
    />
  );
}

export default function AdminProfilePage() {
  return (
    <Suspense fallback={<AdminProfileSkeleton />}>
      <AdminProfileContent />
    </Suspense>
  );
}
