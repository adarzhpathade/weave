import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

function MarkingSideSkeleton() {
  return (
    <div className="hidden gap-6 lg:grid">
      <div className="hidden gap-4 xl:grid">
        <div className="flex items-baseline gap-3">
          <SkelLine className="h-14 w-20" />
          <SkelLine className="h-4 w-24" />
        </div>
        <div className="grid gap-2">
          <SkelBlock className="h-2 w-full rounded-pill" />
          <SkelLine className="h-3 w-52 max-w-full" />
        </div>
      </div>

      <div className="hidden gap-3 border-t border-line pt-4 lg:grid">
        <SkelLine className="h-4 w-16" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <SkelLine key={item} className="h-5 w-28" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Loading skeleton for `/faculty/assignments/[assignmentId]`, matching the marking layout. */
export function MarkingSkeleton() {
  return (
    <FacultyPage
      saveBar
      busy
      label="Loading assignment marking"
      sideLabel="Marking summary"
      sideBelow="stack"
      side={<MarkingSideSkeleton />}
      sideFooter={<SkelBlock className="hidden h-button w-full rounded-pill xl:block" />}
    >
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SkelBlock className="size-10 rounded-full" />
            <SkelLine className="h-3 w-56 max-w-full" />
          </div>
          <SkelBlock className="h-10 w-20 rounded-pill" />
        </div>
        <SkelLine className="h-8 w-96 max-w-full" />
      </div>

      <div className="grid min-w-0 gap-4">
        <div className="flex flex-col gap-2.5 border-y border-line py-2.5 md:flex-row md:items-center md:gap-5 xl:hidden">
          <div className="flex items-center justify-between gap-3 md:contents">
            <div className="flex flex-none items-baseline gap-2 md:order-1">
              <SkelLine className="h-8 w-10" />
              <SkelLine className="h-3.5 w-20" />
            </div>
            <SkelBlock className="h-10 w-44 rounded-pill md:order-3 md:w-56 md:flex-none" />
          </div>
          <div className="grid gap-1.5 md:order-2 md:min-w-0 md:flex-1">
            <SkelBlock className="h-2 w-full rounded-pill" />
            <SkelLine className="h-3 w-52 max-w-full" />
          </div>
        </div>

        <div className="@container grid min-w-0 gap-4">
          <div className="pt-1 pb-2">
            <SkelBlock className="h-14 w-full rounded-pill" />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[0, 1, 2, 3, 4].map((chip) => (
              <SkelBlock key={chip} className="h-8.5 w-24 rounded-pill" />
            ))}
          </div>

          <div className="border-t border-line">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
              <div
                key={row}
                className="flex min-h-15 flex-wrap items-center justify-between gap-4 border-b border-line px-3 py-2.5 @3xl:flex-nowrap @3xl:justify-start"
              >
                <div className="grid gap-1.5 @3xl:w-52 @3xl:flex-none @4xl:w-64 @6xl:w-72">
                  <SkelLine className="h-4 w-40" />
                  <SkelLine className="h-3 w-28" />
                </div>
                <div className="flex flex-none items-center gap-4 @3xl:contents">
                  <SkelBlock className="h-9 w-status-picker-compact rounded-pill sm:w-status-picker @3xl:flex-none" />
                  <div className="hidden w-28 flex-none sm:block">
                    <SkelBlock className="h-9 w-16 rounded-xs" />
                  </div>
                  <div className="hidden min-w-0 flex-1 lg:block">
                    <SkelLine className="h-4 w-48 max-w-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </FacultyPage>
  );
}
