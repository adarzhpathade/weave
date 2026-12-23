import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/assignments`, matching PageHead, filter bar and grouped table. */
export function AssignmentsListSkeleton() {
  return (
    <FacultyPage busy label="Loading assignments">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <SkelLine className="h-3 w-24" />
          <SkelBlock className="h-button w-40 rounded-pill" />
        </div>
        <SkelLine className="h-12 w-64 max-w-full" />
      </div>

      <div className="flex flex-col gap-3 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <SkelBlock className="h-8.5 w-16 rounded-pill" />
          <SkelBlock className="h-8.5 w-24 rounded-pill" />
          <SkelBlock className="h-8.5 w-20 rounded-pill" />
          <SkelBlock className="h-8.5 w-20 rounded-pill" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SkelBlock className="h-8.5 w-16 rounded-pill" />
          <SkelBlock className="h-8.5 w-16 rounded-pill" />
          <SkelBlock className="h-9 w-56 rounded-pill" />
        </div>
      </div>

      <div className="grid gap-6">
        {[0, 1].map((group) => (
          <div key={group} className="grid gap-2">
            <div className="flex items-center gap-2.5">
              <SkelLine className="h-4 w-20" />
              <SkelLine className="h-3 w-6" />
            </div>
            <div className="border-t border-line">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="grid min-h-15 grid-cols-1 items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2.5 lg:grid-cols-12"
                >
                  <div className="lg:col-span-2">
                    <SkelBlock className="h-6.5 w-24 rounded-pill" />
                  </div>
                  <div className="grid gap-1.5 lg:col-span-4">
                    <SkelLine className="h-4 w-56 max-w-full" />
                    <SkelLine className="h-3 w-36 max-w-full" />
                  </div>
                  <div className="grid gap-1.5 lg:col-span-2">
                    <SkelLine className="h-3.5 w-32 max-w-full" />
                    <SkelLine className="h-3 w-20" />
                  </div>
                  <div className="flex items-center gap-3 lg:col-span-2">
                    <SkelBlock className="h-2 w-36 rounded-pill" />
                    <SkelLine className="h-3.5 w-12" />
                  </div>
                  <div className="flex justify-end lg:col-span-2">
                    <SkelBlock className="h-8 w-16 rounded-pill" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </FacultyPage>
  );
}
