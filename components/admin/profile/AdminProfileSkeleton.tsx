import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { SkelBlock, SkelLine } from "@/components/faculty/ui/Skeleton";

export function AdminProfileSkeleton() {
  return (
    <FacultyPage busy label="Loading admin profile">
      <div className="grid gap-3">
        <SkelLine className="h-3 w-32" />
        <SkelLine className="h-12 w-64 max-w-full" />
      </div>

      <div className="grid grid-cols-1 gap-4 border-y border-line py-4 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="grid gap-2">
            <SkelLine className="h-3 w-20" />
            <SkelLine className="h-5 w-44 max-w-full" />
          </div>
        ))}
      </div>

      <SkelBlock className="h-button w-32 rounded-pill" />
    </FacultyPage>
  );
}
