import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/assignments/new` and `/faculty/assignments/[assignmentId]/edit`. */
export function AssignmentFormSkeleton({ mode = "new" }: { mode?: "new" | "edit" }) {
  const sideSkeleton = (
    <div className="grid gap-6">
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

      <SkelLine className="h-3.5 w-52 max-w-full border-t border-line pt-3" />
    </div>
  );

  const sideFooterSkeleton = (
    <div className="hidden gap-2.5 xl:grid">
      <SkelBlock className="h-button w-full rounded-pill" />
      {mode === "edit" ? <SkelBlock className="h-10 w-full rounded-pill" /> : null}
    </div>
  );

  return (
    <FacultyPage
      busy
      label={mode === "new" ? "Loading new assignment form" : "Loading assignment editor"}
      side={sideSkeleton}
      sideLabel="Student preview"
      sideFooter={sideFooterSkeleton}
    >
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SkelBlock className="size-10 rounded-full" />
            <SkelLine className="h-3 w-24" />
          </div>
          <div className="flex items-center gap-2">
            <SkelBlock className="h-button w-24 rounded-pill" />
            <SkelBlock className="h-button w-40 rounded-pill xl:hidden" />
          </div>
        </div>
        <SkelLine className="h-12 w-72 max-w-full" />
      </div>

      <div className="min-w-0">
        {/* 1. Class */}
        <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8">
          <div className="md:w-45 md:flex-none md:pt-1">
            <SkelLine className="h-4 w-24" />
          </div>
          <div className="flex min-w-0 flex-1 flex-wrap gap-2">
            <SkelBlock className="h-9.5 w-20 rounded-pill" />
            <SkelBlock className="h-9.5 w-20 rounded-pill" />
            <SkelBlock className="h-9.5 w-24 rounded-pill" />
          </div>
        </div>

        {/* 2. Title */}
        <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8">
          <div className="md:w-45 md:flex-none md:pt-1">
            <SkelLine className="h-4 w-24" />
          </div>
          <div className="min-w-0 flex-1">
            <SkelBlock className="h-field w-full max-w-2xl rounded-sm" />
          </div>
        </div>

        {/* 3. Instructions & 4. Unit */}
        <div className="grid grid-cols-1 2xl:grid-cols-12 2xl:items-start 2xl:gap-x-10 2xl:border-t 2xl:border-line">
          <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 2xl:col-span-7 2xl:border-t-0">
            <div className="md:w-45 md:flex-none md:pt-1">
              <SkelLine className="h-4 w-24" />
            </div>
            <div className="min-w-0 flex-1">
              <SkelBlock className="min-h-textarea w-full max-w-2xl rounded-sm" />
            </div>
          </div>

          <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8 2xl:col-span-5 2xl:flex-col 2xl:gap-3 2xl:border-t-0">
            <div className="md:w-45 md:flex-none md:pt-1 2xl:w-auto 2xl:pt-0">
              <SkelLine className="h-4 w-16" />
            </div>
            <div className="grid min-w-0 flex-1 max-w-2xl gap-2">
              <SkelLine className="h-9 w-full" />
              <SkelLine className="h-9 w-full" />
              <SkelLine className="h-9 w-full" />
            </div>
          </div>
        </div>

        {/* 5. Due */}
        <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8">
          <div className="md:w-45 md:flex-none md:pt-1">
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
        <div className="grid gap-3 border-t border-line py-6 md:flex md:items-start md:gap-8">
          <div className="md:w-45 md:flex-none md:pt-1">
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
    </FacultyPage>
  );
}
