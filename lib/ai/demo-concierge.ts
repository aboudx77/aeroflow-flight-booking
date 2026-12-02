import { extractCriteriaFromPrompt } from './parser';
import {
  DEMO_AIRPORTS,
  generateDemoSeatsForFlight,
  getDemoFlightCards,
} from '@/lib/demo-data';
import type {
  ConciergeQueryRequest,
  ConciergeQueryResponse,
  MatchedDestination,
  RecommendedFlight,
} from './types';

interface DemoDestinationGuide {
  id: string;
  city: string;
  country: string;
  code: string;
  content: string;
  keywords: string[];
}

const DEMO_DESTINATION_GUIDES: DemoDestinationGuide[] = [
  {
    id: 'guide-dubai',
    city: 'Dubai',
    country: 'United Arab Emirates',
    code: 'DXB',
    content:
      'Sun-drenched beaches along JBR and Dubai Marina, world-class family resorts, luxury shopping, and direct widebody connections.',
    keywords: ['dubai', 'dxb', 'uae', 'emirates', 'دبي', 'الامارات', 'beach', 'warm', 'sun', 'luxury', 'family', 'شاطئ', 'دافئ'],
  },
  {
    id: 'guide-istanbul',
    city: 'Istanbul',
    country: 'Turkey',
    code: 'IST',
    content:
      'Historic Bosphorus waterfront, vibrant bazaars, family-friendly coastal promenades, and short-haul direct flights with generous luggage.',
    keywords: ['istanbul', 'ist', 'turkey', 'bosphorus', 'اسطنبول', 'تركيا', 'culture', 'history', 'family', 'budget', 'cheap', 'ثقافة', 'عائل'],
  },
  {
    id: 'guide-nice',
    city: 'Nice',
    country: 'France',
    code: 'NCE',
    content:
      'French Riviera turquoise waters, sunny Mediterranean coastline, Promenade des Anglais, and relaxed coastal resorts ideal for families.',
    keywords: ['nice', 'nce', 'riviera', 'france', 'نيس', 'فرنسا', 'beach', 'coast', 'sea', 'warm', 'family', 'شاطئ', 'بحر', 'ساحل', 'دافئ'],
  },
  {
    id: 'guide-london',
    city: 'London',
    country: 'United Kingdom',
    code: 'LHR',
    content:
      'Direct Heathrow hub with Westminster landmarks, museums, royal parks, and Business Suite connections for executive travelers.',
    keywords: ['london', 'lhr', 'uk', 'britain', 'لندن', 'بريطانيا', 'business', 'culture', 'city', 'shopping', 'museum', 'رجال أعمال'],
  },
  {
    id: 'guide-newyork',
    city: 'New York',
    country: 'United States',
    code: 'JFK',
    content:
      'Transatlantic JFK gateway featuring Manhattan skyline, Broadway culture, Central Park, and long-haul Business and Economy cabins.',
    keywords: ['new york', 'newyork', 'jfk', 'usa', 'manhattan', 'نيويورك', 'امريكا', 'city', 'business', 'shopping', 'culture'],
  },
  {
    id: 'guide-paris',
    city: 'Paris',
    country: 'France',
    code: 'CDG',
    content:
      'Paris Charles de Gaulle direct routes offering iconic architecture, culinary boulevards, museums, and weekend European escapes.',
    keywords: ['paris', 'cdg', 'france', 'باريس', 'فرنسا', 'culture', 'art', 'city', 'shopping', 'museum'],
  },
  {
    id: 'guide-doha',
    city: 'Doha',
    country: 'Qatar',
    code: 'DOH',
    content:
      'Modern Arabian Gulf hub combining warm coastal corniche walks, Museum of Islamic Art, and seamless widebody comfort.',
    keywords: ['doha', 'doh', 'qatar', 'الدوحة', 'قطر', 'warm', 'luxury', 'business', 'sun', 'coast'],
  },
  {
    id: 'guide-tokyo',
    city: 'Tokyo',
    country: 'Japan',
    code: 'HND',
    content:
      'Tokyo Haneda flagship route connecting cutting-edge districts, serene gardens, culinary excellence, and generous long-haul baggage.',
    keywords: ['tokyo', 'hnd', 'japan', 'طوكيو', 'اليابان', 'culture', 'technology', 'city', 'food', 'adventure'],
  },
];

/**
 * Local intelligent matcher used when running in Demo Mode or when PostgreSQL/pgvector is unavailable.
 */
