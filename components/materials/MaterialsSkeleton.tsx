import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/materials`, matching the full-width header, chips, and grouped hairline rows. */
export function MaterialsSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading materials"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12"
    >
      <div className="grid gap-4">
        <SkelLine className="h-3 w-28" />
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <SkelLine className="h-12 w-56 rounded-sm" />
          <SkelBlock className="h-11 w-full rounded-pill md:w-80" />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-y border-line py-3">
        <SkelBlock className="h-8.5 w-16 rounded-pill" />
        <SkelBlock className="h-8.5 w-18 rounded-pill" />
        <SkelBlock className="h-8.5 w-18 rounded-pill" />
        <SkelBlock className="h-8.5 w-18 rounded-pill" />
      </div>

      <div className="grid gap-7">
        {[0, 1].map((group) => (
          <div key={group} className="grid">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-2.5">
              <div className="flex items-center gap-2.5">
                <SkelBlock className="size-2.5 rounded-full" />
                <SkelLine className="h-5 w-48" />
              </div>
              <SkelLine className="h-4 w-24" />
            </div>

            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex min-h-15 items-center gap-3 border-b border-line px-2 py-3 sm:px-3"
              >
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5 lg:flex lg:items-center lg:gap-x-4">
                  <SkelLine className="h-3 w-32 lg:w-44 lg:flex-none" />
                  <SkelLine className="h-4 w-64 max-w-full lg:flex-1" />
                  <SkelLine className="hidden h-3 w-28 lg:block lg:w-40 lg:flex-none" />
                  <SkelLine className="hidden h-3 w-16 lg:block lg:w-24 lg:flex-none" />
                  <SkelLine className="hidden h-3 w-14 lg:block lg:w-20 lg:flex-none" />
                </div>
                <SkelBlock className="size-4 flex-none rounded-xs" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </main>
  );
}
