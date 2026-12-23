"use client";

import { useEffect } from "react";
import { FacultyError } from "@/components/faculty/ui/FacultyError";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";

type FacultyAssignmentErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function FacultyAssignmentError({
  error,
  reset,
  unstable_retry,
}: FacultyAssignmentErrorProps) {
  useEffect(() => {
    console.error("Faculty assignment route error:", error);
  }, [error]);

  return (
    <FacultyPage>
      <FacultyError
        title="Couldn't load this assignment"
        retry={() => (unstable_retry ? unstable_retry() : reset())}
      />
    </FacultyPage>
  );
}
