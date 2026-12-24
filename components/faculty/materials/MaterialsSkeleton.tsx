import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/materials`, mirroring PageHead, filter bar, and hairline rows. */
export function MaterialsSkeleton() {
  return (
    <FacultyPage busy label="Loading materials">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SkelLine className="h-3 w-52" />
          <SkelBlock className="h-button w-36 rounded-pill" />
        </div>
        <SkelLine className="h-12 w-60 max-w-full" />
      </div>

      <div className="flex flex-col gap-3 border-y border-line py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <SkelBlock className="h-8.5 w-16 rounded-pill" />
          <SkelBlock className="h-8.5 w-24 rounded-pill" />
          <SkelBlock className="h-8.5 w-20 rounded-pill" />
          <SkelBlock className="h-8.5 w-24 rounded-pill" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SkelBlock className="h-8.5 w-16 rounded-pill" />
          <SkelBlock className="h-8.5 w-16 rounded-pill" />
          <SkelBlock className="h-9 w-56 rounded-pill" />
        </div>
      </div>

      <div className="border-t border-line">
        {[0, 1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="grid min-h-15 grid-cols-1 items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2.5 lg:flex"
          >
            <div className="min-w-0 lg:w-40 lg:flex-none 2xl:w-56">
              <SkelBlock className="h-6.5 w-24 rounded-pill" />
            </div>
            <div className="grid min-w-0 gap-1.5 lg:flex-1">
              <SkelLine className="h-4 w-64 max-w-full" />
              <SkelLine className="h-3 w-40 max-w-full" />
            </div>
            <div className="min-w-0 lg:w-36 lg:flex-none">
              <SkelLine className="h-3.5 w-24" />
            </div>
            <div className="min-w-0 lg:w-20 lg:flex-none">
              <SkelLine className="h-3.5 w-14" />
            </div>
            <div className="min-w-0 lg:w-28 lg:flex-none">
              <SkelLine className="h-3.5 w-20" />
            </div>
          </div>
        ))}
      </div>
    </FacultyPage>
  );
}
