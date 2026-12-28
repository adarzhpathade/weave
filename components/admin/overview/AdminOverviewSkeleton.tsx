import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

export function AdminOverviewSkeleton() {
  return (
    <FacultyPage busy label="Loading admin overview">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SkelLine className="h-3 w-40" />
          <div className="flex items-center gap-2">
            <SkelBlock className="h-11 w-36 rounded-pill" />
            <SkelBlock className="h-11 w-40 rounded-pill" />
          </div>
        </div>
        <SkelLine className="h-12 w-80 max-w-full" />
      </div>

      <div className="grid grid-cols-2 gap-4 border-y border-line py-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="grid gap-2">
            <SkelLine className="h-3 w-20" />
            <SkelLine className="h-9 w-16" />
          </div>
        ))}
      </div>

      <div className="grid gap-3">
        <SkelLine className="h-5 w-36" />
        <div className="border-t border-line">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 border-b border-line px-3 py-3.5">
              <SkelBlock className="h-6.5 w-28 flex-none rounded-pill" />
              <div className="grid flex-1 gap-1.5">
                <SkelLine className="h-4 w-56 max-w-full" />
                <SkelLine className="h-3 w-72 max-w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </FacultyPage>
  );
}
