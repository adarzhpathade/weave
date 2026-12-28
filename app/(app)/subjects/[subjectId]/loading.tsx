export default function SubjectDetailLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading subject"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 pb-screen"
    >
      <div className="grid gap-3.5 rounded-b-hero border-b border-line bg-surface px-4.5 pt-screen pb-5.5">
        <div className="flex items-center justify-between">
          <span className="skel size-11 rounded-full lg:size-10" />
          <span className="skel h-3 w-20 rounded-sm" />
        </div>
        <span className="skel h-10 w-3/4 rounded-sm" />
        <div className="grid grid-cols-2 gap-4 pt-2">
          <span className="skel h-8 w-20 rounded-sm" />
          <span className="skel h-8 w-16 rounded-sm" />
        </div>
      </div>
      <div className="grid gap-2.5 px-4.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-2.5 rounded-md bg-surface px-4 py-3.5">
            <span className="skel h-4 w-2/3 rounded-sm" />
            <span className="skel h-2 w-full rounded-pill" />
          </div>
        ))}
      </div>
    </main>
  );
}
