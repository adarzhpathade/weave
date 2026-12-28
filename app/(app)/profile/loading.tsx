export default function ProfileLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading profile"
      className="mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-screen"
    >
      <span className="skel h-3 w-44 rounded-sm" />
      <span className="skel h-12 w-56 rounded-sm" />
      <div className="mt-3 grid gap-2.5">
        <span className="skel h-4 w-24 rounded-sm" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex justify-between border-t border-line py-3">
            <span className="skel h-4 w-24 rounded-sm" />
            <span className="skel h-4 w-32 rounded-sm" />
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-2.5">
        <span className="skel h-4 w-28 rounded-sm" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between border-t border-line py-3">
            <span className="skel h-4 w-36 rounded-sm" />
            <span className="skel h-8 w-13 rounded-pill" />
          </div>
        ))}
      </div>
    </main>
  );
}