export function queryDemoAiConcierge(
  request: ConciergeQueryRequest
): ConciergeQueryResponse {
  const prompt = request.prompt.trim();
  const normalized = prompt.toLowerCase();
  const criteria = extractCriteriaFromPrompt(prompt);

  const maxBudget = request.maxBudget ?? criteria.maxBudget;
  const minBaggageKg = request.minBaggageKg ?? criteria.minBaggageKg;
  const preferredClass = request.preferredClass ?? criteria.preferredClass;
  const limit = request.limit ?? 5;

  // Score destinations based on direct city/code matches + semantic intent keywords
  const scoredDestinations = DEMO_DESTINATION_GUIDES.map((guide) => {
    let score = 0.35;

    if (normalized.includes(guide.city.toLowerCase())) score += 0.45;
    if (normalized.includes(guide.code.toLowerCase())) score += 0.45;
    if (normalized.includes(guide.country.toLowerCase())) score += 0.25;

    let keywordHits = 0;
    for (const kw of guide.keywords) {
      if (normalized.includes(kw)) {
        keywordHits++;
      }
    }
    score += Math.min(0.4, keywordHits * 0.12);

    if (criteria.isBeach && guide.keywords.some((k) => ['beach', 'coast', 'شاطئ'].includes(k))) {
      score += 0.15;
    }
    if (criteria.isFamily && guide.keywords.includes('family')) {
      score += 0.1;
    }
    if (preferredClass === 'BUSINESS' && guide.keywords.includes('business')) {
      score += 0.1;
    }

    return {
      guide,
      similarityScore: Number(Math.min(0.99, score).toFixed(4)),
    };
  }).sort((a, b) => b.similarityScore - a.similarityScore);

  const topDestinations = scoredDestinations.slice(0, limit);
  const matchedDestinations: MatchedDestination[] = topDestinations.map(
    ({ guide, similarityScore }) => ({
      id: guide.id,
      city: guide.city,
      country: guide.country,
      content: guide.content,
      similarityScore,
    })
  );

  // Match flights against top cities + budget + cabin + baggage constraints
  const allDemoFlights = getDemoFlightCards();
  const topCodes = new Set(topDestinations.map((d) => d.guide.code));

  const recommendedFlights: RecommendedFlight[] = allDemoFlights
    .filter((f) => {
      const price = parseFloat(f.basePrice);
      if (maxBudget && price > maxBudget) return false;
      if (preferredClass === 'BUSINESS' && f.businessAvailable <= 0) return false;
      if (preferredClass === 'ECONOMY' && f.economyAvailable <= 0) return false;
      return topCodes.has(f.destination.code) || topCodes.has(f.origin.code);
    })
    .sort((a, b) => {
      const aDestBoost = a.destination.code === topDestinations[0]?.guide.code ? -1000 : 0;
      const bDestBoost = b.destination.code === topDestinations[0]?.guide.code ? -1000 : 0;
      return aDestBoost + parseFloat(a.basePrice) - (bDestBoost + parseFloat(b.basePrice));
    })
    .slice(0, limit)
    .map((f) => {
      const seats = generateDemoSeatsForFlight(f.id);
      const maxAllowance = Math.max(...seats.map((s) => s.baggageAllowanceKg));
      const lowestExtra = Math.min(
        ...seats.map((s) => parseFloat(s.extraBaggagePricePerKg))
      );
      const availableClasses: ('ECONOMY' | 'BUSINESS')[] = [];
      if (f.economyAvailable > 0) availableClasses.push('ECONOMY');
      if (f.businessAvailable > 0) availableClasses.push('BUSINESS');

      return {
        flightId: f.id,
        flightNumber: f.flightNumber,
        origin: f.origin,
        destination: f.destination,
        departureTime: f.departureTime,
        arrivalTime: f.arrivalTime,
        basePrice: f.basePrice,
        matchedCity: f.destination.city,
        availableSeatsCount: f.availableSeats,
        baggageDetails: {
          includedAllowanceKg: maxAllowance,
          extraBaggagePricePerKg: lowestExtra.toFixed(2),
          hasExtraAllowanceOption: maxAllowance >= minBaggageKg || maxAllowance >= 25,
        },
        availableClasses,
        lowestPriceForClass: {
          economy: availableClasses.includes('ECONOMY') ? f.basePrice : undefined,
          business: availableClasses.includes('BUSINESS')
            ? (parseFloat(f.basePrice) * 1.8).toFixed(2)
            : undefined,
        },
      };
    });

  const primaryDestination = topDestinations[0]?.guide || {
    city: DEMO_AIRPORTS[0].city,
    code: DEMO_AIRPORTS[0].code,
  };
  const topRecommended = recommendedFlights[0];

  const aiExplanation = `Matched ${primaryDestination.city} (${primaryDestination.code}) based on your request${
    maxBudget ? ` within $${maxBudget}` : ''
  }${criteria.requiresExtraBaggage ? ` with up to 40kg baggage options` : ''}.`;

  return {
    prompt,
    aiExplanation,
    matchedDestinations,
    recommendedFlights,
    suggestedFilters: {
      destinationCity: topRecommended?.destination.city || primaryDestination.city,
      destinationAirportCode:
        topRecommended?.destination.code || primaryDestination.code,
      cabinClass: preferredClass || 'ECONOMY',
      minBaggageKg,
      maxBudget,
      targetDepartureDate: topRecommended?.departureTime.split('T')[0],
    },
  };
}
