import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

export function TeachersSkeleton() {
  return (
    <FacultyPage busy label="Loading teachers">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SkelLine className="h-3 w-36" />
          <div className="flex items-center gap-2">
            <SkelBlock className="h-button w-32 rounded-pill" />
            <SkelBlock className="h-button w-36 rounded-pill" />
          </div>
        </div>
        <SkelLine className="h-12 w-64 max-w-full" />
      </div>

      <div className="flex items-center justify-between border-y border-line py-3">
        <SkelLine className="h-3.5 w-20" />
        <SkelBlock className="h-9 w-64 rounded-pill" />
      </div>

      <div className="border-t border-line">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 border-b border-line px-3 py-3.5">
            <SkelLine className="h-4 w-40" />
            <SkelLine className="hidden h-3.5 w-48 sm:block" />
            <div className="flex items-center gap-1.5">
              <SkelBlock className="h-6.5 w-24 rounded-pill" />
              <SkelBlock className="h-6.5 w-24 rounded-pill" />
            </div>
          </div>
        ))}
      </div>
    </FacultyPage>
  );
}
