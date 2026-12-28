import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { TutorSuggestion } from "@/components/tutor/types";
import { db } from "@/lib/db";
import { subjects, topics, units } from "@/lib/db/schema";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SEARCH_TERMS = 20;

/**
 * Extracts sanitized alphanumeric words (2+ chars) for Postgres `to_tsquery`.
 */
export function extractTopicSearchWords(question: string): string[] {
  const matches = question.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const unique = new Set<string>();
  for (const word of matches) {
    if (word.length >= 2) {
      unique.add(word);
      if (unique.size >= MAX_SEARCH_TERMS) {
        break;
      }
    }
  }
  return Array.from(unique);
}

/**
 * Finds the best-matching syllabus topic across `allowedSubjectIds` using
 * Postgres full-text search on topic titles, returning `null` when nothing
 * matches.
 */
export async function findTopicSuggestion(input: {
  question: string;
  allowedSubjectIds: readonly string[];
  preferredSubjectId?: string | null;
}): Promise<TutorSuggestion | null> {
  const validSubjectIds = input.allowedSubjectIds.filter((id) => UUID_PATTERN.test(id));
  if (validSubjectIds.length === 0) {
    return null;
  }

  const words = extractTopicSearchWords(input.question);
  if (words.length === 0) {
    return null;
  }

  const tsQueryText = words.join(" | ");
  const tsVectorSql = sql`to_tsvector('english', ${topics.title})`;
  const tsQuerySql = sql`to_tsquery('english', ${tsQueryText})`;
  const rankSql = sql<number>`ts_rank(${tsVectorSql}, ${tsQuerySql})`;

  const preferredId =
    input.preferredSubjectId && UUID_PATTERN.test(input.preferredSubjectId)
      ? input.preferredSubjectId
      : null;

  // The chosen subject counts double, but a clearly better match in another subject still wins.
  const scoreSql = preferredId
    ? sql<number>`${rankSql} * CASE WHEN ${subjects.id} = ${preferredId}::uuid THEN 2 ELSE 1 END`
    : rankSql;

  const [row] = await db
    .select({
      topicId: topics.id,
      topicTitle: topics.title,
      unitTitle: units.title,
      subjectShortName: subjects.shortName,
    })
    .from(topics)
    .innerJoin(units, eq(topics.unitId, units.id))
    .innerJoin(subjects, eq(units.subjectId, subjects.id))
    .where(and(inArray(subjects.id, validSubjectIds), sql`${tsVectorSql} @@ ${tsQuerySql}`))
    .orderBy(desc(scoreSql), asc(units.order), asc(topics.order))
    .limit(1);

  return row ?? null;
}
