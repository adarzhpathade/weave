import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/classes/[subjectId]/[divisionId]`. */
export function ClassDetailSkeleton() {
  const sideSkeleton = (
    <div className="grid min-w-0 gap-6">
      <div className="grid gap-3">
        <SkelLine className="h-4 w-36" />
        <div className="grid border-t border-line">
          {[0, 1, 2, 3].map((band) => (
            <div key={band} className="grid gap-2 border-b border-line py-3">
              <div className="flex items-center justify-between gap-3">
                <SkelLine className="h-3.5 w-24" />
                <SkelLine className="h-4 w-8" />
              </div>
              <SkelBlock className="h-2 w-full rounded-pill" />
            </div>
          ))}
        </div>
        <SkelLine className="h-3 w-52" />
      </div>

      <div className="grid gap-3 border-t border-line pt-6">
        <SkelLine className="h-4 w-28" />
        <div className="grid gap-2.5">
          <SkelLine className="h-4 w-56 max-w-full" />
          <SkelBlock className="h-2 w-full rounded-pill" />
          <SkelLine className="h-3 w-24" />
        </div>
      </div>
    </div>
  );

  return (
    <FacultyPage
      busy
      label="Loading class details"
      side={sideSkeleton}
      sideLabel="Class progress summary"
    >
      <div className="grid gap-4 rounded-hero border border-line bg-surface px-5 py-5 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SkelBlock className="size-10 rounded-full" />
            <SkelLine className="h-3 w-32" />
          </div>
          <SkelBlock className="h-10 w-40 rounded-pill" />
        </div>

        <SkelLine className="h-10 w-96 max-w-full" />

        <div className="grid grid-cols-2 gap-y-3 border-t border-line pt-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className={
                item === 0
                  ? "grid gap-2 pr-4"
                  : item === 2
                    ? "grid gap-2 pr-4 sm:border-l sm:border-line sm:pl-4"
                    : "grid gap-2 border-l border-line pl-4"
              }
            >
              <SkelLine className="h-3 w-20" />
              <SkelLine className="h-8 w-20" />
            </div>
          ))}
        </div>
      </div>

      <SkelBlock className="h-9.5 w-72 max-w-full rounded-pill" />

      <div className="grid gap-3 border-t border-line pt-4">
        <SkelLine className="h-4 w-24" />
        <div className="border-t border-line">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="flex min-h-15 items-center justify-between gap-4 border-b border-line px-2 py-3.5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <SkelLine className="h-3 w-7 flex-none" />
                <SkelLine className="h-4 w-56 max-w-full" />
              </div>
              <SkelBlock className="hidden h-2 w-56 rounded-pill md:block xl:w-72" />
              <SkelLine className="h-4 w-10 flex-none" />
            </div>
          ))}
        </div>
      </div>
    </FacultyPage>
  );
}
