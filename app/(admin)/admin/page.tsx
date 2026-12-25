import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminOverviewScreen } from "@/components/admin/overview/AdminOverviewScreen";
import { AdminOverviewSkeleton } from "@/components/admin/overview/AdminOverviewSkeleton";
import { getSessionAdmin } from "@/lib/auth/admin";
import { getAdminOverview } from "@/lib/db/queries/admin/overview";

export const metadata: Metadata = { title: "Admin" };

async function AdminOverviewContent() {
  const admin = await getSessionAdmin();
  if (!admin) {
    redirect("/login?expired=1");
  }

  const data = await getAdminOverview();
  return <AdminOverviewScreen adminName={admin.name} data={data} />;
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<AdminOverviewSkeleton />}>
      <AdminOverviewContent />
    </Suspense>
  );
}
