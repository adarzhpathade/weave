// Loading state for Graph (use as the route's loading.tsx / Suspense fallback). Same frame as GraphScreen.
const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];
const PANEL_ROWS = [0, 1, 2, 3];

export function GraphSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading your graph"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen md:max-w-none lg:max-w-graph-wide lg:px-8"
    >
      <div className="flex items-center justify-between">
        <span className="skel h-3 w-24 rounded-sm" />
        <span className="skel h-9 w-44 rounded-pill md:hidden" />
      </div>
      <span className="skel h-11 w-2/5 rounded-sm" />
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="skel h-8.5 w-16 rounded-pill" />
        ))}
      </div>

      {/* phone skeleton */}
      <div className="grid gap-4 md:hidden">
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

      {/* tablet + desktop skeleton */}
      <div className="hidden gap-4 md:grid">
        <div className="grid gap-3 rounded-lg border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="skel h-8 w-56 rounded-sm" />
            <span className="skel h-9 w-56 rounded-pill" />
          </div>
          <span className="skel h-2 w-full rounded-pill" />
        </div>

        <div className="grid gap-5 lg:grid-cols-graph lg:items-start">
          <div className="grid gap-4 rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid gap-2">
                <span className="skel h-3 w-28 rounded-sm" />
                <span className="skel h-7 w-72 rounded-sm" />
              </div>
              <div className="flex gap-2">
                <span className="skel h-9 w-40 rounded-pill" />
                <span className="skel h-9 w-36 rounded-pill" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-x-8 gap-y-5 py-4">
              {ROWS.map((i) => (
                <div key={i} className="contents">
                  <span className={i === 3 ? "skel h-3.5 w-full rounded-sm" : "h-3.5"} />
                  <span className={i % 2 === 0 ? "skel h-3.5 w-4/5 rounded-sm" : "h-3.5"} />
                  <span className="skel h-3.5 w-full rounded-sm" />
                </div>
              ))}
            </div>
            <span className="skel h-3 w-72 rounded-sm" />
          </div>

          <div className="grid gap-3 rounded-lg border border-line bg-surface p-5">
            <span className="skel h-3 w-28 rounded-sm" />
            <span className="skel h-6 w-44 rounded-sm" />
            <span className="skel h-8 w-36 rounded-sm" />
            <div className="grid gap-2">
              {PANEL_ROWS.map((i) => (
                <span key={i} className="skel h-16 w-full rounded-sm" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
