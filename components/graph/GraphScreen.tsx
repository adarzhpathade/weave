"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
} from "react";
import { GraphCanvas } from "./GraphCanvas";
import { GraphHeader } from "./GraphHeader";
import { GraphPanel } from "./GraphPanel";
import {
  AllCoveredNote,
  EmptyNotes,
  EmptyUnits,
  GraphTree,
  Legend,
  ModeToggle,
  WhatsLeftToggle,
  type Highlight,
  type Mode,
} from "./GraphShared";
import { SubjectChips } from "./GraphSummary";
import { layoutGraph, nodeKey, type GraphLayout, type LaidEdge } from "./layout";
import { computeGraphProgress, type GraphProgress } from "./progress";
import type { GraphData } from "./types";
import { useCanvasView } from "./useCanvasView";
import { plural } from "./utils";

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
 * Tablet & Desktop (768px+): fixed viewport, slim header, Obsidian-style pan/zoom canvas,
 * and a collapsible right detail panel shown only when a node is selected.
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

  const canvasRef = useRef<HTMLDivElement>(null);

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

  const clearHovered = useCallback(() => {
    setHovered(null);
  }, []);

  const canvasView = useCanvasView({
    canvasRef,
    layout: wide,
    resetKey: `${data.subject.id}:${mode}`,
    onInteractionStart: clearHovered,
  });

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
    if (!canHover || canvasView.isPanning || canvasView.isZooming) return;
    setHovered(key);
  }

  function handleHoverEnd(key: string) {
    setHovered((current) => (current === key ? null : current));
  }

  function handlePanelSelect(key: string | null) {
    setSelected(key);
    if (!key) return;
    const node = wide.nodes.find((n) => n.key === key);
    if (node) {
      canvasView.centerOn(node.x, node.y);
    }
  }

  const hasUnits = data.units.length > 0;

  return (
    <>
      <main className="@container mx-auto flex w-full max-w-column flex-1 flex-col gap-4 px-4.5 pt-screen pb-graph md:h-dvh md:max-w-none md:gap-0 md:overflow-hidden md:p-0 md:pt-safe">
        {/* phone (< 768px) */}
        <div className="grid gap-4 md:hidden">
          <div className="flex items-center justify-between gap-2.5">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {`${data.subject.shortName} · Sem ${data.semester}`}
            </span>
          </div>
          <h1 className="font-display text-scr-title font-black tracking-display">Graph</h1>

          <SubjectChips data={data} />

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
              <svg
                viewBox={`0 0 ${phone.width} ${phone.height}`}
                width={phone.width}
                height={phone.height}
                role="group"
                aria-label={`${data.subject.name} graph. Use Tab to move between dots, Enter to select, Escape to clear.`}
                onClick={() => setSelected(null)}
                className="block overflow-visible"
              >
                <GraphTree
                  layout={phone}
                  selected={selected}
                  highlight={highlight}
                  whatsLeft={whatsLeft}
                  dimmedLeftKeys={dimmedLeftKeys}
                  onSelect={setSelected}
                />
              </svg>
            </div>
          ) : (
            <EmptyUnits />
          )}
          {hasUnits && withNotes && data.notes.length === 0 ? (
            <EmptyNotes shortName={data.subject.shortName} />
          ) : null}
        </div>

        {/* tablet (768px+) + desktop (1024px+) */}
        <GraphHeader
          data={data}
          progress={progress}
          mode={mode}
          whatsLeft={whatsLeft}
          onModeChange={changeMode}
          onToggleWhatsLeft={() => setWhatsLeft((v) => !v)}
        />

        <div className="relative hidden min-h-0 flex-1 overflow-hidden md:flex">
          <GraphCanvas
            canvasRef={canvasRef}
            canvasView={canvasView}
            data={data}
            progress={progress}
            layout={wide}
            withNotes={withNotes}
            whatsLeft={whatsLeft}
            selected={selected}
            highlight={highlight}
            dimmedLeftKeys={dimmedLeftKeys}
            hoveredNode={hoveredNode}
            onSelect={setSelected}
            onHover={handleHover}
            onHoverEnd={handleHoverEnd}
          />
          <GraphPanel
            data={data}
            progress={progress}
            selectedNode={selectedNode}
            onSelect={handlePanelSelect}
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
