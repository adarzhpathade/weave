"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties, type Ref } from "react";
import { useSignOutFlow } from "@/components/pwa/useSignOutFlow";
import { ArrowIcon } from "@/components/ui/icons";
import { MENU, type MenuPanelItem, type MenuSub } from "./sections";
import type { ShellStudent } from "./types";

type MenuPanelProps = {
  id: string;
  open: boolean;
  here: string | null;
  /** Student data used when `items` is omitted (defaults to the student menu). */
  student?: ShellStudent;
  /** Custom menu list; defaults to the student menu when omitted. */
  items?: readonly MenuPanelItem[];
  /** Optional map of item id → right-hand meta text (overrides `item.meta`). */
  meta?: Readonly<Record<string, string>>;
  panelRef: Ref<HTMLDivElement>;
  onNavigate: () => void;
  signOutAction: () => Promise<void>;
};

function step(n: number): CSSProperties {
  return { "--n": n } as CSSProperties;
}

function defaultItems(student?: ShellStudent): MenuPanelItem[] {
  return MENU.map((item) => ({
    id: item.id,
    word: item.word,
    meta: student ? item.meta(student) : "",
    href: item.href,
    subs: item.subs,
  }));
}

// Expanding rectangle docked above NavPill, preserving the original numbered rows + accordion sub-rows.
export function MenuPanel({
  id,
  open,
  here,
  student,
  items,
  meta,
  panelRef,
  onNavigate,
  signOutAction,
}: MenuPanelProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  // Each time the menu opens it starts collapsed (reset while still hidden).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setExpanded(null);
  }

  const resolvedItems = items ?? defaultItems(student);

  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      aria-hidden={!open}
      inert={!open}
      className={`rows-collapse ${open ? "rows-expand" : ""}`}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="max-h-menu-body overflow-y-auto overscroll-contain border-b border-line px-4.5 pt-4 pb-3 text-ink">
          <ul className="grid">
            {resolvedItems.map((item, index) => (
              <MenuRow
                key={item.id}
                item={item}
                metaText={meta?.[item.id] ?? item.meta ?? ""}
                index={index}
                open={open}
                here={here === item.id}
                expanded={expanded === item.id}
                dimmed={expanded !== null && expanded !== item.id}
                studentId={student?.studentId}
                onToggle={() => setExpanded((cur) => (cur === item.id ? null : item.id))}
                onNavigate={onNavigate}
                signOutAction={signOutAction}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

type MenuRowProps = {
  item: MenuPanelItem;
  metaText: string;
  index: number;
  open: boolean;
  here: boolean;
  expanded: boolean;
  dimmed: boolean;
  studentId?: string;
  onToggle: () => void;
  onNavigate: () => void;
  signOutAction: () => Promise<void>;
};

function MenuRow({
  item,
  metaText,
  index,
  open,
  here,
  expanded,
  dimmed,
  studentId,
  onToggle,
  onNavigate,
  signOutAction,
}: MenuRowProps) {
  const subId = `menu-sub-${item.id}`;
  const headClass = `grid w-full grid-cols-menu-head items-center gap-2 py-1.75 text-left transition-opacity duration-base ${
    dimmed ? "opacity-35" : ""
  }`;
  const headInner = (
    <>
      <span className="font-mono text-mono opacity-50">{`0${index + 1}`}</span>
      <span className={`font-display text-menu font-black tracking-display ${here ? "dot-after" : ""}`}>{item.word}</span>
      <span className="text-right font-mono text-mono opacity-60">{metaText}</span>
    </>
  );

  return (
    <li style={step(index)} className={`border-t border-line first:border-t-0 ${open ? "animate-lift delay-menu" : ""}`}>
      {item.href ? (
        <Link href={item.href} onClick={onNavigate} aria-current={here ? "page" : undefined} className={headClass}>
          {headInner}
        </Link>
      ) : (
        <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={subId} className={headClass}>
          {headInner}
        </button>
      )}

      {item.subs ? (
        <div id={subId} inert={!expanded} className={`rows-collapse ${expanded ? "rows-expand" : ""}`}>
          <div className={`grid min-h-0 overflow-hidden pl-menu-sub ${expanded ? "pb-3" : ""}`}>
            {item.subs.map((sub, i) => (
              <SubRow
                key={sub.label}
                sub={sub}
                n={i}
                animate={expanded}
                studentId={studentId}
                onNavigate={onNavigate}
                signOutAction={signOutAction}
              />
            ))}
          </div>
        </div>
      ) : null}
    </li>
  );
}

const SUB_CLASS =
  "group flex min-h-11 w-full items-center justify-between gap-2.5 border-b border-line pr-0.5 text-left text-lead font-bold text-ink last:border-b-0 lg:min-h-10";

function SubArrow() {
  return (
    <ArrowIcon className="size-4 opacity-45 transition duration-fast ease-out group-hover:translate-x-1 group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:opacity-100" />
  );
}

type SubRowProps = {
  sub: MenuSub;
  n: number;
  animate: boolean;
  studentId?: string;
  onNavigate: () => void;
  signOutAction: () => Promise<void>;
};

function SubRow({ sub, n, animate, studentId, onNavigate, signOutAction }: SubRowProps) {
  const motion = animate ? "animate-lift-quick delay-sub" : "";

  if (sub.kind === "later") {
    return (
      <div style={step(n)} className={`${SUB_CLASS} opacity-40 ${motion}`}>
        <span>{sub.label}</span>
        <em className="font-mono text-mono-2xs tracking-label not-italic uppercase">later</em>
      </div>
    );
  }

  if (sub.kind === "signout") {
    return (
      <SignOutRow
        label={sub.label}
        className={`${SUB_CLASS} ${motion}`}
        style={step(n)}
        studentId={studentId}
        signOutAction={signOutAction}
      />
    );
  }

  return (
    <Link href={sub.href} onClick={onNavigate} style={step(n)} className={`${SUB_CLASS} ${motion}`}>
      <span>{sub.label}</span>
      <SubArrow />
    </Link>
  );
}

function SignOutRow({
  label,
  className,
  style,
  studentId,
  signOutAction,
}: {
  label: string;
  className: string;
  style: CSSProperties;
  studentId?: string;
  signOutAction: () => Promise<void>;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { unsyncedCount, pending, requestSignOut, confirmSignOut, cancelSignOut } =
    useSignOutFlow(signOutAction, studentId);

  if (unsyncedCount !== null && unsyncedCount > 0) {
    return (
      <div role="alertdialog" aria-label="Unsaved notes" className="grid gap-2 border-b border-line py-2.5 last:border-b-0">
        <p className="text-small font-semibold text-ink">
          {`${unsyncedCount} ${unsyncedCount === 1 ? "note is" : "notes are"} not saved online yet. Sign out anyway?`}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              cancelSignOut();
              requestAnimationFrame(() => triggerRef.current?.focus());
            }}
            className="inline-flex min-h-11 items-center rounded-pill border border-line px-3.5 text-hint font-bold text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            aria-busy={pending}
            onClick={confirmSignOut}
            className="inline-flex min-h-11 items-center rounded-pill bg-missing px-3.5 text-hint font-bold text-on-status"
          >
            {pending ? "Signing out…" : "Sign out anyway"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      ref={triggerRef}
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => void requestSignOut()}
      style={style}
      className={`${className} disabled:opacity-60`}
    >
      <span>{pending ? "Signing out…" : label}</span>
      <SubArrow />
    </button>
  );
}
