import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { MarkingScreen } from "@/components/faculty/marking/MarkingScreen";
import { MarkingSkeleton } from "@/components/faculty/marking/MarkingSkeleton";
import { FreshOnReturn } from "@/components/ui/FreshOnReturn";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getMarkingData } from "@/lib/db/queries/faculty/assignments";

export const metadata = { title: "Marking" };

type MarkingPageProps = {
  params: Promise<{ assignmentId: string }>;
};

async function MarkingContent({ params }: MarkingPageProps) {
  const [{ assignmentId }, faculty] = await Promise.all([params, getSessionFaculty()]);
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const data = await getMarkingData(faculty, assignmentId);
  if (!data) {
    notFound();
  }

  return (
    <FreshOnReturn data={data}>
      <MarkingScreen initialData={data} />
    </FreshOnReturn>
  );
}

export default function MarkingPage({ params }: MarkingPageProps) {
  return (
    <Suspense fallback={<MarkingSkeleton />}>
      <MarkingContent params={params} />
    </Suspense>
  );
}
