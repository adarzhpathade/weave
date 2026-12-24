import type { TutorSource } from "@/components/tutor/types";
import { RETRIEVAL } from "@/lib/ai/config";
import type { TutorPromptSource } from "@/lib/ai/prompts/tutor";
import type { RetrievedChunk } from "@/lib/ai/rag/retrieve";

export const FOLLOW_UP_MAX_CHARS = 60;
const NEAR_DUPLICATE_JACCARD_THRESHOLD = 0.75;
const NEAR_DUPLICATE_CONTAINMENT_THRESHOLD = 0.85;

/**
 * Builds the query string passed to `embedQuery`. Short follow-ups (< 60 chars)
 * are combined with the previous student question in the conversation so
 * retrieval stays anchored to the active topic.
 */
export function buildEmbeddingQuery(
  question: string,
  previousUserQuestion: string | null,
): string {
  const trimmed = question.trim();
  if (
    trimmed.length < FOLLOW_UP_MAX_CHARS &&
    previousUserQuestion !== null &&
    previousUserQuestion.trim().length > 0
  ) {
    return `${previousUserQuestion.trim()}\n${trimmed}`;
  }
  return trimmed;
}

function normalizeForComparison(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function toWordBigrams(normalized: string): Set<string> {
  const words = normalized.match(/[a-z0-9]+/g) ?? [];
  const bigrams = new Set<string>();
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.add(`${words[i]} ${words[i + 1]}`);
  }
  return bigrams;
}

function isNearlyIdentical(aNormalized: string, bNormalized: string): boolean {
  if (aNormalized === bNormalized) {
    return true;
  }

  const bigramsA = toWordBigrams(aNormalized);
  const bigramsB = toWordBigrams(bNormalized);
  if (bigramsA.size === 0 || bigramsB.size === 0) {
    return false;
  }

  let intersection = 0;
  for (const gram of bigramsA) {
    if (bigramsB.has(gram)) {
      intersection++;
    }
  }

  const union = bigramsA.size + bigramsB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;
  const containment = intersection / Math.min(bigramsA.size, bigramsB.size);

  return (
    jaccard >= NEAR_DUPLICATE_JACCARD_THRESHOLD ||
    containment >= NEAR_DUPLICATE_CONTAINMENT_THRESHOLD
  );
}

/**
 * Merges material and note chunks by descending similarity, keeps only chunks
 * with `similarity >= RETRIEVAL.minSimilarity`, removes near-duplicate chunks,
 * and caps the result at `RETRIEVAL.maxSources`.
 */
export function rankAndFilterChunks(chunks: readonly RetrievedChunk[]): RetrievedChunk[] {
  const eligible = chunks
    .filter((chunk) => Number.isFinite(chunk.similarity) && chunk.similarity >= RETRIEVAL.minSimilarity)
    .sort((a, b) => {
      if (b.similarity !== a.similarity) {
        return b.similarity - a.similarity;
      }
      if (a.kind !== b.kind) {
        return a.kind === "material" ? -1 : 1;
      }
      if (a.id !== b.id) {
        return a.id.localeCompare(b.id);
      }
      return (a.page ?? 0) - (b.page ?? 0);
    });

  const selected: RetrievedChunk[] = [];
  const selectedNormalized: string[] = [];

  for (const chunk of eligible) {
    const normalized = normalizeForComparison(chunk.content);
    if (normalized.length === 0) {
      continue;
    }

    const duplicate = selectedNormalized.some((existing) =>
      isNearlyIdentical(existing, normalized),
    );
    if (duplicate) {
      continue;
    }

    selected.push(chunk);
    selectedNormalized.push(normalized);

    if (selected.length >= RETRIEVAL.maxSources) {
      break;
    }
  }

  return selected;
}

/**
 * Maps ranked chunks to client-facing `TutorSource` records.
 */
export function toTutorSources(chunks: readonly RetrievedChunk[]): TutorSource[] {
  return chunks.map((chunk, index) => ({
    n: index + 1,
    kind: chunk.kind,
    id: chunk.id,
    title: chunk.title,
    page: chunk.page,
    excerpt: chunk.content,
    href:
      chunk.kind === "material"
        ? chunk.page !== null
          ? `/api/files/materials/${chunk.id}#page=${chunk.page}`
          : `/api/files/materials/${chunk.id}`
        : `/notes/${chunk.id}`,
  }));
}

/**
 * Maps `TutorSource` records to prompt sources for `buildTutorPrompt`.
 */
export function toTutorPromptSources(sources: readonly TutorSource[]): TutorPromptSource[] {
  return sources.map((source) => ({
    n: source.n,
    kind: source.kind,
    title: source.title,
    page: source.page,
    content: source.excerpt,
  }));
}
