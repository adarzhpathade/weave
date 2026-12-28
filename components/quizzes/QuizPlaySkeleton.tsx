import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/quizzes/[quizId]` matching the centered column layout. */
export function QuizPlaySkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading quiz"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-6 px-4.5 pt-screen pb-screen"
    >
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SkelBlock className="size-10 rounded-full" />
            <SkelBlock className="h-6.5 w-16 rounded-pill" />
            <SkelLine className="h-3.5 w-36 max-w-full" />
          </div>
          <SkelLine className="h-3.5 w-12" />
        </div>
        <SkelBlock className="h-1 w-full rounded-pill" />
      </div>

      <div className="grid gap-2.5 py-2">
        <SkelLine className="h-7 w-full" />
        <SkelLine className="h-7 w-4/5" />
      </div>

      <div className="grid gap-2.5">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="flex min-h-12 items-center gap-3.5 rounded-md border border-line bg-surface px-4 py-3">
            <SkelBlock className="size-7.5 flex-none rounded-full" />
            <SkelLine className="h-4 w-3/4" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
        <SkelBlock className="h-button w-24 rounded-pill" />
        <SkelBlock className="h-button w-28 rounded-pill" />
      </div>
    </main>
  );
}
