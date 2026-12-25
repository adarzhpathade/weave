"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function NewNoteError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't open new note." reset={reset} />;
}
