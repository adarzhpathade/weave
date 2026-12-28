"use client";

import Link from "next/link";
import type { JSX } from "react";
import { Button } from "@/components/ui/button";

export function RouteError({
  title = "Something went wrong.",
  message = "We couldn't load this page right now. Check your connection and try again.",
  reset,
}: {
  title?: string;
  message?: string;
  reset: () => void;
}): JSX.Element {
  return (
    <main className="mx-auto flex w-full max-w-column flex-1 flex-col justify-center gap-4 px-4.5 pt-screen pb-screen">
      <div className="grid gap-3 rounded-md border border-missing bg-surface p-5">
        <span className="flex items-center gap-2 font-mono text-label tracking-label text-muted uppercase">
          <span aria-hidden="true" className="size-2 rounded-full bg-missing" />
          Error
        </span>
        <h1 className="font-display text-title font-black tracking-title text-ink">{title}</h1>
        <p className="text-small text-muted">{message}</p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <Button variant="ink" onClick={reset}>
            Try again
          </Button>
          <Link
            href="/home"
            className="inline-flex h-button items-center justify-center rounded-pill border border-line px-5.5 text-button font-bold text-ink transition-colors duration-fast hover:border-ink"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
