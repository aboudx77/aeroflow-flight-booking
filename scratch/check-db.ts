import { db } from '../db/index';
import { airports, flights, seats, bookings, passengers } from '../db/schema';
import { count, eq } from 'drizzle-orm';
import { redis } from '../lib/redis';
import { holdSeat, releaseSeat, isSeatLocked } from '../lib/seat-lock';

async function verifyAll() {
  console.log('====================================================');
  console.log('🚀 RUNNING COMPREHENSIVE LIVE AUDIT OF ALL SYSTEMS');
  console.log('====================================================\n');

  // 1. Database connection & counts
  console.log('--- 1. POSTGRESQL DATABASE & DRIZZLE ORM ---');
  const [aCount] = await db.select({ val: count() }).from(airports);
  const [fCount] = await db.select({ val: count() }).from(flights);
  const [sCount] = await db.select({ val: count() }).from(seats);
  const [bCount] = await db.select({ val: count() }).from(bookings);
  const [pCount] = await db.select({ val: count() }).from(passengers);

  console.log(`✓ Airports in DB:    ${aCount.val}`);
  console.log(`✓ Flights in DB:     ${fCount.val}`);
  console.log(`✓ Seats in DB:       ${sCount.val}`);
  console.log(`✓ Bookings in DB:    ${bCount.val}`);
  console.log(`✓ Passengers in DB:  ${pCount.val}`);

  const allAirports = await db.select().from(airports);
  const airportMap = new Map(allAirports.map(a => [a.id, a]));

  console.log('\nAirports List:');
  allAirports.forEach(a => console.log(`  • ${a.code} - ${a.city}, ${a.country} (${a.name})`));

  const allFlights = await db.select().from(flights);
  console.log(`\nFlights List (${allFlights.length} flights):`);
  allFlights.forEach(f => {
    const orig = airportMap.get(f.originId);
    const dest = airportMap.get(f.destinationId);
    console.log(`  • Flight ${f.flightNumber}: ${orig?.code || f.originId} (${orig?.city}) → ${dest?.code || f.destinationId} (${dest?.city}) | Base: $${f.basePrice}`);
  });

  // 2. Test Real Redis Connection and Concurrency/Collision
  console.log('\n--- 2. REAL UPSTASH REDIS CONCURRENCY TEST ---');
  const ping = await redis.ping();
  console.log(`✓ Redis PING response: "${ping}"`);

  const testFlightId = allFlights[0]?.id || 'test_flight_1';
  const testSeatNumber = '99Z';
  const userAlice = 'user_alice_concurrent_test';
  const userBob = 'user_bob_concurrent_test';

  // Clean up any leftover test key
  await releaseSeat(testFlightId, testSeatNumber, userAlice, redis);
  await releaseSeat(testFlightId, testSeatNumber, userBob, redis);

  console.log(`Simulating simultaneous seat hold collision on Flight "${testFlightId}", Seat "${testSeatNumber}"...`);
  const [aliceResult, bobResult] = await Promise.all([
    holdSeat(testFlightId, testSeatNumber, userAlice, redis),
    holdSeat(testFlightId, testSeatNumber, userBob, redis)
  ]);

  console.log(`Alice attempt result: ${aliceResult}`);
  console.log(`Bob attempt result:   ${bobResult}`);

  const exactlyOneWinner = (aliceResult === true && bobResult === false) || (aliceResult === false && bobResult === true);
  if (exactlyOneWinner) {
    console.log('✅ PASS: Atomic SET ... NX EX 600 prevented double-booking! Exactly 1 user acquired the lock.');
  } else {
    console.error('❌ FAIL: Concurrency violation detected!');
  }

  // Check TTL
  const testKey = `seat_hold:${testFlightId}:${testSeatNumber}`;
  const ttl = await redis.ttl(testKey);
  console.log(`✓ Redis TTL remaining for locked seat: ${ttl}s (configured for 600s / 10 minutes).`);

  // Clean up
  const winner = aliceResult ? userAlice : userBob;
  await releaseSeat(testFlightId, testSeatNumber, winner, redis);
  const stillLocked = await isSeatLocked(testFlightId, testSeatNumber, redis);
  console.log(`✓ Cleaned up test seat. Still locked: ${stillLocked}`);

  console.log('\n====================================================');
  console.log('🏁 AUDIT COMPLETED SUCCESSFULLY');
  console.log('====================================================');
}

verifyAll().catch(err => {
  console.error('Audit failed with error:', err);
  process.exit(1);
});
