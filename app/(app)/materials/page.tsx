import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MaterialsScreen } from "@/components/materials/MaterialsScreen";
import { MaterialsSkeleton } from "@/components/materials/MaterialsSkeleton";
import { getSessionStudent } from "@/lib/auth/session";
import { getMaterialsPage } from "@/lib/db/queries/materials";

export const metadata = { title: "Materials" };

type MaterialsSearchParams = Record<string, string | string[] | undefined>;

type MaterialsPageProps = {
  searchParams: Promise<MaterialsSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | null {
  const raw = typeof value === "string" ? value : Array.isArray(value) ? value[0] : undefined;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

async function MaterialsContent({ searchParams }: MaterialsPageProps) {
  const student = await getSessionStudent();
  if (!student) {
    redirect("/login?expired=1");
  }

  const [data, resolvedParams] = await Promise.all([
    getMaterialsPage(student),
    searchParams,
  ]);
  if (!data) {
    redirect("/login?expired=1");
  }

  const initialSubject = firstParam(resolvedParams.subject);

  return <MaterialsScreen data={data} initialSubject={initialSubject} />;
}

export default function MaterialsPage({ searchParams }: MaterialsPageProps) {
  return (
    <Suspense fallback={<MaterialsSkeleton />}>
      <MaterialsContent searchParams={searchParams} />
    </Suspense>
  );
}
