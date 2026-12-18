"use client";

import type { JSX, RefObject } from "react";
import { PlusIcon } from "@/components/ui/icons";
import { GraphHoverCard } from "./GraphHoverCard";
import {
  AllCoveredNote,
  EmptyNotes,
  EmptyUnits,
  GraphTree,
  Legend,
  type Highlight,
} from "./GraphShared";
import type { GraphLayout, LaidNode } from "./layout";
import type { GraphProgress } from "./progress";
import type { GraphData } from "./types";
import { MAX_SCALE, MIN_SCALE, type UseCanvasViewResult } from "./useCanvasView";
import { cx } from "./utils";

type GraphCanvasProps = {
  canvasRef: RefObject<HTMLDivElement | null>;
  canvasView: UseCanvasViewResult;
  data: GraphData;
  progress: GraphProgress;
  layout: GraphLayout;
  withNotes: boolean;
  whatsLeft: boolean;
  selected: string | null;
  highlight: Highlight;
  dimmedLeftKeys: Set<string>;
  hoveredNode: LaidNode | null;
  onSelect: (key: string | null) => void;
  onHover: (key: string) => void;
  onHoverEnd: (key: string) => void;
};

/** Full-bleed tablet/desktop pan & zoom graph canvas (Obsidian-style). */
export function GraphCanvas({
  canvasRef,
  canvasView,
  data,
  progress,
  layout,
  withNotes,
  whatsLeft,
  selected,
  highlight,
  dimmedLeftKeys,
  hoveredNode,
  onSelect,
  onHover,
  onHoverEnd,
}: GraphCanvasProps): JSX.Element {
  const hasUnits = data.units.length > 0;
  const { view, isPanning, isZooming, zoomIn, zoomOut, fit, canvasProps } = canvasView;

  if (!hasUnits) {
    return (
      <div className="grid min-w-0 flex-1 place-items-center bg-app p-6">
        <EmptyUnits />
      </div>
    );
  }

  const zoomPercent = Math.round(view.k * 100);
  const canZoomOut = view.k > MIN_SCALE + 0.001;
  const canZoomIn = view.k < MAX_SCALE - 0.001;

  return (
    <div
      ref={canvasRef}
      tabIndex={0}
      role="region"
      aria-label={`${data.subject.name} graph canvas. Drag to pan, scroll to zoom, arrow keys to pan, plus and minus to zoom, zero to fit.`}
      {...canvasProps}
      className={cx(
        "relative min-w-0 flex-1 overflow-hidden bg-app touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
        isPanning ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      <svg
        role="group"
        aria-label={`${data.subject.name} graph. Use Tab to move between dots, Enter to select, Escape to clear.`}
        onClick={() => onSelect(null)}
        className="block size-full"
      >
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
          <GraphTree
            layout={layout}
            selected={selected}
            highlight={highlight}
            whatsLeft={whatsLeft}
            dimmedLeftKeys={dimmedLeftKeys}
            onSelect={onSelect}
            onHover={onHover}
            onHoverEnd={onHoverEnd}
          />
        </g>
      </svg>

      <div className="pointer-events-none absolute top-3 left-5 z-10 grid gap-1.5 lg:left-6">
        <Legend />
        {whatsLeft && progress.allCovered ? <AllCoveredNote subjectName={data.subject.name} /> : null}
        {withNotes && data.notes.length === 0 ? <EmptyNotes shortName={data.subject.shortName} /> : null}
      </div>

      <GraphHoverCard
        node={isPanning || isZooming ? null : hoveredNode}
        data={data}
        progress={progress}
        view={view}
        wrapRef={canvasRef}
      />

      <div
        data-canvas-ui="true"
        role="group"
        aria-label="Zoom controls"
        className="absolute right-5 bottom-gsheet z-10 inline-flex items-center gap-0.5 rounded-pill border border-line bg-surface p-0.75 shadow-float lg:right-6"
      >
        <button
          type="button"
          onClick={zoomOut}
          disabled={!canZoomOut}
          aria-label="Zoom out"
          className="grid size-7.5 place-items-center rounded-pill text-ink transition-colors duration-fast hover:bg-app disabled:cursor-default disabled:opacity-40"
        >
          <MinusIcon className="size-3.5" />
        </button>
        <span
          aria-live="polite"
          className="min-w-gzoom px-1 text-center font-mono text-hint font-medium text-muted tabular-nums"
        >
          {`${zoomPercent}%`}
        </span>
        <button
          type="button"
          onClick={zoomIn}
          disabled={!canZoomIn}
          aria-label="Zoom in"
          className="grid size-7.5 place-items-center rounded-pill text-ink transition-colors duration-fast hover:bg-app disabled:cursor-default disabled:opacity-40"
        >
          <PlusIcon className="size-3.5" />
        </button>
        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-line" />
        <button
          type="button"
          onClick={fit}
          aria-label="Fit graph to view"
          className="h-7.5 rounded-pill px-2.5 text-hint font-bold text-muted transition-colors duration-fast hover:bg-app hover:text-ink"
        >
          Fit
        </button>
      </div>
    </div>
  );
}

function MinusIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" d="M5 12h14" />
    </svg>
  );
}
