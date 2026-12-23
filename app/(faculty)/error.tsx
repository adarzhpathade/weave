"use client";

import { useEffect } from "react";
import { FacultyError } from "@/components/faculty/ui/FacultyError";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";

type FacultyErrorBoundaryProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function FacultyRouteError({ error, reset, unstable_retry }: FacultyErrorBoundaryProps) {
  useEffect(() => {
    console.error("Faculty route error:", error);
  }, [error]);

  return (
    <FacultyPage>
      <FacultyError
        title="Couldn't load this page"
        retry={() => (unstable_retry ? unstable_retry() : reset())}
      />
    </FacultyPage>
  );
}
