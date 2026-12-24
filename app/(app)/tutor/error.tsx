"use client";

import Link from "next/link";
import { ghostButtonSm, inkButtonSm } from "@/components/notes/styles";

export default function TutorError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-column flex-1 flex-col justify-center gap-3 px-4.5 pt-screen pb-screen">
      <span className="font-mono text-label tracking-label text-muted uppercase">Tutor</span>
      <h1 className="font-display text-screen-title font-black tracking-display text-ink">
        Couldn&apos;t load tutor.
      </h1>
      <p className="max-w-md text-small text-muted">
        Something went wrong while loading your chats. Check your connection and try again.
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <button type="button" onClick={reset} className={inkButtonSm}>
          Try again
        </button>
        <Link href="/home" className={ghostButtonSm}>
          Go home
        </Link>
      </div>
    </main>
  );
}
