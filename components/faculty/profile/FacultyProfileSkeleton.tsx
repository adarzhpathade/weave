import { cx } from "@/components/assignments/classes";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/profile`, matching the account hairline strip, classes grid, and sign out action. */
export function FacultyProfileSkeleton() {
  return (
    <FacultyPage busy label="Loading your profile">
      <div className="grid gap-3">
        <SkelLine className="h-3 w-28" />
        <SkelLine className="h-12 w-72 max-w-full" />
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 md:grid-cols-12 md:gap-x-0 md:gap-y-0">
        <div className="col-span-2 grid gap-2 md:col-span-6 md:pr-6">
          <SkelLine className="h-3 w-12" />
          <SkelLine className="h-4 w-52 max-w-full" />
        </div>
        <div className="grid gap-2 md:col-span-3 md:border-l md:border-line md:px-6">
          <SkelLine className="h-3 w-20" />
          <SkelLine className="h-4 w-12" />
        </div>
        <div className="grid gap-2 border-l border-line pl-6 md:col-span-3 md:px-6">
          <SkelLine className="h-3 w-14" />
          <SkelLine className="h-4 w-8" />
        </div>
      </div>

      <div className="grid gap-3">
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

      <div className="border-t border-line pt-6">
        <SkelBlock className="h-button w-full rounded-pill md:w-32" />
      </div>
    </FacultyPage>
  );
}
