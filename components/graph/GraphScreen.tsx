"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { GraphHoverCard } from "./GraphHoverCard";
import { GraphPanel } from "./GraphPanel";
import { GraphSummaryStrip, SubjectChips } from "./GraphSummary";
import { layoutGraph, nodeKey, type GraphLayout, type LaidEdge, type LaidNode } from "./layout";
import { computeGraphProgress, type GraphProgress } from "./progress";
import type { GraphData } from "./types";
import { cx, plural } from "./utils";

type Mode = "notes" | "syllabus";

const HOVER_MEDIA_QUERY = "(min-width: 1024px) and (pointer: fine)";

function subscribeHoverMedia(callback: () => void): () => void {
  const mq = window.matchMedia(HOVER_MEDIA_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getHoverMediaSnapshot(): boolean {
  return window.matchMedia(HOVER_MEDIA_QUERY).matches;
}

function getHoverMediaServerSnapshot(): boolean {
  return false;
}

/**
 * Graph screen: subject → units → topics + student notes as diamonds.
 * Phone (<768px): sideways-scrolling SVG with floating bottom info sheet.
 * Tablet (768px+): summary strip + full-width graph + detail panel below.
 * Desktop (1024px+): full-width summary strip + two-column graph and sticky panel + hover card.
 */
export function GraphScreen({ data }: { data: GraphData }): JSX.Element {
  const [mode, setMode] = useState<Mode>("notes");
  const [whatsLeft, setWhatsLeft] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const withNotes = mode === "notes";

  // Another subject (chip link) re-renders this screen with new data: start clean.
  const [subjectId, setSubjectId] = useState(data.subject.id);
  if (subjectId !== data.subject.id) {
    setSubjectId(data.subject.id);
    setSelected(null);
    setHovered(null);
  }

  const canHover = useSyncExternalStore(
    subscribeHoverMedia,
    getHoverMediaSnapshot,
    getHoverMediaServerSnapshot,
  );

  const wrapRef = useRef<HTMLDivElement>(null);
  const wideSvgRef = useRef<SVGSVGElement>(null);

  const progress = useMemo(() => computeGraphProgress(data), [data]);
  const phone = useMemo(() => layoutGraph(data, "phone", withNotes), [data, withNotes]);
  const wide = useMemo(() => layoutGraph(data, "wide", withNotes), [data, withNotes]);
  // Counts in the info sheet always include notes, even in Syllabus mode.
  const full = useMemo(() => (withNotes ? phone : layoutGraph(data, "phone", true)), [data, withNotes, phone]);

  const highlight = useMemo(() => neighbourhood(phone.edges, selected), [phone.edges, selected]);
  const dimmedLeftKeys = useMemo(() => computeWhatsLeftDimmedKeys(data), [data]);

  const selectedNode = useMemo(
    () => (selected ? full.nodes.find((n) => n.key === selected) ?? null : null),
    [full.nodes, selected],
  );
  const hoveredNode = useMemo(
    () => (canHover && hovered ? wide.nodes.find((n) => n.key === hovered) ?? null : null),
    [canHover, hovered, wide.nodes],
  );
  const info = selected ? describe(selected, data, full, progress) : null;

  useEffect(() => {
    if (selected === null && hovered === null) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setSelected(null);
        setHovered(null);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selected, hovered]);

  function changeMode(next: Mode) {
    setMode(next);
    setSelected(null);
    setHovered(null);
  }

  function handleHover(key: string) {
    if (!canHover) return;
    setHovered(key);
  }

  function handleHoverEnd(key: string) {
    setHovered((current) => (current === key ? null : current));
  }

  const hasUnits = data.units.length > 0;

  return (
    <>
      <main className="@container mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-graph md:max-w-none md:pb-screen lg:max-w-graph-wide lg:px-8">
        <div className="flex items-center justify-between gap-2.5">
          <span className="font-mono text-label tracking-label text-muted uppercase">
            {`${data.subject.shortName} · Sem ${data.semester}`}
          </span>
        </div>
        <h1 className="font-display text-scr-title font-black tracking-display">Graph</h1>

        <SubjectChips data={data} />

        <GraphSummaryStrip data={data} progress={progress} />

        {/* phone (< 768px) */}
        <div className="grid gap-4 md:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <ModeToggle mode={mode} onChange={changeMode} />
            <WhatsLeftToggle pressed={whatsLeft} onToggle={() => setWhatsLeft((v) => !v)} />
          </div>
          <Legend />
          {hasUnits && whatsLeft && progress.allCovered ? (
            <AllCoveredNote subjectName={data.subject.name} />
          ) : null}
          {hasUnits ? (
            <div className="-mx-4.5 no-scrollbar overflow-x-auto overscroll-x-contain px-4.5">
              <GraphSvg
                layout={phone}
                variant="phone"
                selected={selected}
                highlight={highlight}
                whatsLeft={whatsLeft}
                dimmedLeftKeys={dimmedLeftKeys}
                onSelect={setSelected}
                subjectName={data.subject.name}
              />
            </div>
          ) : (
            <EmptyUnits />
          )}
          {hasUnits && withNotes && data.notes.length === 0 ? (
            <EmptyNotes shortName={data.subject.shortName} />
          ) : null}
        </div>

        {/* tablet (768px) + desktop (1024px+) */}
        <div className="hidden gap-5 md:grid lg:grid-cols-graph lg:items-start">
          <section
            aria-label={`${data.subject.name} graph`}
            className="grid min-w-0 gap-4 rounded-lg border border-line bg-surface p-5"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="font-mono text-label tracking-label text-muted uppercase">
                  Graph · syllabus map
                </span>
                <h2 className="mt-1 text-h2 font-black tracking-headline">
                  {data.subject.name},{" "}
                  <span className="text-muted">
                    {withNotes ? "woven with your notes" : "the full syllabus"}
                  </span>
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ModeToggle mode={mode} onChange={changeMode} />
                <WhatsLeftToggle pressed={whatsLeft} onToggle={() => setWhatsLeft((v) => !v)} />
              </div>
            </div>

            {hasUnits && whatsLeft && progress.allCovered ? (
              <AllCoveredNote subjectName={data.subject.name} />
            ) : null}

            {hasUnits ? (
              <div ref={wrapRef} className="relative">
                <div className="no-scrollbar g-on-surface overflow-x-auto">
                  <GraphSvg
                    svgRef={wideSvgRef}
                    layout={wide}
                    variant="wide"
                    selected={selected}
                    highlight={highlight}
                    whatsLeft={whatsLeft}
                    dimmedLeftKeys={dimmedLeftKeys}
                    onSelect={setSelected}
                    onHover={handleHover}
                    onHoverEnd={handleHoverEnd}
                    subjectName={data.subject.name}
                  />
                </div>
                <GraphHoverCard
                  node={hoveredNode}
                  data={data}
                  progress={progress}
                  layout={wide}
                  wrapRef={wrapRef}
                  svgRef={wideSvgRef}
                />
              </div>
            ) : (
              <EmptyUnits />
            )}

            <Legend />
            {hasUnits && withNotes && data.notes.length === 0 ? (
              <EmptyNotes shortName={data.subject.shortName} />
            ) : null}
          </section>

          <GraphPanel
            data={data}
            progress={progress}
            selectedNode={selectedNode}
            onSelect={setSelected}
          />
        </div>
      </main>

      {info ? (
        <div className="fixed inset-x-3 bottom-gsheet z-30 mx-auto max-w-pill animate-fade-up md:hidden">
          <InfoRow info={info} />
        </div>
      ) : null}
    </>
  );
}

// ---------- selection + what's-left filtering ----------

type Highlight = { nodes: Set<string>; edges: Set<string> } | null;

function neighbourhood(edges: LaidEdge[], selected: string | null): Highlight {
  if (selected === null) return null;
  const nodes = new Set([selected]);
  const hl = new Set<string>();
  for (const e of edges) {
    if (e.a !== selected && e.b !== selected) continue;
    hl.add(e.key);
    nodes.add(e.a === selected ? e.b : e.a);
  }
  return { nodes, edges: hl };
}

function computeWhatsLeftDimmedKeys(data: GraphData): Set<string> {
  const dimmed = new Set<string>();
  const topicCovered = new Map<string, boolean>();
  for (const unit of data.units) {
    for (const topic of unit.topics) {
      topicCovered.set(topic.id, topic.covered);
      if (topic.covered) {
        dimmed.add(nodeKey.topic(topic.id));
      }
    }
  }
  for (const note of data.notes) {
    if (note.topicIds.length > 0 && note.topicIds.every((id) => topicCovered.get(id) === true)) {
      dimmed.add(nodeKey.note(note.id));
    }
  }
  return dimmed;
}

type Info = { kind: string; title: string; line: string; href: string; action: string };

function describe(key: string, data: GraphData, full: GraphLayout, progress: GraphProgress): Info | null {
  const node = full.nodes.find((n) => n.key === key);
  if (!node) return null;
  let topics = 0;
  let notes = 0;
  for (const e of full.edges) {
    if (e.a !== key && e.b !== key) continue;
    const other = e.a === key ? e.b : e.a;
    if (other.startsWith(nodeKey.note(""))) notes++;
    else if (other.startsWith(nodeKey.topic(""))) topics++;
  }
  const subjectHref = `/subjects/${encodeURIComponent(data.subject.id)}`;

  switch (node.kind) {
    case "note":
      return {
        kind: "Your note",
        title: node.title,
        line: `Linked to ${plural(topics, "topic")} · ${plural(notes, "note")}`,
        href: `/notes/${encodeURIComponent(node.id)}`,
        action: "Open note",
      };
    case "topic":
      return {
        kind: "Topic",
        title: node.title,
        line: `${node.covered ? "Covered" : "Not covered yet"} · ${notes === 0 ? "No notes yet" : plural(notes, "note")}`,
        href: `/notes/new?topic=${encodeURIComponent(node.id)}`,
        action: "Write a note",
      };
    case "unit": {
      const unitSummary = progress.unitById.get(node.id);
      const order = unitSummary?.unit.order ?? "";
      const title = unitSummary?.unit.title ?? node.title;
      const line = unitSummary
        ? `${unitSummary.percent}% · ${unitSummary.statusLabel} · ${unitSummary.coveredTopics} of ${unitSummary.totalTopics} covered`
        : "0% · Not started · 0 of 0 covered";
      return {
        kind: `Unit ${order}`.trim(),
        title,
        line,
        href: subjectHref,
        action: "Open subject",
      };
    }
    case "subject":
      return {
        kind: "Subject",
        title: data.subject.name,
        line: `${progress.subjectPercent}% · ${progress.subjectStatusLabel} · ${progress.coveredTopics} of ${progress.totalTopics} covered`,
        href: subjectHref,
        action: "Open subject",
      };
  }
}

// ---------- svg ----------

function GraphSvg({
  svgRef,
  layout,
  variant,
  selected,
  highlight,
  whatsLeft,
  dimmedLeftKeys,
  onSelect,
  onHover,
  onHoverEnd,
  subjectName,
}: {
  svgRef?: RefObject<SVGSVGElement | null>;
  layout: GraphLayout;
  variant: "phone" | "wide";
  selected: string | null;
  highlight: Highlight;
  whatsLeft: boolean;
  dimmedLeftKeys: Set<string>;
  onSelect: (key: string | null) => void;
  onHover?: (key: string) => void;
  onHoverEnd?: (key: string) => void;
  subjectName: string;
}) {
  const size =
    variant === "phone"
      ? { width: layout.width, height: layout.height, className: "block overflow-visible" }
      : { className: "mx-auto block h-auto w-full min-w-graph-min max-w-graph-svg-max overflow-visible" };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="group"
      aria-label={`${subjectName} graph. Use Tab to move between dots, Enter to select, Escape to clear.`}
      onClick={() => onSelect(null)}
      {...size}
    >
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
    </svg>
  );
}

const RADIUS = { subject: 9, unit: 7, topic: 6 } as const;
const HIT_RADIUS = 16; // bigger invisible tap target around each dot
const DIAMOND = 12;
const LABEL_DX = 13;
const LABEL_DY = 4;

const KIND_NAME = { subject: "Subject", unit: "Unit", topic: "Topic", note: "Note" } as const;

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

// ---------- chrome ----------

// Kit .view-toggle: With notes / Syllabus.
function ModeToggle({ mode, onChange, className }: { mode: Mode; onChange: (mode: Mode) => void; className?: string }) {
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
            "h-7.5 rounded-pill px-3 text-hint font-bold transition-colors duration-fast",
            mode === value ? "bg-ink text-app" : "bg-transparent text-muted hover:text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function WhatsLeftToggle({
  pressed,
  onToggle,
  className,
}: {
  pressed: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <div className={cx("inline-flex flex-none rounded-pill border border-line bg-surface p-0.75", className)}>
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onToggle}
        className={cx(
          "inline-flex h-7.5 items-center gap-1.5 rounded-pill px-3 text-hint font-bold transition-colors duration-fast",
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

// Kit .legend / .lg: shape + word for every mark, so nothing relies on colour alone.
function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-3.5 text-hint font-semibold text-muted">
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

function AllCoveredNote({ subjectName }: { subjectName: string }) {
  return (
    <p role="status" className="text-fine font-semibold text-muted">
      {`Nothing left in ${subjectName} — every topic has a note.`}
    </p>
  );
}

// Kit .gsheet (phone, floating above the pill).
function InfoRow({ info }: { info: Info }) {
  return (
    <div
      aria-live="polite"
      className="flex items-center gap-2.5 rounded-md bg-surface py-3 pr-3 pl-4 shadow-float"
    >
      <div className="grid min-w-0 flex-1 gap-px">
        <span className="font-mono text-label tracking-label text-muted uppercase">{info.kind}</span>
        <b className="truncate text-row">{info.title}</b>
        <span className="text-hint text-muted">{info.line}</span>
      </div>
      <Link
        href={info.href}
        className="inline-flex h-10 flex-none items-center rounded-pill bg-ink px-4 text-fine font-bold text-app transition-transform duration-fast ease-out active:scale-95"
      >
        {info.action}
      </Link>
    </div>
  );
}

function EmptyUnits() {
  return (
    <p className="text-section font-extrabold">
      No units yet. <span className="text-muted">The syllabus for this subject hasn&apos;t been added.</span>
    </p>
  );
}

function EmptyNotes({ shortName }: { shortName: string }) {
  return (
    <p className="text-fine text-muted">
      {`No notes in ${shortName} yet. Tap a topic and write one to weave it in.`}
    </p>
  );
}
