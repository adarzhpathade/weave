import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SyllabusScreen } from "@/components/admin/syllabus/SyllabusScreen";
import { SyllabusSkeleton } from "@/components/admin/syllabus/SyllabusSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionAdmin } from "@/lib/auth/admin";
import { getAdminSyllabusData } from "@/lib/db/queries/admin/syllabus";

export const metadata: Metadata = { title: "Syllabus" };

type SyllabusSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

async function AdminSyllabusContent({
  searchParams,
}: {
  searchParams: Promise<SyllabusSearchParams>;
}) {
  const [admin, params, data] = await Promise.all([
    getSessionAdmin(),
    searchParams,
    getAdminSyllabusData(),
  ]);

  if (!admin) {
    redirect("/login?expired=1");
  }

  const openSubjectId = firstParam(params.open) || null;
  const openImport = firstParam(params.import) === "1";

  return (
    <FreshOnReturn data={data}>
      <SyllabusScreen
        data={data}
        initialOpenSubjectId={openSubjectId}
        initialOpenImport={openImport}
      />
    </FreshOnReturn>
  );
}

export default function AdminSyllabusPage({
  searchParams,
}: {
  searchParams: Promise<SyllabusSearchParams>;
}) {
  return (
    <Suspense fallback={<SyllabusSkeleton />}>
      <AdminSyllabusContent searchParams={searchParams} />
    </Suspense>
  );
}
