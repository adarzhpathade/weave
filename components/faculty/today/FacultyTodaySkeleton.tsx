import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/**
 * Loading skeleton for `/faculty`, matching the exact two-column desktop grid,
 * header actions, greeting, dark hero, due-this-week rows, class tiles and announcement.
 */
export function FacultyTodaySkeleton() {
  return (
    <FacultyPage busy label="Loading Today">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SkelLine className="h-3 w-44" />
        <div className="flex items-center gap-2">
          <SkelBlock className="h-11 w-40 rounded-pill" />
          <SkelBlock className="h-11 w-36 rounded-pill" />
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-12 md:items-start md:gap-6 xl:grid-cols-faculty xl:gap-7">
        <div className="grid min-w-0 gap-6 md:col-span-7 lg:col-span-8 xl:col-auto">
          <div className="grid gap-2">
            <SkelLine className="h-14 w-52 max-w-full" />
            <SkelLine className="h-14 w-72 max-w-full" />
          </div>

          <div className="grid gap-5 rounded-md border border-line bg-surface p-5 sm:p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="grid min-w-0 flex-1 gap-3">
                <SkelLine className="h-3 w-28" />
                <SkelLine className="h-7 w-4/5 max-w-md" />
                <div className="flex flex-wrap items-center gap-2">
                  <SkelBlock className="h-6.5 w-18 rounded-pill" />
                  <SkelBlock className="h-6.5 w-18 rounded-pill" />
                  <SkelLine className="h-3 w-28" />
                </div>
              </div>
              <div className="grid justify-items-start gap-2 sm:justify-items-end">
                <SkelBlock className="h-14 w-20 rounded-sm" />
                <SkelLine className="h-3 w-20" />
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="grid min-w-0 flex-1 gap-2">
                <SkelBlock className="h-2 w-full rounded-pill" />
                <SkelLine className="h-3 w-64 max-w-full" />
              </div>
              <SkelBlock className="h-11 w-36 rounded-pill" />
            </div>
          </div>

          <div className="grid gap-3 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3">
              <SkelLine className="h-4 w-28" />
              <SkelLine className="h-3.5 w-24" />
            </div>
            <div className="border-t border-line">
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="flex min-h-15 items-center gap-3.5 border-b border-line px-3 py-2.5"
                >
                  <SkelBlock className="h-11 w-11 flex-none rounded-sm" />
                  <SkelLine className="h-4 min-w-0 flex-1" />
                  <SkelBlock className="hidden h-6.5 w-24 rounded-pill sm:block" />
                  <SkelLine className="h-3 w-14 flex-none" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid min-w-0 gap-6 md:col-span-5 md:border-l md:border-line md:pl-6 lg:col-span-4 xl:col-auto xl:pl-7">
          <div className="grid gap-3 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3">
              <SkelLine className="h-4 w-20" />
              <SkelLine className="h-3.5 w-14" />
            </div>
            <div className="grid gap-2">
              {[0, 1, 2, 3].map((tile) => (
                <SkelBlock key={tile} className="h-21 w-full rounded-md" />
              ))}
            </div>
          </div>

          <div className="grid gap-3 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3">
              <SkelLine className="h-4 w-36" />
              <SkelBlock className="h-7.5 w-16 rounded-pill" />
            </div>
            <div className="grid gap-2 py-1">
              <SkelLine className="h-3 w-40" />
              <SkelLine className="h-4 w-full" />
              <SkelLine className="h-3.5 w-5/6" />
              <SkelLine className="h-3 w-24" />
            </div>
          </div>
        </div>
      </div>
    </FacultyPage>
  );
}
