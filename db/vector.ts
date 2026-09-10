import { cosineDistance, sql } from 'drizzle-orm';
import { db } from './index';
import { destinationGuides, type DestinationGuide } from './schema';

/**
 * Searches destination guides using pgvector cosine distance.
 * Implements: ORDER BY embedding <=> queryEmbedding LIMIT limit
 * 
 * @param queryEmbedding - 1536-dimensional vector embedding
 * @param limit - Maximum number of results to return (default: 5)
 * @param minSimilarity - Minimum similarity threshold between 0 and 1 (optional)
 */
export async function searchDestinationGuides(
  queryEmbedding: number[],
  limit: number = 5,
  minSimilarity?: number
) {
  const similarity = sql<number>`1 - (${cosineDistance(
    destinationGuides.embedding,
    queryEmbedding
  )})`;

  let query = db
    .select({
      id: destinationGuides.id,
      city: destinationGuides.city,
      country: destinationGuides.country,
      content: destinationGuides.content,
      similarity,
    })
    .from(destinationGuides)
    .orderBy(cosineDistance(destinationGuides.embedding, queryEmbedding))
    .limit(limit);

  const results = await query;

  if (minSimilarity !== undefined) {
    return results.filter((item) => item.similarity >= minSimilarity);
  }

  return results;
}
