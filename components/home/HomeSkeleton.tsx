// Loading state for Home (use as the route's loading.tsx / Suspense fallback). Matches 4-card HomeScreen.
export function HomeSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading your home"
      className="@container mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen"
    >
      <div className="flex items-center justify-between">
        <span className="skel h-3 w-28 rounded-sm" />
        <div className="flex gap-2">
          <span className="skel size-10 rounded-full" />
          <span className="skel size-10 rounded-full" />
        </div>
      </div>
      <div className="mt-0.5 mb-1 grid gap-2">
        <span className="skel h-10 w-2/5 rounded-sm" />
        <span className="skel h-10 w-3/5 rounded-sm" />
      </div>
      <section className="grid gap-3.5 rounded-md border border-line bg-surface p-5">
        <span className="skel h-3 w-28 rounded-sm" />
        <span className="skel h-6 w-4/5 rounded-sm" />
        <span className="skel h-8 w-2/5 rounded-sm" />
      </section>
      <section className="grid gap-3.5 rounded-md border border-line bg-surface p-4.5">
        <span className="skel h-3 w-32 rounded-sm" />
        <span className="skel h-8 w-1/3 rounded-sm" />
        <span className="skel h-2 w-full rounded-pill" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="skel h-10 rounded-sm" />
          ))}
        </div>
      </section>
      {[0, 1].map((i) => (
        <section key={i} className="grid gap-3 rounded-md border border-line bg-surface p-4.5">
          <span className="skel h-3 w-28 rounded-sm" />
          <span className="skel h-10 w-full rounded-sm" />
        </section>
      ))}
    </main>
  );
}
