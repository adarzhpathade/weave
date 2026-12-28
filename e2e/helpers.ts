const FORBIDDEN_HOST = "weave-sigma-sepia.vercel.app";

/**
 * Refuses to run E2E tests against production or any Vercel preview URL.
 */
export function assertSafeE2eTarget(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid E2E base URL: "${rawUrl}".`);
  }

  const host = parsed.hostname.toLowerCase();
  if (host === FORBIDDEN_HOST || host.endsWith(".vercel.app")) {
    throw new Error(
      `Refusing to run E2E tests against "${host}". Never run E2E tests against production or *.vercel.app.`,
    );
  }

  return parsed.toString();
}

export function getDemoStudentEmail(): string {
  return process.env.DEMO_STUDENT_EMAIL?.trim() || "aarav.sharma@college.ac.in";
}
