import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/quizzes`, matching the full-width header, subject chips, and unit rows. */
export function QuizzesSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading quizzes"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12"
    >
      <div className="grid gap-3">
        <SkelLine className="h-3 w-52" />
        <SkelLine className="h-12 w-48 max-w-full" />
        <SkelLine className="h-3.5 w-96 max-w-full" />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-y border-line py-3">
        <SkelBlock className="h-8.5 w-16 rounded-pill" />
        <SkelBlock className="h-8.5 w-20 rounded-pill" />
        <SkelBlock className="h-8.5 w-22 rounded-pill" />
        <SkelBlock className="h-8.5 w-18 rounded-pill" />
      </div>

      <div className="grid gap-8">
        {[0, 1].map((subject) => (
          <section key={subject} className="grid">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-2.5">
              <div className="flex items-center gap-2.5">
                <SkelBlock className="size-2.5 rounded-full" />
                <SkelLine className="h-5 w-52 max-w-full" />
              </div>
              <SkelLine className="h-3 w-16" />
            </div>

            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex flex-col gap-3 border-b border-line py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="grid min-w-0 gap-2">
                  <SkelLine className="h-5 w-64 max-w-full" />
                  <div className="flex items-center gap-3">
                    <SkelLine className="h-3 w-28" />
                    <SkelLine className="h-3 w-20" />
                  </div>
                </div>
                <SkelBlock className="h-9 w-28 flex-none rounded-pill" />
              </div>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
