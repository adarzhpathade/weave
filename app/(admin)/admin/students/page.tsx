import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudentsScreen, type StudentStatusFilter } from "@/components/admin/students/StudentsScreen";
import { StudentsSkeleton } from "@/components/admin/students/StudentsSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionAdmin } from "@/lib/auth/admin";
import { getAdminStudentsPage } from "@/lib/db/queries/admin/students";

export const metadata: Metadata = { title: "Students" };

type StudentsSearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

function parseStatus(raw: string): StudentStatusFilter {
  if (raw === "active" || raw === "inactive") return raw;
  return "all";
}

function parsePage(raw: string): number {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

async function AdminStudentsContent({
  searchParams,
}: {
  searchParams: Promise<StudentsSearchParams>;
}) {
  const [admin, params] = await Promise.all([getSessionAdmin(), searchParams]);
  if (!admin) {
    redirect("/login?expired=1");
  }

  const q = firstParam(params.q);
  const divisionParam = firstParam(params.division);
  const status = parseStatus(firstParam(params.status));
  const page = parsePage(firstParam(params.page));
  const openNew = firstParam(params.new) === "1";
  const openImport = firstParam(params.import) === "1";

  const data = await getAdminStudentsPage({
    q,
    divisionId: openNew ? "" : divisionParam,
    status,
    page,
  });

  const validDivisionFilter =
    !openNew && data.divisions.some((d) => d.id === divisionParam) ? divisionParam : "";
  const defaultNewDivision =
    openNew && data.divisions.some((d) => d.id === divisionParam) ? divisionParam : null;

  return (
    <FreshOnReturn data={data}>
      <StudentsScreen
        data={data}
        initialQuery={q}
        initialDivisionId={validDivisionFilter}
        initialStatus={status}
        initialOpenNew={openNew}
        initialOpenImport={openImport}
        initialNewDivisionId={defaultNewDivision}
      />
    </FreshOnReturn>
  );
}

export default function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<StudentsSearchParams>;
}) {
  return (
    <Suspense fallback={<StudentsSkeleton />}>
      <AdminStudentsContent searchParams={searchParams} />
    </Suspense>
  );
}
