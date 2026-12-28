import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClassesScreen } from "@/components/admin/classes/ClassesScreen";
import { ClassesSkeleton } from "@/components/admin/classes/ClassesSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionAdmin } from "@/lib/auth/admin";
import { getAdminClassesData } from "@/lib/db/queries/admin/classes";

export const metadata: Metadata = { title: "Classes" };

async function AdminClassesContent() {
  const [admin, data] = await Promise.all([getSessionAdmin(), getAdminClassesData()]);
  if (!admin) {
    redirect("/login?expired=1");
  }

  return (
    <FreshOnReturn data={data}>
      <ClassesScreen data={data} />
    </FreshOnReturn>
  );
}

export default function AdminClassesPage() {
  return (
    <Suspense fallback={<ClassesSkeleton />}>
      <AdminClassesContent />
    </Suspense>
  );
}
