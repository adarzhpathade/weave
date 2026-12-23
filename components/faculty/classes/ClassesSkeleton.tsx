import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelLine } from "@/components/faculty/ui/Skeleton";

/** Loading skeleton for `/faculty/classes`, matching the 4-column folder grid. */
export function ClassesSkeleton() {
  return (
    <FacultyPage busy label="Loading your classes">
      <div className="grid gap-3">
        <SkelLine className="h-3 w-40" />
        <SkelLine className="h-12 w-64 max-w-full" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((card) => (
          <div
            key={card}
            className="flex min-h-96 flex-col justify-between gap-6 rounded-scard border border-line bg-surface p-6 md:min-h-110"
          >
            <div className="grid gap-2.5">
              <SkelLine className="h-3 w-28" />
              <SkelLine className="h-6 w-4/5" />
              <SkelLine className="h-6 w-3/5" />
            </div>

            <div className="grid gap-4">
              <SkelLine className="h-10 w-32" />
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
                {[0, 1, 2, 3].map((stat) => (
                  <div key={stat} className="grid gap-1.5">
                    <SkelLine className="h-2.5 w-14" />
                    <SkelLine className="h-6 w-16" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </FacultyPage>
  );
}
