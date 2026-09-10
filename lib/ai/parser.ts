import type { ExtractedCriteria } from './types';

/**
 * Parses user natural language prompts (supporting Arabic and English)
 * to extract semantic search concepts, baggage criteria, budgets, and preferred cabin classes.
 */
export function extractCriteriaFromPrompt(prompt: string): ExtractedCriteria {
  const normalized = prompt.toLowerCase().trim();

  // 1. Beach & Coastal intent
  const isBeach =
    normalized.includes('شاطئ') ||
    normalized.includes('شواطئ') ||
    normalized.includes('بحر') ||
    normalized.includes('بحري') ||
    normalized.includes('ساحل') ||
    normalized.includes('beach') ||
    normalized.includes('coast') ||
    normalized.includes('resort') ||
    normalized.includes('sea') ||
    normalized.includes('tropical');

  // 2. Family intent
  const isFamily =
    normalized.includes('عائل') ||
    normalized.includes('عائلة') ||
    normalized.includes('أطفال') ||
    normalized.includes('اولاد') ||
    normalized.includes('family') ||
    normalized.includes('kids') ||
    normalized.includes('children');

  // 3. Extra baggage intent
  const requiresExtraBaggage =
    normalized.includes('وزن زائد') ||
    normalized.includes('أمتعة') ||
    normalized.includes('حقائب') ||
    normalized.includes('شنط') ||
    normalized.includes('وزن') ||
    normalized.includes('baggage') ||
    normalized.includes('luggage') ||
    normalized.includes('extra weight');

  // Extract explicit kg number if mentioned (e.g. "30 كغ" or "25kg")
  let minBaggageKg = requiresExtraBaggage ? 30 : 20;
  const kgMatch = normalized.match(/(\d{1,2})\s*(كغ|كيلو|kg|kilo)/i);
  if (kgMatch && kgMatch[1]) {
    minBaggageKg = parseInt(kgMatch[1], 10);
  }

  // 4. Cabin Class intent
  let preferredClass: 'ECONOMY' | 'BUSINESS' | undefined = undefined;
  if (
    normalized.includes('رجال أعمال') ||
    normalized.includes('فاخر') ||
    normalized.includes('درجة أولى') ||
    normalized.includes('business') ||
    normalized.includes('first class') ||
    normalized.includes('vip')
  ) {
    preferredClass = 'BUSINESS';
  } else if (
    normalized.includes('اقتصاد') ||
    normalized.includes('سياحية') ||
    normalized.includes('economy') ||
    normalized.includes('cheap') ||
    normalized.includes('budget')
  ) {
    preferredClass = 'ECONOMY';
  }

  // 5. Budget extraction (e.g. "أقل من 600" or "under $500" or "budget 400")
  let maxBudget: number | undefined = undefined;
  const budgetMatch =
    normalized.match(/(?:أقل من|تحت|ميزانية|budget|under|less than|\$)\s*(\d{2,5})/i) ||
    normalized.match(/(\d{2,5})\s*(?:دولار|dollar|\$)/i);
  if (budgetMatch && budgetMatch[1]) {
    maxBudget = parseInt(budgetMatch[1], 10);
  }

  // 6. Build optimized semantic query for pgvector cosine matching
  const semanticTokens: string[] = [prompt];
  if (isBeach) {
    semanticTokens.push('sunny warm beach coastal turquoise waters sandy resort seaside');
  }
  if (isFamily) {
    semanticTokens.push('family friendly safe welcoming hotels kids parks activities relaxation');
  }

  const semanticQuery = semanticTokens.join(' ');

  return {
    semanticQuery,
    isBeach,
    isFamily,
    requiresExtraBaggage,
    minBaggageKg,
    maxBudget,
    preferredClass,
  };
}
