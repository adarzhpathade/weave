import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/assignments`, matching PageHead, filter bar, grouped table and sidebar summary. */
export function AssignmentsListSkeleton() {
  const sideSkeleton = (
    <div className="grid gap-6">
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <div className="flex items-baseline gap-3">
            <SkelLine className="h-12 w-16" />
            <SkelLine className="h-4 w-24" />
          </div>
          <SkelLine className="h-3 w-36" />
        </div>

        <div className="grid gap-1.5">
          <SkelBlock className="h-2 w-full rounded-pill" />
          <SkelLine className="h-3 w-52 max-w-full" />
        </div>
      </div>

      <div className="grid gap-3 border-t border-line pt-6">
        <SkelLine className="h-4 w-20" />
        <div className="grid border-t border-line">
          {[0, 1, 2].map((item) => (
            <div key={item} className="grid gap-2 border-b border-line px-2 py-2.5">
              <SkelLine className="h-3.5 w-48 max-w-full" />
              <div className="flex items-center gap-2">
                <SkelBlock className="h-6.5 w-24 rounded-pill" />
                <SkelLine className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <FacultyPage busy label="Loading assignments" side={sideSkeleton} sideLabel="Assignments summary">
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
            <div className="flex items-center gap-2.5 px-3">
              <SkelLine className="h-4 w-20" />
              <SkelLine className="h-3 w-6" />
            </div>
            <div className="border-t border-line">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="grid min-h-15 grid-cols-1 items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2.5 lg:flex"
                >
                  <div className="min-w-0 lg:w-36 lg:flex-none 2xl:w-60">
                    <SkelBlock className="h-6.5 w-24 rounded-pill" />
                  </div>
                  <div className="grid min-w-0 gap-1.5 lg:flex-1">
                    <SkelLine className="h-4 w-56 max-w-full" />
                    <SkelLine className="h-3 w-36 max-w-full" />
                  </div>
                  <div className="grid min-w-0 gap-1.5 lg:w-40 lg:flex-none 2xl:w-44">
                    <SkelLine className="h-3.5 w-32 max-w-full" />
                    <SkelLine className="h-3 w-20" />
                  </div>
                  <div className="flex min-w-0 items-center gap-2.5 lg:w-40 lg:flex-none 2xl:w-48">
                    <SkelBlock className="h-2 w-36 flex-1 rounded-pill" />
                    <SkelLine className="h-3.5 w-12" />
                  </div>
                  <div className="flex justify-end lg:w-32 lg:flex-none">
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
