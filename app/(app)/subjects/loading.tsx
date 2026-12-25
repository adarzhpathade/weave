export default function SubjectsLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading subjects"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen"
    >
      <span className="skel h-3 w-36 rounded-sm" />
      <span className="skel h-12 w-48 rounded-sm" />
      <div className="flex gap-1.5">
        <span className="skel h-11 w-20 rounded-pill lg:h-8.5" />
        <span className="skel h-11 w-20 rounded-pill lg:h-8.5" />
        <span className="skel h-11 w-24 rounded-pill lg:h-8.5" />
      </div>
      <span className="skel h-12 w-full rounded-pill" />
      <div className="grid gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid min-h-scard gap-2 rounded-scard border border-line bg-surface p-4.5">
            <span className="skel h-3 w-28 rounded-sm" />
            <span className="skel h-6 w-2/3 rounded-sm" />
          </div>
        ))}
      </div>
    </main>
  );
}
