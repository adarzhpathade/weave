"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function NoteDetailError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="Couldn't load this note." reset={reset} />;
}
