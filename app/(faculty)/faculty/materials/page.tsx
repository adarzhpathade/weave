import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MaterialsScreen } from "@/components/faculty/materials/MaterialsScreen";
import { MaterialsSkeleton } from "@/components/faculty/materials/MaterialsSkeleton";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getFacultyMaterials } from "@/lib/db/queries/faculty/materials";

export const metadata = { title: "Materials" };

type MaterialsSearchParams = Record<string, string | string[] | undefined>;

type FacultyMaterialsPageProps = {
  searchParams: Promise<MaterialsSearchParams>;
};

function parseOpenNew(params: MaterialsSearchParams): boolean {
  const raw = params.new;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "1";
}

async function FacultyMaterialsContent({ searchParams }: FacultyMaterialsPageProps) {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const [data, resolvedParams] = await Promise.all([
    getFacultyMaterials(faculty),
    searchParams,
  ]);

  const openNew = parseOpenNew(resolvedParams);

  return <MaterialsScreen data={data} teaching={faculty.teaching} openNew={openNew} />;
}

export default function FacultyMaterialsPage({ searchParams }: FacultyMaterialsPageProps) {
  return (
    <Suspense fallback={<MaterialsSkeleton />}>
      <FacultyMaterialsContent searchParams={searchParams} />
    </Suspense>
  );
}
