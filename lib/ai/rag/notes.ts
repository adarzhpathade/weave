import "server-only";
import { createHash } from "node:crypto";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { noteChunks, noteIndex, notes } from "@/lib/db/schema";
import { isAiConfigured } from "../config";
import { chunkText } from "./chunk";
import { embedDocuments } from "./embed";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NOTES_PER_SYNC = 40;
const MIN_EMBEDDABLE_NOTE_CHARS = 20;

function computeNoteHash(title: string, contentMd: string): string {
  return createHash("sha256").update(title).update("\0").update(contentMd).digest("hex");
}

/**
 * Re-indexes stale notes for `ownerId` (newest first, up to 40 per call)
 * using a single batched embedding request. Very short notes (< 20 chars) are
 * recorded in `note_index` with no chunks.
 */
export async function syncNoteChunks(ownerId: string): Promise<void> {
  if (!isAiConfigured() || !UUID_PATTERN.test(ownerId)) {
    return;
  }

  const rows = await db
    .select({
      id: notes.id,
      title: notes.title,
      contentMd: notes.contentMd,
      existingHash: noteIndex.contentHash,
    })
    .from(notes)
    .leftJoin(noteIndex, eq(noteIndex.noteId, notes.id))
    .where(eq(notes.ownerId, ownerId))
    .orderBy(desc(notes.updatedAt), desc(notes.createdAt));

  const stale: { id: string; title: string; contentMd: string; hash: string }[] = [];

  for (const row of rows) {
    const hash = computeNoteHash(row.title, row.contentMd);
    if (row.existingHash !== hash) {
      stale.push({
        id: row.id,
        title: row.title,
        contentMd: row.contentMd,
        hash,
      });
      if (stale.length >= MAX_NOTES_PER_SYNC) {
        break;
      }
    }
  }

  if (stale.length === 0) {
    return;
  }

  const pendingChunks: { noteId: string; chunkIndex: number; title: string; content: string }[] = [];

  for (const note of stale) {
    if (note.contentMd.trim().length < MIN_EMBEDDABLE_NOTE_CHARS) {
      continue;
    }
    const pieces = chunkText(note.contentMd);
    for (let index = 0; index < pieces.length; index++) {
      pendingChunks.push({
        noteId: note.id,
        chunkIndex: index,
        title: note.title,
        content: pieces[index]!,
      });
    }
  }

  const embeddings =
    pendingChunks.length > 0
      ? await embedDocuments(
          pendingChunks.map((chunk) => ({
            title: chunk.title,
            content: chunk.content,
          })),
        )
      : [];

  const now = new Date();
  const staleNoteIds = stale.map((note) => note.id);
  const deleteQuery = db.delete(noteChunks).where(inArray(noteChunks.noteId, staleNoteIds));

  const upsertIndexQuery = db
    .insert(noteIndex)
    .values(
      stale.map((note) => ({
        noteId: note.id,
        ownerId,
        contentHash: note.hash,
        indexedAt: now,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: noteIndex.noteId,
      set: {
        ownerId,
        contentHash: sql`excluded.content_hash`,
        indexedAt: now,
        updatedAt: now,
      },
    });

  if (pendingChunks.length > 0) {
    const chunkRows = pendingChunks.map((chunk, index) => ({
      noteId: chunk.noteId,
      ownerId,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      embedding: embeddings[index]!,
      createdAt: now,
      updatedAt: now,
    }));

    await db.batch([deleteQuery, db.insert(noteChunks).values(chunkRows), upsertIndexQuery]);
    return;
  }

  await db.batch([deleteQuery, upsertIndexQuery]);
}
