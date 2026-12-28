import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SearchScreen } from "@/components/search/SearchScreen";
import { SearchSkeleton } from "@/components/search/SearchSkeleton";
import { getSessionStudent } from "@/lib/auth/session";
import { searchStudentContent } from "@/lib/db/queries/search";

export const metadata = { title: "Search" };

type SearchParams = Record<string, string | string[] | undefined>;

type SearchPageProps = {
  searchParams: Promise<SearchParams>;
};

function firstParam(value: string | string[] | undefined): string {
  const raw = typeof value === "string" ? value : Array.isArray(value) ? value[0] : undefined;
  return raw ?? "";
}

async function SearchContent({ searchParams }: SearchPageProps) {
  const [student, resolvedParams] = await Promise.all([getSessionStudent(), searchParams]);
  if (!student) {
    redirect("/login?expired=1");
  }

  const rawQuery = firstParam(resolvedParams.q);
  const data = await searchStudentContent(student, rawQuery);
  if (!data) {
    redirect("/login?expired=1");
  }

  return (
    <SearchScreen
      initialQuery={data.query}
      data={data}
      now={new Date().toISOString()}
    />
  );
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
