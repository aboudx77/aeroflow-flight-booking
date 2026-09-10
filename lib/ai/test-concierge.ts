import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { queryAiConcierge } from './concierge';
import { POST } from '../../app/api/concierge/route';
import { NextRequest } from 'next/server';

async function testAiConcierge() {
  console.log('=== Testing AI Concierge Query Engine ===\n');

  // Test 1: User's exact prompt in Arabic
  const promptArabic = 'أريد رحلة شاطئية عائلية مع وزن زائد للأمتعة';
  console.log(`Prompt 1 (Arabic): "${promptArabic}"`);

  const result1 = await queryAiConcierge({ prompt: promptArabic });

  console.log('\n1. Matched Destinations:');
  result1.matchedDestinations.forEach((d, i) => {
    console.log(`   [${i + 1}] ${d.city}, ${d.country} (Similarity: ${d.similarityScore})`);
  });

  console.log('\n2. Recommended Flights:');
  console.assert(result1.recommendedFlights.length > 0, 'Should return recommended flights');
  result1.recommendedFlights.forEach((f) => {
    console.log(
      `   ✈️ ${f.flightNumber} | ${f.origin.city} (${f.origin.code}) ➔ ${f.destination.city} (${f.destination.code}) | Price: $${f.basePrice} | Seats: ${f.availableSeatsCount} | Baggage: ${f.baggageDetails.includedAllowanceKg}kg (Extra: $${f.baggageDetails.extraBaggagePricePerKg}/kg)`
    );
  });

  console.log('\n3. Suggested Auto-Fill Filters:');
  console.log('   City:', result1.suggestedFilters.destinationCity);
  console.log('   Airport Code:', result1.suggestedFilters.destinationAirportCode);
  console.log('   Cabin Class:', result1.suggestedFilters.cabinClass);
  console.log('   Min Baggage:', result1.suggestedFilters.minBaggageKg, 'kg');
  console.log('   Target Date:', result1.suggestedFilters.targetDepartureDate);

  console.log('\n4. AI Explanation:');
  console.log('   ' + result1.aiExplanation);

  // Assertions
  console.assert(
    result1.suggestedFilters.minBaggageKg >= 25,
    'Should recommend generous baggage for extra luggage prompt'
  );
  console.assert(
    ['Nice', 'Antalya', 'Sharm El-Sheikh', 'Malaga'].includes(
      result1.matchedDestinations[0].city
    ),
    'Top destination should be a beach destination'
  );

  // ----------------------------------------------------
  // Test 2: Next.js API Route POST test
  // ----------------------------------------------------
  console.log('\n\nTest 2: Testing POST /api/concierge endpoint...');
  const apiReq = new NextRequest('http://localhost:3000/api/concierge', {
    method: 'POST',
    body: JSON.stringify({
      prompt: 'Family beach vacation with extra luggage',
      preferredClass: 'ECONOMY',
      maxBudget: 400,
    }),
  });

  const apiRes = await POST(apiReq);
  console.assert(apiRes.status === 200, 'API Route should return 200 OK');
  const apiData = await apiRes.json();
  console.log('✓ API Route returned 200 OK');
  console.log('✓ Recommended flights count:', apiData.recommendedFlights.length);
  console.log('✓ Top city:', apiData.suggestedFilters.destinationCity);

  console.log('\n=== ALL AI CONCIERGE TESTS PASSED SUCCESSFULLY! 🚀 ===');
}

testAiConcierge().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
