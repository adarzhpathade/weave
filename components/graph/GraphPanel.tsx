"use client";

import Link from "next/link";
import type { JSX } from "react";
import { ArrowIcon } from "@/components/ui/icons";
import { nodeKey, type LaidNode } from "./layout";
import type { GraphProgress, UnitProgressSummary } from "./progress";
import type { GraphData, GraphNote, GraphTopic } from "./types";
import { connectedNoteIds, findTopicLocation } from "./utils";

type GraphPanelProps = {
  data: GraphData;
  progress: GraphProgress;
  selectedNode: LaidNode | null;
  onSelect: (key: string | null) => void;
};

/** Tablet/desktop detail panel — shown only when a node is selected. */
export function GraphPanel({ data, progress, selectedNode, onSelect }: GraphPanelProps): JSX.Element | null {
  if (!selectedNode) return null;
  return (
    <aside
      aria-label="Graph details"
      className="no-scrollbar absolute inset-y-0 right-0 z-20 h-full w-graph-panel max-w-full overflow-y-auto border-l border-line bg-app px-5 pt-5 pb-screen lg:static lg:flex-none"
    >
      <div className="grid gap-5">{renderPanelBody({ data, progress, selectedNode, onSelect })}</div>
    </aside>
  );
}

function renderPanelBody({ data, progress, selectedNode, onSelect }: GraphPanelProps): JSX.Element {
  if (!selectedNode || selectedNode.kind === "subject") {
    return (
      <SubjectOverview
        subjectName={data.subject.name}
        progress={progress}
        isSubjectSelected={selectedNode?.kind === "subject"}
        onSelect={onSelect}
      />
    );
  }

  if (selectedNode.kind === "unit") {
    const unitSummary = progress.unitById.get(selectedNode.id);
    if (unitSummary) {
      return <UnitDetail data={data} unitSummary={unitSummary} onSelect={onSelect} />;
    }
  }

  if (selectedNode.kind === "topic") {
    const loc = findTopicLocation(selectedNode.id, data.units);
    if (loc) {
      return (
        <TopicDetail
          unitOrder={loc.unit.order}
          topic={loc.topic}
          notes={data.notes.filter((n) => n.topicIds.includes(loc.topic.id))}
          onSelect={onSelect}
        />
      );
    }
  }

  if (selectedNode.kind === "note") {
    const note = data.notes.find((n) => n.id === selectedNode.id);
    if (note) {
      return <NoteDetail data={data} note={note} onSelect={onSelect} />;
    }
  }

  return (
    <SubjectOverview
      subjectName={data.subject.name}
      progress={progress}
      isSubjectSelected={false}
      onSelect={onSelect}
    />
  );
}

function PanelHeader({
  kind,
  title,
  showClear,
  onClear,
}: {
  kind: string;
  title: string;
  showClear: boolean;
  onClear: () => void;
}) {
  return (
    <div className="grid gap-1" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-label tracking-label text-muted uppercase">{kind}</span>
        {showClear ? (
          <button
            type="button"
            onClick={onClear}
            className="rounded-pill border border-line px-2.5 py-1 text-hint font-bold text-muted transition-colors duration-fast hover:border-ink hover:text-ink"
          >
            Clear
          </button>
        ) : null}
      </div>
      <h2 className="text-title font-extrabold tracking-title text-ink">{title}</h2>
    </div>
  );
}

