"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

type MaterialsErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  unstable_retry?: () => void;
};

export default function MaterialsError({
  error,
  reset,
  unstable_retry,
}: MaterialsErrorProps) {
  useEffect(() => {
    console.error("Student materials route error:", error);
  }, [error]);

  return (
    <main className="flex w-full flex-1 flex-col px-4.5 pt-screen pb-screen md:px-8 xl:px-12">
      <div
        role="alert"
        className="grid justify-items-start gap-3 border-t border-line py-8"
      >
        <span className="flex items-center gap-2 font-mono text-label tracking-label text-muted uppercase before:size-2 before:flex-none before:rounded-full before:bg-missing">
          Error
        </span>
        <h1 className="font-display text-h2 font-black tracking-display text-ink">
          Couldn&apos;t load materials
        </h1>
        <p className="max-w-lg text-small text-muted">
          Check your connection and try again.
        </p>
        <Button
          variant="ink"
          onClick={() => (unstable_retry ? unstable_retry() : reset())}
          className="mt-1"
        >
          Try again
        </Button>
      </div>
    </main>
  );
}
