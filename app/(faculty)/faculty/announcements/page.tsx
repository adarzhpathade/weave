import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { AnnouncementsScreen } from "@/components/faculty/announcements/AnnouncementsScreen";
import { AnnouncementsSkeleton } from "@/components/faculty/announcements/AnnouncementsSkeleton";
import { getSessionFaculty } from "@/lib/auth/faculty";
import { getFacultyAnnouncements } from "@/lib/db/queries/faculty/announcements";

export const metadata = { title: "Announcements" };

type AnnouncementsSearchParams = Record<string, string | string[] | undefined>;

type FacultyAnnouncementsPageProps = {
  searchParams: Promise<AnnouncementsSearchParams>;
};

function parseOpenNew(params: AnnouncementsSearchParams): boolean {
  const raw = params.new;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "1";
}

async function FacultyAnnouncementsContent({ searchParams }: FacultyAnnouncementsPageProps) {
  const faculty = await getSessionFaculty();
  if (!faculty) {
    redirect("/login?expired=1");
  }

  const [items, resolvedParams] = await Promise.all([
    getFacultyAnnouncements(faculty),
    searchParams,
  ]);

  if (!items) {
    notFound();
  }

  const now = new Date().toISOString();
  const openNew = parseOpenNew(resolvedParams);

  return (
    <AnnouncementsScreen
      items={items}
      teaching={faculty.teaching}
      now={now}
      openNew={openNew}
    />
  );
}

export default function FacultyAnnouncementsPage({ searchParams }: FacultyAnnouncementsPageProps) {
  return (
    <Suspense fallback={<AnnouncementsSkeleton />}>
      <FacultyAnnouncementsContent searchParams={searchParams} />
    </Suspense>
  );
}
