// Loading state for Graph (use as the route's loading.tsx / Suspense fallback). Same frame as GraphScreen.
const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

export function GraphSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading your graph"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen md:h-dvh md:max-w-none md:gap-0 md:overflow-hidden md:p-0 md:pt-safe"
    >
      {/* phone skeleton */}
      <div className="grid gap-4 md:hidden">
        <div className="flex items-center justify-between">
          <span className="skel h-3 w-24 rounded-sm" />
          <span className="skel h-9 w-44 rounded-pill" />
        </div>
        <span className="skel h-11 w-2/5 rounded-sm" />
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="skel h-8.5 w-16 rounded-pill" />
          ))}
        </div>
        <span className="skel h-3 w-64 rounded-sm" />
        <div className="grid grid-cols-3 gap-x-8 gap-y-5 py-2">
          {ROWS.map((i) => (
            <div key={i} className="contents">
              <span className={i === 3 ? "skel h-3.5 w-full rounded-sm" : "h-3.5"} />
              <span className={i % 2 === 0 ? "skel h-3.5 w-4/5 rounded-sm" : "h-3.5"} />
              <span className="skel h-3.5 w-full rounded-sm" />
            </div>
          ))}
        </div>
      </div>

      {/* tablet + desktop skeleton: slim header line + one large canvas block, no page scroll */}
      <div className="hidden flex-none items-center justify-between gap-4 border-b border-line px-5 py-2.5 md:flex lg:px-6">
        <div className="flex items-center gap-3">
          <span className="skel h-6 w-44 rounded-sm" />
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="skel h-8.5 w-14 rounded-pill" />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="skel h-4 w-44 rounded-sm" />
          <span className="skel h-9 w-36 rounded-pill" />
          <span className="skel h-9 w-32 rounded-pill" />
        </div>
      </div>

      <div className="hidden min-h-0 flex-1 p-5 md:block lg:p-6">
        <div className="skel size-full rounded-md" />
      </div>
    </main>
  );
}
