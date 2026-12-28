import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Shimmering hairline groups placeholder used both in the route skeleton and while searching. */
export function SearchResultsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Searching" className="grid gap-7">
      {[0, 1].map((group) => (
        <div key={group} className="grid">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-2.5">
            <SkelLine className="h-5 w-28" />
            <SkelLine className="h-3.5 w-14" />
          </div>

          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex min-h-15 items-center gap-3 border-b border-line px-2 py-3 sm:px-3"
            >
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5 lg:flex lg:items-center lg:gap-x-4">
                <SkelLine className="h-3 w-32 lg:w-44 lg:flex-none" />
                <SkelLine className="h-4 w-64 max-w-full lg:flex-1" />
                <SkelLine className="hidden h-3 w-36 lg:block lg:w-48 lg:flex-none" />
              </div>
              <SkelBlock className="size-4 flex-none rounded-xs" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Route-level loading skeleton for `/search`, matching the full-width student page header. */
export function SearchSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading search"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-screen md:px-8 xl:px-12"
    >
      <div className="grid gap-4">
        <SkelLine className="h-3 w-28" />
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6">
          <SkelLine className="h-12 w-48 rounded-sm" />
          <SkelBlock className="h-11 w-full rounded-pill md:max-w-md" />
        </div>
      </div>

      <SearchResultsSkeleton />
    </main>
  );
}
