import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { signOut } from "@/lib/actions/auth";
import { finishOnboarding, saveElectives } from "@/lib/actions/onboarding";
import { resolveOnboardingRedirect } from "@/lib/actions/onboardingValidation";
import { getSessionStudent } from "@/lib/auth/session";
import { getOnboardingData } from "@/lib/db/queries/electives";

async function OnboardingContent() {
  const student = await getSessionStudent();
  const target = resolveOnboardingRedirect("onboarding", student);
  if (target) {
    redirect(target);
  }
  if (!student) {
    redirect("/login?expired=1");
  }

  const data = await getOnboardingData(student.studentId);
  if (!data) {
    redirect("/login?expired=1");
  }

  return (
    <OnboardingFlow
      data={data}
      actions={{ saveElectives, finishOnboarding, signOut }}
    />
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingContent />
    </Suspense>
  );
}
