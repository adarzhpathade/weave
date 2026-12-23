import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/classes/[subjectId]/[divisionId]`. */
export function ClassDetailSkeleton() {
  return (
    <FacultyPage busy label="Loading class details">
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

      <div className="grid gap-6">
        <div className="grid gap-3">
          <SkelLine className="h-4 w-36" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-4 md:grid-cols-4 md:gap-0">
            {[0, 1, 2, 3].map((band) => (
              <div
                key={band}
                className={
                  band === 0
                    ? "grid gap-2 pr-2 md:pr-5"
                    : band === 1
                      ? "grid gap-2 border-l border-line pl-4 md:px-5"
                      : band === 2
                        ? "grid gap-2 pr-2 md:border-l md:border-line md:px-5"
                        : "grid gap-2 border-l border-line pl-4 md:pl-5"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <SkelLine className="h-3.5 w-20" />
                  <SkelLine className="h-4 w-6" />
                </div>
                <SkelBlock className="h-2 w-full rounded-pill" />
              </div>
            ))}
          </div>
          <SkelLine className="h-3 w-52" />
        </div>

        <div className="grid gap-3 border-t border-line pt-4">
          <SkelLine className="h-4 w-28" />
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
            <SkelLine className="h-4 w-64 max-w-full" />
            <div className="flex items-center gap-3">
              <SkelBlock className="h-2 w-40 rounded-pill sm:w-48" />
              <SkelLine className="h-3 w-24" />
            </div>
          </div>
        </div>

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
      </div>
    </FacultyPage>
  );
}
