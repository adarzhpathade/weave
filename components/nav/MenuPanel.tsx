"use client";

import Link from "next/link";
import { useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { useFormStatus } from "react-dom";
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
  onToggle: () => void;
  onNavigate: () => void;
  signOutAction: () => Promise<void>;
};

function MenuRow({ item, metaText, index, open, here, expanded, dimmed, onToggle, onNavigate, signOutAction }: MenuRowProps) {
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
  "group flex min-h-10 w-full items-center justify-between gap-2.5 border-b border-line pr-0.5 text-left text-lead font-bold text-ink last:border-b-0";

function SubArrow() {
  return (
    <ArrowIcon className="size-4 opacity-45 transition duration-fast ease-out group-hover:translate-x-1 group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:opacity-100" />
  );
}

type SubRowProps = {
  sub: MenuSub;
  n: number;
  animate: boolean;
  onNavigate: () => void;
  signOutAction: () => Promise<void>;
};

function SubRow({ sub, n, animate, onNavigate, signOutAction }: SubRowProps) {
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
    // A form action lets Next handle the server action's redirect after sign-out.
    return (
      <form action={signOutAction} className="contents">
        <SignOutButton label={sub.label} className={`${SUB_CLASS} ${motion}`} style={step(n)}>
          <SubArrow />
        </SignOutButton>
      </form>
    );
  }

  return (
    <Link href={sub.href} onClick={onNavigate} style={step(n)} className={`${SUB_CLASS} ${motion}`}>
      <span>{sub.label}</span>
      <SubArrow />
    </Link>
  );
}

function SignOutButton({
  label,
  className,
  style,
  children,
}: {
  label: string;
  className: string;
  style: CSSProperties;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} style={style} className={`${className} disabled:opacity-60`}>
      <span>{pending ? "Signing out…" : label}</span>
      {children}
    </button>
  );
}
