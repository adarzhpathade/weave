"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties, type JSX, type ReactNode } from "react";
import { InstallRow } from "@/components/pwa/InstallRow";
import { PushToggle } from "@/components/pwa/PushToggle";
import { CheckIcon } from "@/components/subjects/icons";
import { Button } from "@/components/ui/button";
import { ArrowIcon, SpinnerIcon } from "@/components/ui/icons";
import type { ElectiveGroup, OnboardingActions, OnboardingData } from "./types";

function stepStyle(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}

function buildInitialPicks(groups: readonly ElectiveGroup[]): Record<string, string> {
  const picks: Record<string, string> = {};
  for (const group of groups) {
    if (group.selectedSubjectId) {
      picks[group.electiveGroup] = group.selectedSubjectId;
    }
  }
  return picks;
}

export function OnboardingFlow({
  data,
  actions,
}: {
  data: OnboardingData;
  actions: OnboardingActions;
}): JSX.Element {
  const router = useRouter();
  const hasElectives = data.electiveGroups.length > 0;
  const totalSteps = hasElectives ? 3 : 2;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [picks, setPicks] = useState<Record<string, string>>(() =>
    buildInitialPicks(data.electiveGroups),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [signingOut, startSignOut] = useTransition();

  const displayStep = hasElectives ? step : step === 3 ? 2 : 1;

  function goBack() {
    if (saving) return;
    setError(null);
    if (step === 3) {
      setStep(hasElectives ? 2 : 1);
    } else if (step === 2) {
      setStep(1);
    }
  }

  function handleNextFromYou() {
    setError(null);
    setStep(hasElectives ? 2 : 3);
  }

  function handleNextFromElectives() {
    if (saving) return;
    const missing = data.electiveGroups.find((g) => !picks[g.electiveGroup]);
    if (missing) {
      setError("Choose an option for every elective before continuing.");
      return;
    }

    setError(null);
    const payload = data.electiveGroups.map((g) => ({
      electiveGroup: g.electiveGroup,
      subjectId: picks[g.electiveGroup]!,
    }));

    startSaving(async () => {
      try {
        const res = await actions.saveElectives({ picks: payload });
        if (!res.ok) {
          setError(res.error.message);
          return;
        }
        setStep(3);
      } catch {
        setError("Couldn't save your electives. Check your connection and try again.");
      }
    });
  }

  function handleFinish() {
    if (saving) return;
    setError(null);
    startSaving(async () => {
      try {
        const res = await actions.finishOnboarding();
        if (!res.ok) {
          setError(res.error.message);
          return;
        }
        router.replace("/home");
        router.refresh();
      } catch {
        setError("Couldn't finish setup. Check your connection and try again.");
      }
    });
  }

  return (
    <main className="mx-auto flex min-h-screen-safe w-full max-w-sheet flex-1 flex-col gap-6 px-4.5 pt-screen pb-8 md:justify-center md:py-12">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-wordmark font-black tracking-wordmark text-ink">weave.</span>
          <span className="font-mono text-label tracking-label text-muted uppercase">
            {`Step ${displayStep} of ${totalSteps}`}
          </span>
        </div>
        <button
          type="button"
          disabled={signingOut || saving}
          onClick={() => startSignOut(() => void actions.signOut())}
          className="inline-flex min-h-11 items-center rounded-pill border border-line px-3.5 text-hint font-bold text-muted transition-colors duration-fast hover:border-ink hover:text-ink disabled:opacity-50"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </header>

      {step === 1 ? (
        <section aria-labelledby="ob-step-1" className="grid gap-5">
          <div style={stepStyle(0)} className="stagger grid animate-fade-up gap-2">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              01 · You
            </span>
            <h1 id="ob-step-1" className="font-display text-scr-title font-black tracking-display">
              Check your <span className="text-muted">details.</span>
            </h1>
          </div>

          <dl style={stepStyle(1)} className="stagger grid animate-fade-up border-t border-line">
            <DetailRow label="Name">{data.student.fullName}</DetailRow>
            <DetailRow label="Enrollment no.">
              <span className="font-mono tabular-nums">{data.student.enrollmentNo}</span>
            </DetailRow>
            <DetailRow label="Class">{`${data.student.programCode} · ${data.student.divisionCode}`}</DetailRow>
            <DetailRow label="Semester">
              <span className="tabular-nums">{`Semester ${data.student.semester}`}</span>
            </DetailRow>
          </dl>

          <p style={stepStyle(2)} className="stagger animate-fade-up text-fine text-muted">
            Something wrong? Ask your department office.
          </p>

          <div style={stepStyle(3)} className="stagger animate-fade-up pt-1">
            <Button variant="ink" size="wide" onClick={handleNextFromYou}>
              Next <ArrowIcon className="size-4.5" />
            </Button>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section aria-labelledby="ob-step-2" className="grid gap-5">
          <div style={stepStyle(0)} className="stagger grid animate-fade-up gap-2">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              02 · Electives
            </span>
            <h1 id="ob-step-2" className="font-display text-scr-title font-black tracking-display">
              Pick your <span className="text-muted">electives.</span>
            </h1>
            <p className="text-small text-muted">
              Choose one subject for each group in your open semesters.
            </p>
          </div>

          <div className="grid gap-5">
            {data.electiveGroups.map((group, groupIndex) => {
              const selectedId = picks[group.electiveGroup] ?? null;
              const groupHeadingId = `elective-group-${group.electiveGroup}`;
              const kindText =
                group.kind === "dept_elective" ? "Dept. elective" : "Open elective";

              return (
                <div
                  key={group.electiveGroup}
                  style={stepStyle(Math.min(groupIndex + 1, 5))}
                  className="stagger grid animate-fade-up gap-2"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 id={groupHeadingId} className="text-row font-bold text-ink">
                      {`Sem ${group.semester} · ${kindText}`}
                    </h2>
                    <span className="font-mono text-label tracking-label text-muted uppercase">
                      {group.electiveGroup}
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-labelledby={groupHeadingId}
                    className="grid border-t border-line"
                  >
                    {group.options.map((option) => {
                      const checked = selectedId === option.subjectId;
                      return (
                        <button
                          key={option.subjectId}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          disabled={saving}
                          onClick={() => {
                            setError(null);
                            setPicks((prev) => ({
                              ...prev,
                              [group.electiveGroup]: option.subjectId,
                            }));
                          }}
                          className="flex min-h-12 w-full items-center gap-3 border-b border-line py-3 text-left transition-colors duration-fast hover:bg-surface/60 disabled:opacity-60"
                        >
                          <span
                            aria-hidden="true"
                            className={`grid size-5.5 flex-none place-items-center rounded-full stroke-field ${
                              checked
                                ? "border-lime bg-lime text-on-lime"
                                : "border-muted bg-transparent"
                            }`}
                          >
                            {checked ? <CheckIcon className="size-3.5" /> : null}
                          </span>
                          <span className="grid min-w-0 flex-1 gap-0.5">
                            <span className="text-small font-bold text-ink">{option.name}</span>
                            <span className="font-mono text-mono tracking-label text-muted uppercase">
                              {option.code}
                            </span>
                          </span>
                          {checked ? (
                            <span className="font-mono text-mono-2xs tracking-label text-muted uppercase">
                              Picked
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 text-fine font-semibold before:size-2 before:flex-none before:rounded-full before:bg-missing"
            >
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-2.5 pt-1">
            <Button variant="ghost" disabled={saving} onClick={goBack} className="flex-1">
              Back
            </Button>
            <Button
              variant="ink"
              disabled={saving}
              aria-busy={saving}
              onClick={handleNextFromElectives}
              className="flex-2"
            >
              {saving ? (
                <>
                  <SpinnerIcon className="size-4.5 animate-spin motion-reduce:hidden" /> Saving…
                </>
              ) : (
                <>
                  Next <ArrowIcon className="size-4.5" />
                </>
              )}
            </Button>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section aria-labelledby="ob-step-3" className="grid gap-5">
          <div style={stepStyle(0)} className="stagger grid animate-fade-up gap-2">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {`0${displayStep} · Reminders & app`}
            </span>
            <h1 id="ob-step-3" className="font-display text-scr-title font-black tracking-display">
              Stay in <span className="text-muted">the loop.</span>
            </h1>
            <p className="text-small text-muted">
              Optional. Turn on reminders for deadlines or install Weave for offline access.
            </p>
          </div>

          <div style={stepStyle(1)} className="stagger grid animate-fade-up border-t border-line">
            <PushToggle />
            <InstallRow />
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 text-fine font-semibold before:size-2 before:flex-none before:rounded-full before:bg-missing"
            >
              {error}
            </p>
          ) : null}

          <div style={stepStyle(2)} className="stagger flex animate-fade-up items-center gap-2.5 pt-1">
            <Button variant="ghost" disabled={saving} onClick={goBack} className="flex-1">
              Back
            </Button>
            <Button
              variant="lime"
              disabled={saving}
              aria-busy={saving}
              onClick={handleFinish}
              className="flex-2"
            >
              {saving ? (
                <>
                  <SpinnerIcon className="size-4.5 animate-spin motion-reduce:hidden" /> Opening…
                </>
              ) : (
                <>
                  Finish <ArrowIcon className="size-4.5" />
                </>
              )}
            </Button>
          </div>
        </section>
      ) : null}
    </main>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2.5 border-b border-line py-3 text-small">
      <dt className="flex-none text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-bold text-ink">{children}</dd>
    </div>
  );
}
