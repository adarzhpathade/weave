"use client";

import { useEffect } from "react";
import { FacultyError } from "@/components/faculty/ui/FacultyError";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";

type FacultyAnnouncementsErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function FacultyAnnouncementsError({
  error,
  reset,
  unstable_retry,
}: FacultyAnnouncementsErrorProps) {
  useEffect(() => {
    console.error("Faculty announcements route error:", error);
  }, [error]);

  return (
    <FacultyPage>
      <FacultyError
        title="Couldn't load announcements"
        retry={() => (unstable_retry ? unstable_retry() : reset())}
      />
    </FacultyPage>
  );
}
