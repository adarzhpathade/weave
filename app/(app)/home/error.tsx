"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function HomeError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't load Home." reset={reset} />;
}
