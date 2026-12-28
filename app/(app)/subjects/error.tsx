"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function SubjectsError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't load subjects." reset={reset} />;
}
