import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/assignments/new` and `/faculty/assignments/[assignmentId]/edit`. */
export function AssignmentFormSkeleton({ mode = "new" }: { mode?: "new" | "edit" }) {
  return (
    <FacultyPage
      busy
      label={mode === "new" ? "Loading new assignment form" : "Loading assignment editor"}
    >
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SkelBlock className="size-10 rounded-full" />
            <SkelLine className="h-3 w-24" />
          </div>
          <div className="flex items-center gap-2">
            <SkelBlock className="h-button w-24 rounded-pill" />
            <SkelBlock className="h-button w-40 rounded-pill" />
          </div>
        </div>
        <SkelLine className="h-12 w-72 max-w-full" />
      </div>

      <div className="grid gap-10 lg:grid-cols-faculty lg:items-start lg:gap-14">
        <div className="min-w-0">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8"
            >
              <div className="md:w-45 md:flex-none md:pt-1">
                <SkelLine className="h-4 w-24" />
              </div>
              <div className="grid min-w-0 flex-1 gap-3">
                {row === 0 ? (
                  <div className="flex flex-wrap gap-2">
                    <SkelBlock className="h-9.5 w-20 rounded-pill" />
                    <SkelBlock className="h-9.5 w-20 rounded-pill" />
                    <SkelBlock className="h-9.5 w-24 rounded-pill" />
                  </div>
                ) : row === 2 ? (
                  <SkelBlock className="min-h-textarea w-full rounded-sm" />
                ) : row === 3 ? (
                  <div className="grid gap-2">
                    <SkelLine className="h-9 w-full" />
                    <SkelLine className="h-9 w-full" />
                    <SkelLine className="h-9 w-full" />
                  </div>
                ) : (
                  <SkelBlock className="h-field w-full rounded-sm" />
                )}
              </div>
            </div>
          ))}
        </div>

        <aside className="grid gap-5 lg:border-l lg:border-line lg:pl-10">
          <div className="grid gap-3">
            <SkelLine className="h-3 w-28" />
            <div className="grid gap-3 rounded-md bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <SkelLine className="h-3 w-24" />
                <SkelBlock className="h-6.5 w-20 rounded-pill" />
              </div>
              <SkelLine className="h-5 w-48 max-w-full" />
              <SkelLine className="h-6 w-32" />
            </div>
          </div>

          <div className="grid border-t border-line">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between gap-3 border-b border-line py-2.5">
                <SkelLine className="h-3.5 w-20" />
                <SkelLine className="h-3.5 w-32" />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </FacultyPage>
  );
}
