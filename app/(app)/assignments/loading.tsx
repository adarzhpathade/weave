export default function AssignmentsLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading assignments"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen"
    >
      <div className="flex items-center justify-between gap-2.5">
        <span className="skel h-3 w-36 rounded-sm" />
        <span className="skel h-11 w-36 rounded-pill lg:h-9" />
      </div>
      <span className="skel h-12 w-48 rounded-sm" />
      <div className="grid gap-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-2.5 rounded-md bg-surface px-4 py-3.5">
            <div className="flex justify-between">
              <span className="skel h-3 w-24 rounded-sm" />
              <span className="skel h-6 w-20 rounded-pill" />
            </div>
            <span className="skel h-5 w-3/4 rounded-sm" />
            <span className="skel h-4 w-32 rounded-sm" />
          </div>
        ))}
      </div>
    </main>
  );
}
