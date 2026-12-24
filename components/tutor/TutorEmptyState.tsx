import Link from "next/link";
import { ghostButtonSm } from "@/components/notes/styles";
import type { TutorPageData, TutorSubject } from "@/components/tutor/types";
import { ArrowIcon } from "@/components/ui/icons";
import { buildStarterQuestions, step } from "./format";

export type TutorEmptyStateProps = {
  activeSubject: TutorSubject | null;
  starterTopics: TutorPageData["starterTopics"];
  hasMaterial: boolean;
  onPickQuestion: (question: string) => void;
};

export function TutorEmptyState({
  activeSubject,
  starterTopics,
  hasMaterial,
  onPickQuestion,
}: TutorEmptyStateProps) {
  const starters = buildStarterQuestions(activeSubject?.id ?? null, starterTopics);

  return (
    <section
      style={step(2)}
      aria-label="Get started"
      className="stagger grid animate-fade-up gap-6 py-4 md:py-8"
    >
      <div className="grid gap-3">
        <h2 className="font-display text-greet font-extrabold tracking-display text-ink">
          <span className="text-muted">Ask about</span>
          <br />
          your syllabus.
        </h2>
        <p className="max-w-lg text-body text-muted">
          Answers come only from your teachers&apos; PDFs and your own notes.
        </p>
      </div>

      {!hasMaterial ? (
        <div className="grid justify-items-start gap-2.5 border-t border-line pt-5">
          <p className="text-small font-bold text-ink">No study material is indexed yet.</p>
          <p className="max-w-lg text-small text-muted">
            There are no ready teacher PDFs or notes for this semester yet. Check class materials or write a note first.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link href="/materials" className={ghostButtonSm}>
              Materials
            </Link>
            <Link href="/notes" className={ghostButtonSm}>
              Notes
            </Link>
          </div>
        </div>
      ) : null}

      {hasMaterial && starters.length === 0 && activeSubject ? (
        <p className="border-t border-line pt-4 text-small text-muted">
          {`No PDF for ${activeSubject.shortName} yet, so answers come from your own notes.`}
        </p>
      ) : null}

      {starters.length > 0 ? (
        <div className="grid gap-2 border-t border-line pt-4">
          <span className="font-mono text-mono-xs tracking-label text-muted uppercase">
            {activeSubject ? `Try asking about ${activeSubject.shortName}` : "Try asking"}
          </span>
          <ul className="grid divide-y divide-line border-b border-line">
            {starters.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  onClick={() => onPickQuestion(question)}
                  className="group flex w-full items-center justify-between gap-3 py-3 text-left text-row font-semibold text-ink transition-colors duration-fast hover:text-muted"
                >
                  <span className="min-w-0">{question}</span>
                  <ArrowIcon className="size-4 flex-none text-muted transition-transform duration-fast ease-out group-hover:translate-x-0.5 group-hover:text-ink" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
