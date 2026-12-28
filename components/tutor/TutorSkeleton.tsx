import { cx } from "@/components/assignments/classes";

export function TutorSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading AI tutor"
      className="flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen pb-tutor md:px-8 xl:px-12"
    >
      <div className="grid gap-4">
        <span className="skel h-3 w-44 rounded-sm" />
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <span className="skel h-12 w-36 rounded-sm" />
          <div className="flex items-center gap-2">
            <span className="skel h-9 w-28 rounded-pill" />
            <span className="skel h-9 w-28 rounded-pill" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 border-y border-line py-3">
        <span className="skel h-8.5 w-16 rounded-pill" />
        <span className="skel h-8.5 w-20 rounded-pill" />
        <span className="skel h-8.5 w-18 rounded-pill" />
        <span className="skel h-8.5 w-22 rounded-pill" />
      </div>

      <div className="mx-auto grid w-full max-w-column gap-6 py-4 md:py-8">
        <div className="grid gap-2.5">
          <span className="skel h-12 w-56 rounded-sm" />
          <span className="skel h-12 w-72 max-w-full rounded-sm" />
          <span className="skel mt-1 h-4 w-80 max-w-full rounded-sm" />
        </div>

        <div className="grid gap-2 border-t border-line pt-4">
          <span className="skel h-3 w-24 rounded-sm" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="border-b border-line py-3">
              <span className={cx("skel block h-4 rounded-sm", i === 1 ? "w-4/5" : "w-3/4")} />
            </div>
          ))}
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-3 bottom-composer z-30 mx-auto max-w-column">
        <div className="skel h-14 w-full rounded-lg" />
      </div>
    </main>
  );
}
