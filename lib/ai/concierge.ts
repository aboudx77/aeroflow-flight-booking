import { cosineDistance, sql, eq, inArray, and, lte, gte } from 'drizzle-orm';
import { db } from '@/db';
import { airports, destinationGuides, flights, seats } from '@/db/schema';
import { generateEmbedding } from './embeddings';
import { extractCriteriaFromPrompt } from './parser';
import type {
  ConciergeQueryRequest,
  ConciergeQueryResponse,
  MatchedDestination,
  RecommendedFlight,
  SuggestedFilters,
} from './types';

/**
 * AI Concierge Query Engine for AeroFlow
 * 
 * Flow:
 * 1. Parse natural language prompt (intent, baggage requirements, budget, class).
 * 2. Generate 1536-dimensional semantic embedding for the query.
 * 3. Perform pgvector cosine similarity search on `destination_guides`.
 * 4. Query available flights and seats matching the top destinations and user constraints.
 * 5. Return recommended flights + suggested filter values for auto-filling frontend forms.
 */
export async function queryAiConcierge(
  request: ConciergeQueryRequest
): Promise<ConciergeQueryResponse> {
  const { prompt } = request;
  if (!prompt || prompt.trim() === '') {
    throw new Error('Prompt is required for AI Concierge.');
  }

  // 1. Extract semantic criteria from prompt
  const criteria = extractCriteriaFromPrompt(prompt);

  // Override with explicit user preferences if provided in request
  const maxBudget = request.maxBudget ?? criteria.maxBudget;
  const minBaggageKg = request.minBaggageKg ?? criteria.minBaggageKg;
  const preferredClass = request.preferredClass ?? criteria.preferredClass;

  // 2. Generate 1536-dimensional embedding
  const queryEmbedding = await generateEmbedding(criteria.semanticQuery);

  // 3. Perform pgvector cosine distance search on `destination_guides`
  // ORDER BY embedding <=> query_embedding LIMIT 5
  const distance = cosineDistance(destinationGuides.embedding, queryEmbedding);
  const similarityScore = sql<number>`round(cast(1 - (${distance}) as numeric), 4)`;

  const topDestinations = await db
    .select({
      id: destinationGuides.id,
      city: destinationGuides.city,
      country: destinationGuides.country,
      content: destinationGuides.content,
      similarityScore,
    })
    .from(destinationGuides)
    .orderBy(distance)
    .limit(request.limit ?? 5);

  const matchedDestinations: MatchedDestination[] = topDestinations.map((d) => ({
    id: d.id,
    city: d.city,
    country: d.country,
    content: d.content,
    similarityScore: Number(d.similarityScore) || 0,
  }));

  const matchedCityNames = matchedDestinations.map((d) => d.city);

  // 4. Query Flights & Seats for the matched cities
  let recommendedFlights: RecommendedFlight[] = [];
  let suggestedFilters: SuggestedFilters = {
    destinationCity: matchedCityNames[0] || 'Nice',
    cabinClass: preferredClass || 'ECONOMY',
    minBaggageKg: minBaggageKg || 20,
    maxBudget,
  };

  if (matchedCityNames.length > 0) {
    // Find destination airports matching the recommended cities
    const destinationAirports = await db
      .select()
      .from(airports)
      .where(inArray(airports.city, matchedCityNames));

    const destinationAirportIds = destinationAirports.map((a) => a.id);
    const airportMap = new Map(destinationAirports.map((a) => [a.id, a]));

    if (destinationAirportIds.length > 0) {
      // Build conditions for flight search
      const conditions = [inArray(flights.destinationId, destinationAirportIds)];

      if (maxBudget) {
        conditions.push(lte(flights.basePrice, maxBudget.toString()));
      }

      const matchingFlights = await db
        .select()
        .from(flights)
        .where(and(...conditions))
        .orderBy(flights.basePrice)
        .limit(10);

      // Fetch all airports (for origins)
      const allAirports = await db.select().from(airports);
      const allAirportMap = new Map(allAirports.map((a) => [a.id, a]));

      // For each flight, retrieve available seats matching baggage & class criteria
      for (const flight of matchingFlights) {
        const flightSeats = await db
          .select()
          .from(seats)
          .where(
            and(
              eq(seats.flightId, flight.id),
              eq(seats.status, 'AVAILABLE')
            )
          );

        if (flightSeats.length === 0) {
          continue; // No available seats
        }

        const originAirport = allAirportMap.get(flight.originId);
        const destAirport = allAirportMap.get(flight.destinationId);
        if (!destAirport || !originAirport) continue;

        // Calculate baggage details & available classes
        const classes = Array.from(new Set(flightSeats.map((s) => s.class)));
        const maxAllowance = Math.max(...flightSeats.map((s) => s.baggageAllowanceKg));
        const lowestExtraPrice = Math.min(
          ...flightSeats.map((s) => parseFloat(s.extraBaggagePricePerKg))
        );

        // Check if seats fulfill the baggage requirement
        const meetsBaggageReq = flightSeats.some(
          (s) => s.baggageAllowanceKg >= minBaggageKg
        );

        recommendedFlights.push({
          flightId: flight.id,
          flightNumber: flight.flightNumber,
          origin: {
            id: originAirport.id,
            code: originAirport.code,
            name: originAirport.name,
            city: originAirport.city,
            country: originAirport.country,
          },
          destination: {
            id: destAirport.id,
            code: destAirport.code,
            name: destAirport.name,
            city: destAirport.city,
            country: destAirport.country,
          },
          departureTime: flight.departureTime.toISOString(),
          arrivalTime: flight.arrivalTime.toISOString(),
          basePrice: flight.basePrice,
          matchedCity: destAirport.city,
          availableSeatsCount: flightSeats.length,
          baggageDetails: {
            includedAllowanceKg: maxAllowance,
            extraBaggagePricePerKg: lowestExtraPrice.toFixed(2),
            hasExtraAllowanceOption: meetsBaggageReq || maxAllowance >= 25,
          },
          availableClasses: classes,
          lowestPriceForClass: {
            economy: classes.includes('ECONOMY') ? flight.basePrice : undefined,
            business: classes.includes('BUSINESS')
              ? (parseFloat(flight.basePrice) * 1.8).toFixed(2)
              : undefined,
          },
        });
      }

      // Populate suggested filters for auto-filling frontend form
      if (recommendedFlights.length > 0) {
        const topFlight = recommendedFlights[0];
        suggestedFilters = {
          destinationCity: topFlight.destination.city,
          destinationAirportCode: topFlight.destination.code,
          cabinClass: preferredClass || (topFlight.availableClasses.includes('BUSINESS') && criteria.preferredClass === 'BUSINESS' ? 'BUSINESS' : 'ECONOMY'),
          minBaggageKg,
          maxBudget,
          targetDepartureDate: topFlight.departureTime.split('T')[0],
        };
      } else if (destinationAirports.length > 0) {
        suggestedFilters.destinationCity = destinationAirports[0].city;
        suggestedFilters.destinationAirportCode = destinationAirports[0].code;
      }
    }
  }

  // 5. Generate intelligent explanation
  const topCity = matchedDestinations[0]?.city || 'وجهتك المفضلة';
  const baggageNote = criteria.requiresExtraBaggage
    ? `مع مراعاة توفير وزن أمتعة مريح (${minBaggageKg} كغم) وخيارات للأوزان الإضافية`
    : '';
  const familyNote = criteria.isFamily ? 'تناسب العائلات والأطفال' : '';
  const beachNote = criteria.isBeach ? 'ذات طابع شاطئي واستجمام ساحلي' : '';

  const aiExplanation = `بناءً على طلبك، وجدنا أن ${topCity} هي الوجهة الأكثر تطابقاً، وتم ترشيح رحلات ${beachNote} ${familyNote} ${baggageNote}. تم تجهيز الفلاتر أدناه لتعبئة نموذج البحث فوراً بنقرة واحدة.`.replace(
    /\s+/g,
    ' '
  );

  return {
    prompt,
    aiExplanation,
    matchedDestinations,
    recommendedFlights,
    suggestedFilters,
  };
}
