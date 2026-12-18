"use client";

import type { CSSProperties, JSX, KeyboardEvent, MouseEvent, PointerEvent } from "react";
import type { GraphLayout, LaidNode } from "./layout";
import { cx } from "./utils";

export type Mode = "notes" | "syllabus";
export type Highlight = { nodes: Set<string>; edges: Set<string> } | null;

const RADIUS = { subject: 9, unit: 7, topic: 6 } as const;
const HIT_RADIUS = 16; // bigger invisible tap target around each dot
const DIAMOND = 12;
const LABEL_DX = 13;
const LABEL_DY = 4;
const KIND_NAME = { subject: "Subject", unit: "Unit", topic: "Topic", note: "Note" } as const;

/** Shared edges + nodes group used by both the phone SVG and the desktop pan/zoom canvas. */
export function GraphTree({
  layout,
  selected,
  highlight,
  whatsLeft,
  dimmedLeftKeys,
  onSelect,
  onHover,
  onHoverEnd,
}: {
  layout: GraphLayout;
  selected: string | null;
  highlight: Highlight;
  whatsLeft: boolean;
  dimmedLeftKeys: Set<string>;
  onSelect: (key: string | null) => void;
  onHover?: (key: string) => void;
  onHoverEnd?: (key: string) => void;
}): JSX.Element {
  return (
    <>
      {layout.edges.map((e) => {
        const edgeDim =
          highlight !== null
            ? !highlight.edges.has(e.key)
            : whatsLeft && (e.woven || (e.kind === "note" && (dimmedLeftKeys.has(e.a) || dimmedLeftKeys.has(e.b))));
        return (
          <path
            key={e.key}
            d={e.d}
            style={{ "--col": e.col } as CSSProperties}
            className={cx(
              "g-edge",
              e.kind === "note" && "g-edge-note",
              e.woven && "is-woven",
              edgeDim && "is-dim",
            )}
          />
        );
      })}
      {layout.nodes.map((n) => {
        const nodeDim =
          highlight !== null ? !highlight.nodes.has(n.key) : whatsLeft && dimmedLeftKeys.has(n.key);
        const nodeLeft = whatsLeft && n.kind === "topic" && !n.covered;
        return (
          <GraphNode
            key={n.key}
            node={n}
            selected={selected === n.key}
            dim={nodeDim}
            isLeft={nodeLeft}
            onSelect={onSelect}
            onHover={onHover}
            onHoverEnd={onHoverEnd}
          />
        );
      })}
    </>
  );
}

function GraphNode({
  node,
  selected,
  dim,
  isLeft,
  onSelect,
  onHover,
  onHoverEnd,
}: {
  node: LaidNode;
  selected: boolean;
  dim: boolean;
  isLeft: boolean;
  onSelect: (key: string | null) => void;
  onHover?: (key: string) => void;
  onHoverEnd?: (key: string) => void;
}) {
  function onClick(event: MouseEvent<SVGGElement>) {
    event.stopPropagation();
    onSelect(node.key);
  }
  function onKeyDown(event: KeyboardEvent<SVGGElement>) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onSelect(node.key);
  }
  function onPointerEnter(event: PointerEvent<SVGGElement>) {
    if (event.pointerType === "touch") return;
    onHover?.(node.key);
  }
  function onPointerLeave(event: PointerEvent<SVGGElement>) {
    if (event.pointerType === "touch") return;
    onHoverEnd?.(node.key);
  }
  const status = node.kind === "topic" ? (node.covered ? ", covered" : ", not covered yet") : "";

  return (
    <g
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`${KIND_NAME[node.kind]}: ${node.title}${status}`}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onFocus={() => onHover?.(node.key)}
      onBlur={() => onHoverEnd?.(node.key)}
      style={{ "--col": node.col, "--j": node.j } as CSSProperties}
      className={cx(
        "g-node",
        `g-${node.kind}`,
        node.covered && "is-covered",
        isLeft && "is-left",
        selected && "is-sel",
        dim && "is-dim",
      )}
    >
      {node.label !== node.title ? <title>{node.title}</title> : null}
      <circle className="g-hit" cx={node.x} cy={node.y} r={HIT_RADIUS} />
      {node.kind === "note" ? (
        <rect
          className="g-dot"
          x={node.x - DIAMOND / 2}
          y={node.y - DIAMOND / 2}
          width={DIAMOND}
          height={DIAMOND}
          rx={3}
          transform={`rotate(45 ${node.x} ${node.y})`}
        />
      ) : (
        <circle className="g-dot" cx={node.x} cy={node.y} r={RADIUS[node.kind]} />
      )}
      <text x={node.x + LABEL_DX} y={node.y + LABEL_DY}>
        {node.label}
      </text>
    </g>
  );
}

/** With notes / Syllabus pill toggle (kit .view-toggle). */
export function ModeToggle({
  mode,
  onChange,
  className,
}: {
  mode: Mode;
  onChange: (mode: Mode) => void;
  className?: string;
}): JSX.Element {
  const options: [Mode, string][] = [
    ["notes", "With notes"],
    ["syllabus", "Syllabus"],
  ];
  return (
    <div
      role="group"
      aria-label="Graph view"
      className={cx("inline-flex flex-none rounded-pill border border-line bg-surface p-0.75", className)}
    >
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
          className={cx(
            "h-7.5 rounded-pill px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast",
            mode === value ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Show what's left pill toggle. */
export function WhatsLeftToggle({
  pressed,
  onToggle,
  className,
}: {
  pressed: boolean;
  onToggle: () => void;
  className?: string;
}): JSX.Element {
  return (
    <div className={cx("inline-flex flex-none rounded-pill border border-line bg-surface p-0.75", className)}>
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onToggle}
        className={cx(
          "inline-flex h-7.5 items-center gap-1.5 rounded-pill px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast",
          pressed ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            "size-1.5 rounded-full transition-colors duration-fast",
            pressed ? "bg-lime" : "bg-muted",
          )}
        />
        Show what&apos;s left
      </button>
    </div>
  );
}

/** Shape + word legend so nothing relies on colour alone (kit .legend / .lg). */
export function Legend({ className }: { className?: string }): JSX.Element {
  return (
    <div className={cx("flex flex-wrap items-center gap-3.5 text-hint font-semibold text-muted", className)}>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="size-2.5 rounded-full stroke-field border-ink bg-lime" />
        Covered
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="size-2.5 rounded-full stroke-field border-muted" />
        Not yet
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="h-0.75 w-4.5 rounded-pill bg-lime" />
        Covered path
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="size-2.25 rotate-45 rounded-tick bg-accent" />
        Your note
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i aria-hidden="true" className="h-0 w-4.5 border-t-2 border-dashed border-accent" />
        Link
      </span>
    </div>
  );
}

export function AllCoveredNote({ subjectName }: { subjectName: string }): JSX.Element {
  return (
    <p role="status" className="text-fine font-semibold text-muted">
      {`Nothing left in ${subjectName} — every topic has a note.`}
    </p>
  );
}

export function EmptyUnits(): JSX.Element {
  return (
    <p className="text-section font-extrabold">
      No units yet. <span className="text-muted">The syllabus for this subject hasn&apos;t been added.</span>
    </p>
  );
}

export function EmptyNotes({ shortName }: { shortName: string }): JSX.Element {
  return (
    <p className="text-fine text-muted">
      {`No notes in ${shortName} yet. Tap a topic and write one to weave it in.`}
    </p>
  );
}
