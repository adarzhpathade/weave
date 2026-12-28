"use client";

import { useEffect } from "react";
import { FacultyError } from "@/components/faculty/ui/FacultyError";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";

type AdminErrorBoundaryProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function AdminRouteError({ error, reset, unstable_retry }: AdminErrorBoundaryProps) {
  useEffect(() => {
    console.error("Admin route error:", error);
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
