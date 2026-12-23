import Link from "next/link";
import { FacultyPage } from "@/components/faculty/ui/FacultyPage";
import { PageHead } from "@/components/faculty/ui/PageHead";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

export default function FacultyMissingPage() {
  return (
    <FacultyPage>
      <PageHead label="Not found" title="This page" muted="doesn't exist." />
      <div className="grid justify-items-start gap-2 border-t border-line py-8">
        <p className="max-w-lg text-small text-muted">The link may be old or mistyped.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Link href="/faculty" className={buttonVariants({ variant: "ink" })}>
            Go to Today
          </Link>
        </div>
      </div>
    </FacultyPage>
  );
}
