import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

export function SyllabusSkeleton() {
  return (
    <FacultyPage busy label="Loading syllabus">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SkelLine className="h-3 w-40" />
          <div className="flex items-center gap-2">
            <SkelBlock className="h-button w-32 rounded-pill" />
            <SkelBlock className="h-button w-36 rounded-pill" />
          </div>
        </div>
        <SkelLine className="h-12 w-56 max-w-full" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-3">
        <div className="flex items-center gap-1.5">
          <SkelBlock className="h-8.5 w-18 rounded-pill" />
          <SkelBlock className="h-8.5 w-18 rounded-pill" />
        </div>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((s) => (
            <SkelBlock key={s} className="h-8.5 w-20 rounded-pill" />
          ))}
        </div>
      </div>

      <div className="border-t border-line">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 border-b border-line px-3 py-3.5">
            <div className="flex items-center gap-3">
              <SkelLine className="h-3.5 w-8" />
              <SkelBlock className="h-6.5 w-14 rounded-pill" />
              <SkelLine className="h-4 w-52 max-w-full" />
            </div>
            <SkelLine className="hidden h-3.5 w-28 sm:block" />
            <SkelLine className="h-3.5 w-24" />
          </div>
        ))}
      </div>
    </FacultyPage>
  );
}
