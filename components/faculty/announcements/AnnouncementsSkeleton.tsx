import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/announcements`, mirroring the two-column list + sticky composer layout. */
export function AnnouncementsSkeleton() {
  return (
    <FacultyPage busy label="Loading announcements">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <SkelLine className="h-3 w-48" />
          <SkelBlock className="h-button w-24 rounded-pill lg:hidden" />
        </div>
        <SkelLine className="h-12 w-72 max-w-full" />
      </div>

      <div className="grid gap-10 lg:grid-cols-faculty lg:items-start lg:gap-14">
        <div className="grid min-w-0 gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-y border-line py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <SkelBlock className="h-8.5 w-16 rounded-pill" />
              <SkelBlock className="h-8.5 w-20 rounded-pill" />
              <SkelBlock className="h-8.5 w-18 rounded-pill" />
              <SkelBlock className="h-8.5 w-24 rounded-pill" />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <SkelBlock className="h-8.5 w-16 rounded-pill" />
              <SkelBlock className="h-8.5 w-16 rounded-pill" />
            </div>
          </div>

          <div className="grid">
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <SkelLine className="h-3 w-16" />
              <SkelLine className="h-3 w-6" />
            </div>

            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex flex-col gap-3 border-b border-line px-2 py-4 sm:flex-row sm:items-start sm:gap-4 sm:px-3"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                  <SkelLine className="mt-1 h-3 w-10 flex-none" />
                  <div className="grid min-w-0 flex-1 gap-2">
                    <div className="flex items-center gap-2">
                      <SkelLine className="h-3 w-12" />
                      <SkelBlock className="h-6.5 w-24 rounded-pill" />
                    </div>
                    <SkelLine className="h-5 w-3/4 max-w-full" />
                    <SkelLine className="h-3.5 w-full" />
                    <SkelLine className="h-3.5 w-2/3" />
                  </div>
                </div>

                <div className="flex flex-none items-center gap-3 pl-15 sm:w-32 sm:flex-col sm:items-end sm:gap-1.5 sm:pl-0">
                  <SkelLine className="h-5 w-14" />
                  <SkelLine className="h-2.5 w-10" />
                  <SkelBlock className="h-1.5 w-24 rounded-pill" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="hidden lg:grid lg:gap-4 lg:border-l lg:border-line lg:pl-10">
          <div className="grid gap-4 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-2">
              <SkelLine className="h-4 w-36" />
              <SkelLine className="h-3 w-16" />
            </div>

            <div className="grid gap-2">
              <SkelLine className="h-3.5 w-8" />
              <div className="flex flex-wrap gap-2">
                <SkelBlock className="h-9.5 w-18 rounded-pill" />
                <SkelBlock className="h-9.5 w-18 rounded-pill" />
              </div>
              <div className="flex flex-wrap gap-2">
                <SkelBlock className="h-9.5 w-20 rounded-pill" />
                <SkelBlock className="h-9.5 w-20 rounded-pill" />
              </div>
            </div>

            <div className="grid gap-1.5">
              <SkelLine className="h-3.5 w-12" />
              <div className="flex flex-wrap gap-2">
                <SkelBlock className="h-9.5 w-18 rounded-pill" />
                <SkelBlock className="h-9.5 w-18 rounded-pill" />
                <SkelBlock className="h-9.5 w-22 rounded-pill" />
              </div>
            </div>

            <div className="grid gap-1.5">
              <SkelLine className="h-3.5 w-12" />
              <SkelBlock className="h-field w-full rounded-sm" />
            </div>

            <div className="grid gap-1.5">
              <SkelLine className="h-3.5 w-16" />
              <SkelBlock className="min-h-textarea w-full rounded-sm" />
            </div>

            <SkelBlock className="h-26 w-full rounded-md" />
            <SkelBlock className="h-button w-full rounded-pill" />
          </div>
        </aside>
      </div>
    </FacultyPage>
  );
}
