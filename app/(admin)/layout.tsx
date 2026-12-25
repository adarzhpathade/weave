import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell/AdminShell";
import { signOutAdmin } from "@/lib/actions/auth";
import { getSessionAdmin } from "@/lib/auth/admin";

async function AuthenticatedAdminShell({ children }: { children: ReactNode }) {
  const admin = await getSessionAdmin();
  if (!admin) {
    redirect("/login?expired=1");
  }

  return (
    <AdminShell
      admin={{
        name: admin.name,
        email: admin.email,
      }}
      signOutAction={signOutAdmin}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AuthenticatedAdminShell>{children}</AuthenticatedAdminShell>
    </Suspense>
  );
}