function SubjectOverview({
  subjectName,
  progress,
  isSubjectSelected,
  onSelect,
}: {
  subjectName: string;
  progress: GraphProgress;
  isSubjectSelected: boolean;
  onSelect: (key: string | null) => void;
}) {
  return (
    <>
      <PanelHeader
        kind={isSubjectSelected ? "Subject" : "Subject overview"}
        title={subjectName}
        showClear={isSubjectSelected}
        onClear={() => onSelect(null)}
      />

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="flex items-baseline gap-2">
          <b className="font-display text-stat font-extrabold tracking-title tabular-nums">
            {`${progress.subjectPercent}%`}
          </b>
          <span className="font-mono text-mono tracking-status text-muted uppercase">
            {progress.subjectStatusLabel}
          </span>
        </span>
        <span className="text-hint font-semibold text-muted tabular-nums">
          {`${progress.coveredTopics}/${progress.totalTopics} topics`}
        </span>
      </div>

      {progress.units.length > 0 ? (
        <ul className="grid border-t border-line">
          {progress.units.map((u) => (
            <li key={u.unit.id}>
              <button
                type="button"
                onClick={() => onSelect(nodeKey.unit(u.unit.id))}
                className="grid w-full gap-1.5 border-b border-line py-3 text-left transition-opacity duration-fast hover:opacity-70"
              >
                <span className="truncate text-small font-bold text-ink">
                  {`Unit ${u.unit.order} · ${u.unit.title}`}
                </span>
                <span className="h-1.5 w-full overflow-hidden rounded-pill bg-line" aria-hidden="true">
                  <span className="block h-full rounded-pill bg-lime" style={{ width: `${u.percent}%` }} />
                </span>
                <span className="flex items-center justify-between gap-2 text-hint font-semibold text-muted tabular-nums">
                  <span>{`${u.coveredTopics}/${u.totalTopics}`}</span>
                  <span>{`${u.percent}% · ${u.statusLabel}`}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">No units added yet.</p>
      )}
    </>
  );
}

function UnitDetail({
  data,
  unitSummary,
  onSelect,
}: {
  data: GraphData;
  unitSummary: UnitProgressSummary;
  onSelect: (key: string | null) => void;
}) {
  const { unit } = unitSummary;
  const unitTopicIds = new Set(unit.topics.map((t) => t.id));
  const unitNotes = data.notes.filter((note) => note.topicIds.some((id) => unitTopicIds.has(id)));

  return (
    <>
      <PanelHeader
        kind={`Unit ${unit.order}`}
        title={unit.title}
        showClear
        onClear={() => onSelect(null)}
      />

      <div className="grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="flex items-baseline gap-2">
            <b className="font-display text-stat font-extrabold tracking-title tabular-nums">
              {`${unitSummary.percent}%`}
            </b>
            <span className="font-mono text-mono tracking-status text-muted uppercase">
              {unitSummary.statusLabel}
            </span>
          </span>
          <span className="text-hint font-semibold text-muted tabular-nums">
            {`${unitSummary.coveredTopics} of ${unitSummary.totalTopics} covered`}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-pill bg-line" aria-hidden="true">
          <div className="h-full rounded-pill bg-lime" style={{ width: `${unitSummary.percent}%` }} />
        </div>
      </div>

      <div className="grid gap-2">
        <h3 className="font-mono text-label tracking-label text-muted uppercase">Topics</h3>
        {unit.topics.length > 0 ? (
          <ul className="grid border-t border-line">
            {unit.topics.map((topic) => (
              <li key={topic.id}>
                <button
                  type="button"
                  onClick={() => onSelect(nodeKey.topic(topic.id))}
                  className="flex w-full items-start gap-2.5 border-b border-line py-2.5 text-left transition-opacity duration-fast hover:opacity-70"
                >
                  <TopicMark covered={topic.covered} />
                  <span className="sr-only">{topic.covered ? "Covered" : "Not yet"}</span>
                  <span className="text-small font-semibold text-ink">{topic.title}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-small text-muted">No topics in this unit yet.</p>
        )}
      </div>

      <LinkedNotesList notes={unitNotes} emptyText="No notes linked to this unit yet." />

      {unitSummary.firstUncoveredTopic ? (
        <Link
          href={`/notes/new?topic=${encodeURIComponent(unitSummary.firstUncoveredTopic.id)}`}
          className="inline-flex h-10 items-center justify-center rounded-pill bg-ink px-4 text-fine font-bold text-app transition-transform duration-fast ease-out active:scale-95"
        >
          Write a note on the next topic
        </Link>
      ) : unitSummary.totalTopics > 0 ? (
        <p className="text-fine font-semibold text-muted">Every topic in this unit has a note.</p>
      ) : null}
    </>
  );
}

function TopicDetail({
  unitOrder,
  topic,
  notes,
  onSelect,
}: {
  unitOrder: number;
  topic: GraphTopic;
  notes: GraphNote[];
  onSelect: (key: string | null) => void;
}) {
  return (
    <>
      <PanelHeader
        kind={`Unit ${unitOrder} · Topic`}
        title={topic.title}
        showClear
        onClear={() => onSelect(null)}
      />

      <div className="flex items-center gap-2 text-small font-bold text-ink">
        <TopicMark covered={topic.covered} />
        <span>{topic.covered ? "Covered" : "Not covered yet"}</span>
      </div>

      <LinkedNotesList notes={notes} emptyText="No notes linked to this topic yet." />

      <Link
        href={`/notes/new?topic=${encodeURIComponent(topic.id)}`}
        className="inline-flex h-10 items-center justify-center rounded-pill bg-ink px-4 text-fine font-bold text-app transition-transform duration-fast ease-out active:scale-95"
      >
        Write a note on this
      </Link>
    </>
  );
}

function NoteDetail({
  data,
  note,
  onSelect,
}: {
  data: GraphData;
  note: GraphNote;
  onSelect: (key: string | null) => void;
}) {
  const linkedTopics = note.topicIds.flatMap((id) => {
    const loc = findTopicLocation(id, data.units);
    return loc ? [loc] : [];
  });
  const linkedNoteIdSet = new Set(connectedNoteIds(note.id, data.notes));
  const linkedNotes = data.notes.filter((n) => linkedNoteIdSet.has(n.id));

  return (
    <>
      <PanelHeader kind="Your note" title={note.title} showClear onClear={() => onSelect(null)} />

      <div className="grid gap-2">
        <h3 className="font-mono text-label tracking-label text-muted uppercase">Linked topics</h3>
        {linkedTopics.length > 0 ? (
          <ul className="grid border-t border-line">
            {linkedTopics.map(({ topic }) => (
              <li key={topic.id}>
                <button
                  type="button"
                  onClick={() => onSelect(nodeKey.topic(topic.id))}
                  className="flex w-full items-start gap-2.5 border-b border-line py-2.5 text-left transition-opacity duration-fast hover:opacity-70"
                >
                  <TopicMark covered={topic.covered} />
                  <span className="sr-only">{topic.covered ? "Covered" : "Not yet"}</span>
                  <span className="text-small font-semibold text-ink">{topic.title}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-small text-muted">No linked topics.</p>
        )}
      </div>

      <LinkedNotesList notes={linkedNotes} emptyText="No linked notes." />

      <Link
        href={`/notes/${encodeURIComponent(note.id)}`}
        className="inline-flex h-10 items-center justify-center rounded-pill bg-ink px-4 text-fine font-bold text-app transition-transform duration-fast ease-out active:scale-95"
      >
        Open note
      </Link>
    </>
  );
}

function LinkedNotesList({ notes, emptyText }: { notes: GraphNote[]; emptyText: string }) {
  return (
    <div className="grid gap-2">
      <h3 className="font-mono text-label tracking-label text-muted uppercase">Notes</h3>
      {notes.length > 0 ? (
        <ul className="grid border-t border-line">
          {notes.map((note) => (
            <li key={note.id}>
              <Link
                href={`/notes/${encodeURIComponent(note.id)}`}
                className="group flex items-center justify-between gap-2 border-b border-line py-2.5 text-small font-bold text-ink transition-opacity duration-fast hover:opacity-70"
              >
                <span className="truncate">{note.title}</span>
                <ArrowIcon className="size-3.5 flex-none text-muted transition-transform duration-fast ease-out group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">{emptyText}</p>
      )}
    </div>
  );
}

function TopicMark({ covered }: { covered: boolean }) {
  if (covered) {
    return (
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-4.5 flex-none place-items-center rounded-full border border-ink bg-lime text-on-lime"
      >
        <svg viewBox="0 0 16 16" fill="none" className="size-3">
          <path
            d="M3.5 8.5 6.5 11.5 12.5 5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }
  return <span aria-hidden="true" className="mt-0.5 size-4.5 flex-none rounded-full stroke-field border-muted" />;
}
