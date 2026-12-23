"use client";

import { useLayoutEffect, useRef, type JSX, type RefObject } from "react";
import type { GraphLayout, LaidNode } from "./layout";
import type { GraphProgress } from "./progress";
import type { GraphData } from "./types";
import { connectedNoteIds, plural } from "./utils";

type HoverCardContent = {
  kind: string;
  title: string;
  primary: string;
  secondary: string | null;
};

type GraphHoverCardProps = {
  node: LaidNode | null;
  data: GraphData;
  progress: GraphProgress;
  layout: GraphLayout;
  wrapRef: RefObject<HTMLDivElement | null>;
  svgRef: RefObject<SVGSVGElement | null>;
};

const CARD_PAD = 8;
const CARD_GAP = 14;

function buildContent(node: LaidNode, data: GraphData, progress: GraphProgress): HoverCardContent | null {
  switch (node.kind) {
    case "subject":
      return {
        kind: "Subject",
        title: data.subject.name,
        primary: `${progress.subjectPercent}% · ${progress.subjectStatusLabel}`,
        secondary: `${progress.coveredTopics} of ${progress.totalTopics} topics covered`,
      };
    case "unit": {
      const unitSummary = progress.unitById.get(node.id);
      if (!unitSummary) return null;
      return {
        kind: "Unit",
        title: `Unit ${unitSummary.unit.order} · ${unitSummary.unit.title}`,
        primary: `${unitSummary.percent}% · ${unitSummary.statusLabel}`,
        secondary: `${unitSummary.coveredTopics} of ${unitSummary.totalTopics} topics covered · ${plural(unitSummary.noteCount, "note")}`,
      };
    }
    case "topic": {
      const count = progress.topicNoteCounts.get(node.id) ?? 0;
      return {
        kind: "Topic",
        title: node.title,
        primary: node.covered ? "Covered" : "Not covered yet",
        secondary: count === 0 ? "No notes yet" : plural(count, "note"),
      };
    }
    case "note": {
      const note = data.notes.find((n) => n.id === node.id);
      const topicCount = note?.topicIds.length ?? 0;
      const noteCount = note ? connectedNoteIds(note.id, data.notes).length : 0;
      return {
        kind: "Your note",
        title: node.title,
        primary: `Linked to ${plural(topicCount, "topic")} · ${plural(noteCount, "note")}`,
        secondary: null,
      };
    }
  }
}

/** Floating desktop-only progress card anchored next to the hovered/focused node. */
export function GraphHoverCard({
  node,
  data,
  progress,
  layout,
  wrapRef,
  svgRef,
}: GraphHoverCardProps): JSX.Element | null {
  const cardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const wrapEl = wrapRef.current;
    const svgEl = svgRef.current;
    const cardEl = cardRef.current;
    if (!node || !wrapEl || !svgEl || !cardEl) return;

    const activeNode = node;
    const card = cardEl;

    function updatePosition() {
      if (!wrapEl || !svgEl) return;
      const wrapRect = wrapEl.getBoundingClientRect();
      const svgRect = svgEl.getBoundingClientRect();
      if (svgRect.width <= 0 || svgRect.height <= 0 || wrapRect.width <= 0) return;

      const px = svgRect.left - wrapRect.left + (activeNode.x / layout.width) * svgRect.width;
      const py = svgRect.top - wrapRect.top + (activeNode.y / layout.height) * svgRect.height;

      const cardW = card.offsetWidth;
      const cardH = card.offsetHeight;

      // Prefer above the node; fall back to right (or left) when near the top edge.
      let left = px - cardW / 2;
      let top = py - cardH - CARD_GAP;

      if (top < CARD_PAD) {
        top = py - cardH / 2;
        left = px + CARD_GAP + 6;
        if (left + cardW > wrapRect.width - CARD_PAD) {
          left = px - cardW - CARD_GAP - 6;
        }
      }

      const maxLeft = Math.max(CARD_PAD, wrapRect.width - cardW - CARD_PAD);
      const maxTop = Math.max(CARD_PAD, wrapRect.height - cardH - CARD_PAD);
      card.style.left = `${Math.min(Math.max(CARD_PAD, left), maxLeft)}px`;
      card.style.top = `${Math.min(Math.max(CARD_PAD, top), maxTop)}px`;
      card.style.visibility = "visible";
    }

    updatePosition();
    const scroller = svgEl.parentElement;
    scroller?.addEventListener("scroll", updatePosition, { passive: true });
    window.addEventListener("resize", updatePosition, { passive: true });
    return () => {
      scroller?.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [node, layout.width, layout.height, wrapRef, svgRef]);

  if (!node) return null;
  const content = buildContent(node, data, progress);
  if (!content) return null;

  return (
    <div
      key={node.key}
      ref={cardRef}
      aria-hidden="true"
      style={{ left: 0, top: 0, visibility: "hidden" }}
      className="pointer-events-none absolute z-20 hidden w-max max-w-gcard animate-gcard rounded-sm border border-line bg-surface px-3.5 py-2.5 shadow-float lg:block"
    >
      <div className="grid gap-0.5">
        <span className="font-mono text-label tracking-label text-muted uppercase">{content.kind}</span>
        <b className="text-small leading-snug font-bold text-ink">{content.title}</b>
        <span className="text-hint font-semibold text-ink">{content.primary}</span>
        {content.secondary ? <span className="text-hint text-muted">{content.secondary}</span> : null}
      </div>
    </div>
  );
}
