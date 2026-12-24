import "server-only";
import { embed, embedMany, type EmbeddingModel } from "ai";
import {
  EMBEDDING_DIMENSIONS,
  EMBEDDING_PROVIDER_OPTIONS,
  getEmbeddingModel,
} from "../config";
import { AiUnavailableError, toAiError } from "../errors";

/**
 * Embeds document chunks using the configured Google embedding model and
 * verifies vector count and dimensionality.
 */
export async function embedDocuments(
  items: { title: string; content: string }[],
  model?: EmbeddingModel,
): Promise<number[][]> {
  if (items.length === 0) {
    return [];
  }

  const resolvedModel = model ?? getEmbeddingModel();
  const values = items.map((item) => `title: ${item.title} | text: ${item.content}`);

  try {
    const result = await embedMany({
      model: resolvedModel,
      values,
      dimensions: EMBEDDING_DIMENSIONS,
      providerOptions: EMBEDDING_PROVIDER_OPTIONS,
      maxRetries: 0,
    });

    if (result.embeddings.length !== items.length) {
      throw new AiUnavailableError("failed");
    }

    for (const vector of result.embeddings) {
      if (vector.length !== EMBEDDING_DIMENSIONS) {
        throw new AiUnavailableError("failed");
      }
    }

    return result.embeddings;
  } catch (error) {
    throw toAiError(error);
  }
}

/**
 * Embeds a student's question for retrieval and verifies vector dimensionality.
 */
export async function embedQuery(question: string, model?: EmbeddingModel): Promise<number[]> {
  const resolvedModel = model ?? getEmbeddingModel();
  const value = `task: question answering | query: ${question}`;

  try {
    const result = await embed({
      model: resolvedModel,
      value,
      dimensions: EMBEDDING_DIMENSIONS,
      providerOptions: EMBEDDING_PROVIDER_OPTIONS,
      maxRetries: 0,
    });

    if (result.embedding.length !== EMBEDDING_DIMENSIONS) {
      throw new AiUnavailableError("failed");
    }

    return result.embedding;
  } catch (error) {
    throw toAiError(error);
  }
}
