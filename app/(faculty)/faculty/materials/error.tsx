"use client";

import { useEffect } from "react";
import { FacultyError } from "@/components/faculty/ui/FacultyError";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";

type FacultyMaterialsErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function FacultyMaterialsError({
  error,
  reset,
  unstable_retry,
}: FacultyMaterialsErrorProps) {
  useEffect(() => {
    console.error("Faculty materials route error:", error);
  }, [error]);

  return (
    <FacultyPage>
      <FacultyError
        title="Couldn't load materials"
        retry={() => (unstable_retry ? unstable_retry() : reset())}
      />
    </FacultyPage>
  );
}
