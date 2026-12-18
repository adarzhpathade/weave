import type { GraphNote, GraphTopic, GraphUnit } from "./types";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Notes linked to or from `noteId` (matches undirected note edges in layout.ts). */
export function connectedNoteIds(noteId: string, notes: readonly GraphNote[]): string[] {
  const current = notes.find((n) => n.id === noteId);
  if (!current) return [];
  const outgoing = new Set(current.noteIds);
  const connected: string[] = [];
  for (const other of notes) {
    if (other.id === noteId) continue;
    if (outgoing.has(other.id) || other.noteIds.includes(noteId)) {
      connected.push(other.id);
    }
  }
  return connected;
}

export function findTopicLocation(
  topicId: string,
  units: readonly GraphUnit[],
): { unit: GraphUnit; topic: GraphTopic } | null {
  for (const unit of units) {
    const topic = unit.topics.find((t) => t.id === topicId);
    if (topic) return { unit, topic };
  }
  return null;
}
