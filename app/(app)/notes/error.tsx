"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function NotesError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't load your notes." reset={reset} />;
}
