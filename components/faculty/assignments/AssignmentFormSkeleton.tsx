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
            <SkelBlock className="h-10 w-28 rounded-pill" />
            <SkelBlock className="hidden h-button w-40 rounded-pill xl:block" />
          </div>
        </div>
        <SkelLine className="h-12 w-72 max-w-full" />
      </div>

      <div className="min-w-0">
        <div className="grid grid-cols-1 xl:grid-cols-2 xl:items-start xl:gap-x-12">
          <div className="min-w-0">
            {/* 1. Class */}
            <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6">
              <div className="md:w-45 md:flex-none md:pt-1 xl:w-36">
                <SkelLine className="h-4 w-24" />
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                <SkelBlock className="h-9.5 w-20 rounded-pill" />
                <SkelBlock className="h-9.5 w-20 rounded-pill" />
                <SkelBlock className="h-9.5 w-24 rounded-pill" />
              </div>
            </div>

            {/* 2. Title */}
            <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6">
              <div className="md:w-45 md:flex-none md:pt-1 xl:w-36">
                <SkelLine className="h-4 w-24" />
              </div>
              <div className="min-w-0 flex-1">
                <SkelBlock className="h-field w-full max-w-2xl rounded-sm" />
              </div>
            </div>

            {/* 3. Instructions */}
            <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6">
              <div className="md:w-45 md:flex-none md:pt-1 xl:w-36">
                <SkelLine className="h-4 w-24" />
              </div>
              <div className="min-w-0 flex-1">
                <SkelBlock className="min-h-textarea w-full max-w-2xl rounded-sm" />
              </div>
            </div>
          </div>

          <div className="min-w-0">
            {/* 4. Unit */}
            <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6">
              <div className="md:w-45 md:flex-none md:pt-1 xl:w-36">
                <SkelLine className="h-4 w-16" />
              </div>
              <div className="grid min-w-0 flex-1 max-w-2xl gap-2">
                <SkelLine className="h-9 w-full" />
                <SkelLine className="h-9 w-full" />
                <SkelLine className="h-9 w-full" />
              </div>
            </div>

            {/* 5. Due */}
            <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6">
              <div className="md:w-45 md:flex-none md:pt-1 xl:w-36">
                <SkelLine className="h-4 w-24" />
              </div>
              <div className="grid min-w-0 flex-1 gap-3">
                <div className="flex flex-wrap gap-2">
                  <SkelBlock className="h-9 w-24 rounded-pill" />
                  <SkelBlock className="h-9 w-24 rounded-pill" />
                  <SkelBlock className="h-9 w-24 rounded-pill" />
                </div>
                <div className="grid max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <SkelBlock className="h-field w-full rounded-sm" />
                  <SkelBlock className="h-field w-full rounded-sm" />
                </div>
              </div>
            </div>

            {/* 6. Marks */}
            <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 xl:gap-6">
              <div className="md:w-45 md:flex-none md:pt-1 xl:w-36">
                <SkelLine className="h-4 w-24" />
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                <SkelBlock className="h-9.5 w-24 rounded-pill" />
                <SkelBlock className="h-9.5 w-14 rounded-pill" />
                <SkelBlock className="h-9.5 w-14 rounded-pill" />
                <SkelBlock className="h-9.5 w-14 rounded-pill" />
                <SkelBlock className="h-9.5 w-20 rounded-pill" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-line pt-6 xl:hidden">
          <SkelBlock className="h-button w-full rounded-pill sm:w-44" />
        </div>

        {mode === "edit" ? (
          <div className="border-t border-line pt-6">
            <SkelBlock className="h-10 w-40 rounded-pill" />
          </div>
        ) : null}
      </div>
    </FacultyPage>
  );
}
