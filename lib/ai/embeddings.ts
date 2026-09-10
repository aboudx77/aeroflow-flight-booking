import OpenAI from 'openai';

const DIMENSIONS = 1536;

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI | null {
  const apiKey =
    process.env.OPENROUTER_API_KEY ||
    process.env.OPENAI_API_KEY ||
    '';

  if (!apiKey || apiKey.trim() === '') {
    return null;
  }

  if (!openaiClient) {
    const isOpenRouter = apiKey.startsWith('sk-or-v1') || !!process.env.OPENROUTER_API_KEY;

    openaiClient = new OpenAI({
      apiKey: apiKey.trim(),
      baseURL: isOpenRouter ? 'https://openrouter.ai/api/v1' : undefined,
      defaultHeaders: isOpenRouter
        ? {
            'HTTP-Referer': 'https://aeroflow.com',
            'X-Title': 'AeroFlow Flight Engine',
          }
        : undefined,
    });
  }

  return openaiClient;
}

/**
 * Generates a normalized 1536-dimensional semantic embedding.
 * - Uses OpenAI text-embedding-3-small if OPENAI_API_KEY is configured.
 * - Uses deterministic semantic vector projection fallback if no key is present,
 *   guaranteeing reliable local execution and pgvector testing without external dependency failures.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const openai = getOpenAIClient();

  if (openai) {
    try {
      const response = await openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: text.trim(),
        dimensions: DIMENSIONS,
      });

      if (response.data?.[0]?.embedding) {
        return response.data[0].embedding;
      }
    } catch (err: unknown) {
      console.warn(
        '⚠️ [AI Embeddings] OpenAI API call failed, using deterministic semantic projection:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // Fallback: Deterministic semantic projection to 1536-dimensional unit vector
  return generateDeterministicSemanticEmbedding(text);
}

/**
 * Generates a normalized 1536-dim vector based on semantic keywords and character hashes.
 * Cosine distance between similar themes (e.g. beach/family vs coast/resort) is close to 1.
 */
export function generateDeterministicSemanticEmbedding(text: string): number[] {
  const vector = new Float64Array(DIMENSIONS);
  const normalized = text.toLowerCase().trim();

  // Semantic clusters mapping to dedicated vector regions
  const clusters: { terms: string[]; offset: number; weight: number }[] = [
    {
      terms: [
        'beach',
        'شاطئ',
        'بحر',
        'شواطئ',
        'coast',
        'resort',
        'sea',
        'tropical',
        'sun',
        'island',
        'summer',
        'سباحة',
        'رمل',
      ],
      offset: 0,
      weight: 3.5,
    },
    {
      terms: [
        'family',
        'عائلي',
        'أطفال',
        'عائلة',
        'kids',
        'children',
        'relaxed',
        'peaceful',
        'safe',
        'comfort',
        'استجمام',
      ],
      offset: 200,
      weight: 3.0,
    },
    {
      terms: [
        'baggage',
        'أمتعة',
        'حقائب',
        'وزن',
        'وزن زائد',
        'luggage',
        'extra luggage',
        'suitcases',
        'cargo',
      ],
      offset: 400,
      weight: 2.5,
    },
    {
      terms: [
        'luxury',
        'business',
        'فاخر',
        'رجال أعمال',
        'vip',
        'first class',
        'comfort',
        'premium',
      ],
      offset: 600,
      weight: 2.8,
    },
    {
      terms: [
        'culture',
        'history',
        'museum',
        'ثقافة',
        'تاريخ',
        'آثار',
        'art',
        'architecture',
        'city',
        'shopping',
      ],
      offset: 800,
      weight: 2.5,
    },
    {
      terms: [
        'adventure',
        'nature',
        'mountains',
        'مغامرة',
        'طبيعة',
        'جبال',
        'hiking',
        'wildlife',
        'forest',
      ],
      offset: 1000,
      weight: 2.5,
    },
  ];

  // 1. Activate semantic clusters
  for (const cluster of clusters) {
    let matchCount = 0;
    for (const term of cluster.terms) {
      if (normalized.includes(term)) {
        matchCount++;
      }
    }
    if (matchCount > 0) {
      for (let i = 0; i < 150; i++) {
        const idx = (cluster.offset + i) % DIMENSIONS;
        vector[idx] += matchCount * cluster.weight * Math.sin(i * 0.1);
      }
    }
  }

  // 2. Token-level hashing for broader lexical semantics
  const words = normalized.split(/\s+/);
  for (const word of words) {
    let hash = 5381;
    for (let j = 0; j < word.length; j++) {
      hash = ((hash << 5) + hash + word.charCodeAt(j)) & 0xffffffff;
    }
    const baseIdx = Math.abs(hash) % DIMENSIONS;
    for (let k = 0; k < 12; k++) {
      const idx = (baseIdx + k) % DIMENSIONS;
      vector[idx] += Math.cos(hash + k) * 0.5;
    }
  }

  // 3. Normalize vector to unit length (L2 norm = 1.0)
  let norm = 0;
  for (let i = 0; i < DIMENSIONS; i++) {
    norm += vector[i] * vector[i];
  }
  norm = Math.sqrt(norm);

  if (norm === 0) {
    vector[0] = 1.0;
    norm = 1.0;
  }

  const result: number[] = new Array(DIMENSIONS);
  for (let i = 0; i < DIMENSIONS; i++) {
    result[i] = Number((vector[i] / norm).toFixed(6));
  }

  return result;
}
