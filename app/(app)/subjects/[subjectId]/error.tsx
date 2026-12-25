"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function SubjectDetailError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't load this subject." reset={reset} />;
}
