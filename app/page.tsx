import { Suspense } from "react";
import { redirect } from "next/navigation";
import { readFacultySession } from "@/lib/auth/faculty";
import { readSession } from "@/lib/auth/session";

async function RootRedirect(): Promise<null> {
  const facultySession = await readFacultySession();
  if (facultySession) {
    redirect("/faculty");
  }

  const studentSession = await readSession();
  if (studentSession) {
    redirect("/home");
  }

  redirect("/login");
}

export default function RootPage() {
  return (
    <Suspense fallback={null}>
      <RootRedirect />
    </Suspense>
  );
}
