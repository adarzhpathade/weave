import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

export function ClassesSkeleton() {
  return (
    <FacultyPage busy label="Loading classes">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SkelLine className="h-3 w-36" />
          <SkelBlock className="h-button w-32 rounded-pill" />
        </div>
        <SkelLine className="h-12 w-52 max-w-full" />
      </div>

      <div className="border-t border-line">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 border-b border-line px-3 py-3.5">
            <div className="flex items-center gap-4">
              <SkelLine className="h-3.5 w-14" />
              <SkelLine className="h-4 w-28" />
            </div>
            <SkelLine className="hidden h-3.5 w-20 sm:block" />
            <SkelLine className="h-3.5 w-24" />
          </div>
        ))}
      </div>
    </FacultyPage>
  );
}
