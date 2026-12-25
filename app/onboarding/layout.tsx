import type { ReactNode } from "react";

export const metadata = { title: "Set up your account" };

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen-safe flex-1 flex-col bg-app px-safe pt-safe pb-safe text-ink">
      {children}
    </div>
  );
}
