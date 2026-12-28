import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TeachersScreen } from "@/components/admin/teachers/TeachersScreen";
import { TeachersSkeleton } from "@/components/admin/teachers/TeachersSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionAdmin } from "@/lib/auth/admin";
import { getAdminTeachersData } from "@/lib/db/queries/admin/teachers";

export const metadata: Metadata = { title: "Teachers" };

type TeachersSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

async function AdminTeachersContent({
  searchParams,
}: {
  searchParams: Promise<TeachersSearchParams>;
}) {
  const [admin, params, data] = await Promise.all([
    getSessionAdmin(),
    searchParams,
    getAdminTeachersData(),
  ]);

  if (!admin) {
    redirect("/login?expired=1");
  }

  const openId = firstParam(params.open) || null;
  const openNew = firstParam(params.new) === "1";
  const openImport = firstParam(params.import) === "1";

  return (
    <FreshOnReturn data={data}>
      <TeachersScreen
        data={data}
        initialOpenId={openId}
        initialOpenNew={openNew}
        initialOpenImport={openImport}
      />
    </FreshOnReturn>
  );
}

export default function AdminTeachersPage({
  searchParams,
}: {
  searchParams: Promise<TeachersSearchParams>;
}) {
  return (
    <Suspense fallback={<TeachersSkeleton />}>
      <AdminTeachersContent searchParams={searchParams} />
    </Suspense>
  );
}
