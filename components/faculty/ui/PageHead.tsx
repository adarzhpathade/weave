import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/assignments/classes";
import { step } from "@/components/faculty/format";
import { BackIcon } from "@/components/subjects/icons";

export type PageHeadBack = string | { href: string; label?: string };

export type PageHeadProps = {
  /** Monospace eyebrow shown above the title ("Teacher · CSIT", "Wed, 23 Dec · Sem 5"). */
  label: string;
  /** Primary ink part of the title. */
  title: string;
  /** Optional muted grey second part of the title (never italic, never coloured). */
  muted?: string;
  /** Optional round 40px back link shown beside the label row. */
  back?: PageHeadBack;
  /** Primary/secondary actions aligned to the right of the label row. */
  actions?: ReactNode;
  className?: string;
};

/**
 * Compact header shared by every faculty screen: optional round back button + mono label
 * with right-aligned actions, followed by a bold Urbanist display title.
 */
export function PageHead({ label, title, muted, back, actions, className }: PageHeadProps) {
  const backHref = typeof back === "string" ? back : back?.href;
  const backLabel = typeof back === "string" ? "Go back" : (back?.label ?? "Go back");

  return (
    <header style={step(0)} className={cx("stagger grid animate-fade-up gap-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {backHref ? (
            <Link
              href={backHref}
              aria-label={backLabel}
              className="grid size-11 flex-none place-items-center rounded-full border border-line bg-surface text-ink transition duration-fast ease-out hover:border-ink active:scale-90 lg:size-10"
            >
              <BackIcon className="size-5" />
            </Link>
          ) : null}
          <span className="truncate font-mono text-label tracking-label text-muted uppercase">{label}</span>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>

      <h1 className="font-display text-screen-title font-black tracking-display break-words text-ink">
        {title}
        {muted ? (
          <>
            {" "}
            <span className="text-muted">{muted}</span>
          </>
        ) : null}
      </h1>
    </header>
  );
}
