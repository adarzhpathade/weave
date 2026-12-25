import type { ElectiveGroup, ElectivePickInput } from "@/components/onboarding/types";

export function validateElectivePicksAgainstGroups(
  picks: readonly ElectivePickInput[],
  groups: readonly ElectiveGroup[],
): { ok: true } | { ok: false; message: string } {
  const seenGroups = new Set<string>();
  const groupMap = new Map<string, ElectiveGroup>();
  for (const group of groups) {
    groupMap.set(group.electiveGroup, group);
  }

  for (const pick of picks) {
    if (seenGroups.has(pick.electiveGroup)) {
      return {
        ok: false,
        message: `Duplicate choice for elective group ${pick.electiveGroup}.`,
      };
    }
    seenGroups.add(pick.electiveGroup);

    const group = groupMap.get(pick.electiveGroup);
    if (!group) {
      return {
        ok: false,
        message: `Elective group ${pick.electiveGroup} isn't available for your program and semester.`,
      };
    }

    const validOption = group.options.some((opt) => opt.subjectId === pick.subjectId);
    if (!validOption) {
      return {
        ok: false,
        message: `That subject isn't an option for ${pick.electiveGroup}.`,
      };
    }
  }

  return { ok: true };
}

export function findMissingElectiveGroups(groups: readonly ElectiveGroup[]): string[] {
  return groups
    .filter((group) => group.selectedSubjectId === null)
    .map((group) => group.electiveGroup);
}

/**
 * Pure redirect target resolver for the onboarding gate so `(app)` and
 * `/onboarding` share one rule and can never redirect in a loop.
 */
export function resolveOnboardingRedirect(
  route: "app" | "onboarding",
  student: { onboardedAt: Date | null } | null,
): string | null {
  if (!student) {
    return "/login?expired=1";
  }
  if (route === "app" && student.onboardedAt === null) {
    return "/onboarding";
  }
  if (route === "onboarding" && student.onboardedAt !== null) {
    return "/home";
  }
  return null;
}
