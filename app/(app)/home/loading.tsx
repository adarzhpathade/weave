export default function HomeLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading home"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen"
    >
      <div className="flex items-center justify-between gap-2.5">
        <span className="skel h-3 w-36 rounded-sm" />
        <div className="flex items-center gap-2">
          <span className="skel size-11 rounded-full lg:size-10" />
          <span className="skel size-11 rounded-full lg:size-10" />
        </div>
      </div>
      <div className="grid gap-2">
        <span className="skel h-10 w-44 rounded-sm" />
        <span className="skel h-10 w-36 rounded-sm" />
      </div>
      <div className="grid gap-3.5 rounded-md border border-line bg-surface p-5">
        <span className="skel h-3 w-28 rounded-sm" />
        <span className="skel h-6 w-3/4 rounded-sm" />
        <span className="skel h-8 w-32 rounded-sm" />
      </div>
      <div className="grid gap-3.5 rounded-md border border-line bg-surface p-4.5">
        <span className="skel h-3 w-36 rounded-sm" />
        <span className="skel h-8 w-24 rounded-sm" />
        <span className="skel h-2 w-full rounded-pill" />
      </div>
      <div className="grid gap-3 rounded-md border border-line bg-surface p-4.5">
        <span className="skel h-3 w-28 rounded-sm" />
        <span className="skel h-12 w-full rounded-sm" />
        <span className="skel h-12 w-full rounded-sm" />
      </div>
    </main>
  );
}
