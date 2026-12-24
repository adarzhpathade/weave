import "server-only";
import { and, asc, eq, exists, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  noteChunks,
  noteLinks,
  notes,
  resourceChunks,
  resourceDivisions,
  resources,
  topics,
  units,
} from "@/lib/db/schema";
import { EMBEDDING_DIMENSIONS } from "../config";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RetrievedChunk = {
  kind: "material" | "note";
  id: string;
  title: string;
  page: number | null;
  content: string;
  similarity: number;
};

/**
 * Searches ready faculty material chunks visible to `divisionId` and within
 * `subjectIds`. When `unitId` is provided, matches that unit or whole-subject
 * resources (`unit_id IS NULL`).
 */
export async function searchMaterial(input: {
  embedding: number[];
  divisionId: string;
  subjectIds: string[];
  unitId?: string;
  limit: number;
}): Promise<RetrievedChunk[]> {
  if (
    input.limit <= 0 ||
    input.embedding.length !== EMBEDDING_DIMENSIONS ||
    !UUID_PATTERN.test(input.divisionId)
  ) {
    return [];
  }

  const validSubjectIds = input.subjectIds.filter((id) => UUID_PATTERN.test(id));
  if (validSubjectIds.length === 0) {
    return [];
  }

  if (input.unitId !== undefined && !UUID_PATTERN.test(input.unitId)) {
    return [];
  }

  const vectorLiteral = JSON.stringify(input.embedding);
  const distanceSql = sql<number>`(${resourceChunks.embedding} <=> ${vectorLiteral}::vector)`;
  const similaritySql = sql<number>`1 - (${resourceChunks.embedding} <=> ${vectorLiteral}::vector)`;

  const rows = await db
    .select({
      id: resources.id,
      title: resources.title,
      page: resourceChunks.page,
      content: resourceChunks.content,
      similarity: similaritySql,
    })
    .from(resourceChunks)
    .innerJoin(resources, eq(resourceChunks.resourceId, resources.id))
    .innerJoin(resourceDivisions, eq(resourceDivisions.resourceId, resources.id))
    .where(
      and(
        eq(resources.status, "ready"),
        eq(resourceDivisions.divisionId, input.divisionId),
        inArray(resources.subjectId, validSubjectIds),
        input.unitId !== undefined
          ? or(eq(resources.unitId, input.unitId), isNull(resources.unitId))
          : undefined,
      ),
    )
    .orderBy(asc(distanceSql))
    .limit(input.limit);

  return rows.map((row) => ({
    kind: "material",
    id: row.id,
    title: row.title,
    page: row.page,
    content: row.content,
    similarity: Number(row.similarity),
  }));
}

/**
 * Searches the student's own note chunks, optionally restricted to notes linked
 * to at least one topic in `subjectId`.
 */
export async function searchNotes(input: {
  embedding: number[];
  ownerId: string;
  subjectId?: string;
  limit: number;
}): Promise<RetrievedChunk[]> {
  if (
    input.limit <= 0 ||
    input.embedding.length !== EMBEDDING_DIMENSIONS ||
    !UUID_PATTERN.test(input.ownerId)
  ) {
    return [];
  }

  if (input.subjectId !== undefined && !UUID_PATTERN.test(input.subjectId)) {
    return [];
  }

  const vectorLiteral = JSON.stringify(input.embedding);
  const distanceSql = sql<number>`(${noteChunks.embedding} <=> ${vectorLiteral}::vector)`;
  const similaritySql = sql<number>`1 - (${noteChunks.embedding} <=> ${vectorLiteral}::vector)`;

  const rows = await db
    .select({
      id: notes.id,
      title: notes.title,
      content: noteChunks.content,
      similarity: similaritySql,
    })
    .from(noteChunks)
    .innerJoin(notes, eq(noteChunks.noteId, notes.id))
    .where(
      and(
        eq(noteChunks.ownerId, input.ownerId),
        eq(notes.ownerId, input.ownerId),
        input.subjectId !== undefined
          ? exists(
              db
                .select({ one: sql`1` })
                .from(noteLinks)
                .innerJoin(topics, eq(noteLinks.topicId, topics.id))
                .innerJoin(units, eq(topics.unitId, units.id))
                .where(and(eq(noteLinks.noteId, notes.id), eq(units.subjectId, input.subjectId))),
            )
          : undefined,
      ),
    )
    .orderBy(asc(distanceSql))
    .limit(input.limit);

  return rows.map((row) => ({
    kind: "note",
    id: row.id,
    title: row.title,
    page: null,
    content: row.content,
    similarity: Number(row.similarity),
  }));
}
