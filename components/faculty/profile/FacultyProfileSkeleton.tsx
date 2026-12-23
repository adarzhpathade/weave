import { cx } from "@/components/assignments/classes";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/profile`, matching the full-width classes grid and account sidebar. */
export function FacultyProfileSkeleton() {
  const sideSkeleton = (
    <div className="grid min-w-0 gap-6">
      <div className="grid gap-3">
        <SkelLine className="h-4 w-20" />
        <div className="grid border-t border-line">
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <SkelLine className="h-3.5 w-20" />
              <SkelLine className="h-3.5 w-36" />
            </div>
          ))}
        </div>
      </div>
      <SkelBlock className="h-button w-full rounded-pill" />
    </div>
  );

  return (
    <FacultyPage busy label="Loading your profile" side={sideSkeleton} sideLabel="Account">
      <div className="grid gap-3">
        <SkelLine className="h-3 w-28" />
        <SkelLine className="h-12 w-72 max-w-full" />
      </div>

      <div className="grid gap-3 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <SkelLine className="h-4 w-24" />
          <SkelLine className="h-3.5 w-20" />
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 xl:gap-x-8">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className={cx(
                "flex min-h-15 items-center justify-between gap-4 border-b border-line px-3 py-2.5",
                row === 0 && "border-t border-line",
                row === 1 && "xl:border-t xl:border-line",
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <SkelBlock className="h-6.5 w-24 rounded-pill" />
                <SkelLine className="h-4 w-48 max-w-full" />
              </div>
              <SkelLine className="h-3 w-24" />
            </div>
          ))}
        </div>
      </div>
    </FacultyPage>
  );
}
