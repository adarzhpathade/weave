"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function AssignmentsError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't load assignments." reset={reset} />;
}
