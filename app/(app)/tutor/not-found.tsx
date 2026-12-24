import Link from "next/link";
import { inkButtonSm } from "@/components/notes/styles";

export default function TutorNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-column flex-1 flex-col justify-center gap-3 px-4.5 pt-screen pb-screen">
      <span className="font-mono text-label tracking-label text-muted uppercase">Not found</span>
      <h1 className="font-display text-screen-title font-black tracking-display text-ink">
        Chat not found.
      </h1>
      <p className="max-w-md text-small text-muted">
        This conversation may have been deleted or belongs to another account.
      </p>
      <div className="pt-2">
        <Link href="/tutor" className={inkButtonSm}>
          Start a new chat
        </Link>
      </div>
    </main>
  );
}
