import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { db, dbPool } from './index';
import {
  airports,
  aircraftLayouts,
  flights,
  seats,
  destinationGuides,
} from './schema';
import { generateEmbedding } from '../lib/ai/embeddings';

async function seed() {
  console.log('🌱 Starting AeroFlow Database Seeding...\n');

  // 1. Seed Aircraft Layouts
  console.log('1. Seeding Aircraft Layouts...');
  const [layoutB787] = await db
    .insert(aircraftLayouts)
    .values({
      aircraftModel: 'Boeing 787-9 Dreamliner',
      totalSeats: 290,
      seatConfiguration: {
        cabins: [
          {
            cabinClass: 'BUSINESS',
            rows: 8,
            layout: '1-2-1',
            seatLetters: ['A', 'E', 'F', 'K'],
          },
          {
            cabinClass: 'ECONOMY',
            rows: 28,
            layout: '3-3-3',
            seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'],
          },
        ],
        exitRows: [15, 27],
      },
    })
    .returning();

  // 2. Seed Airports
  console.log('2. Seeding Airports...');
  const airportData = [
    { code: 'JFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States' },
    { code: 'DXB', name: 'Dubai International Airport', city: 'Dubai', country: 'United Arab Emirates' },
    { code: 'LHR', name: 'London Heathrow Airport', city: 'London', country: 'United Kingdom' },
    { code: 'NCE', name: "Nice Côte d'Azur Airport", city: 'Nice', country: 'France' },
    { code: 'AYT', name: 'Antalya International Airport', city: 'Antalya', country: 'Turkey' },
    { code: 'SSH', name: 'Sharm El-Sheikh International', city: 'Sharm El-Sheikh', country: 'Egypt' },
    { code: 'AGP', name: 'Malaga-Costa del Sol Airport', city: 'Malaga', country: 'Spain' },
    { code: 'HND', name: 'Tokyo Haneda International', city: 'Tokyo', country: 'Japan' },
  ];

  const insertedAirports = await db
    .insert(airports)
    .values(airportData)
    .onConflictDoNothing()
    .returning();

  const allAirports = await db.select().from(airports);
  const airportMap = new Map(allAirports.map((a) => [a.code, a]));

  // 3. Seed Destination Guides with 1536-dim embeddings
  console.log('3. Seeding Destination Guides with semantic pgvector embeddings...');
  const destinationGuideData = [
    {
      city: 'Nice',
      country: 'France',
      content:
        'Nice is the crown jewel of the French Riviera, renowned for its turquoise Mediterranean waters, sunny pebble and sandy beaches, and the iconic Promenade des Anglais. It is an ideal coastal escape for families seeking warm sunshine, seaside relaxation, calm waters, gelato shops, and luxury beach clubs with plenty of family activities and spacious resort amenities.',
    },
    {
      city: 'Antalya',
      country: 'Turkey',
      content:
        'Antalya is the premier family beach destination along the Turkish Turquoise Coast. Featuring sprawling all-inclusive beachfront resorts, soft golden sands, warm Mediterranean waters, thrilling waterparks, and rich ancient ruins. It provides unmatched hospitality, kids clubs, water sports, and generous family luggage allowances for an unforgettable summer vacation.',
    },
    {
      city: 'Sharm El-Sheikh',
      country: 'Egypt',
      content:
        'Sharm El-Sheikh is a world-class Red Sea paradise blessed with year-round sunshine, crystal-clear calm seas, vibrant coral reefs, and tranquil sandy bays like Naama Bay. Families adore the sheltered shallow waters for children snorkeling, luxury all-inclusive beach hotels, desert stargazing, and generous baggage allowances perfect for family diving and holiday gear.',
    },
    {
      city: 'Malaga',
      country: 'Spain',
      content:
        'Malaga lies at the heart of the sunny Costa del Sol in Andalusia. It offers golden Mediterranean beaches, family-friendly seafront chiringuitos serving fresh grilled seafood, palm-lined promenades, water parks, and rich culture including the Picasso Museum and Alcazaba fortress.',
    },
    {
      city: 'Tokyo',
      country: 'Japan',
      content:
        'Tokyo is a dynamic metropolis blending ultramodern skyscrapers with historic Shinto shrines. Renowned for its cutting-edge robotics, anime culture in Akihabara, world-leading gastronomy, serene Japanese gardens, and high-speed Shinkansen connections.',
    },
  ];

  for (const guide of destinationGuideData) {
    console.log(`   Generating 1536-dim embedding for ${guide.city}...`);
    const embedding = await generateEmbedding(guide.content);
    await db.insert(destinationGuides).values({
      city: guide.city,
      country: guide.country,
      content: guide.content,
      embedding,
    });
  }

  // 4. Seed Flights
  console.log('4. Seeding Flights...');
  const originDxb = airportMap.get('DXB') || allAirports[0];
  const originJfk = airportMap.get('JFK') || allAirports[1];

  const destNice = airportMap.get('NCE') || allAirports[3];
  const destAntalya = airportMap.get('AYT') || allAirports[4];
  const destSharm = airportMap.get('SSH') || allAirports[5];
  const destMalaga = airportMap.get('AGP') || allAirports[6];

  const now = Date.now();
  const oneDay = 86400000;

  const flightData = [
    {
      flightNumber: 'AF-201',
      originId: originDxb.id,
      destinationId: destNice.id,
      aircraftLayoutId: layoutB787.id,
      departureTime: new Date(now + oneDay * 3),
      arrivalTime: new Date(now + oneDay * 3 + 6 * 3600000),
      basePrice: '380.00',
    },
    {
      flightNumber: 'AF-202',
      originId: originDxb.id,
      destinationId: destAntalya.id,
      aircraftLayoutId: layoutB787.id,
      departureTime: new Date(now + oneDay * 5),
      arrivalTime: new Date(now + oneDay * 5 + 4 * 3600000),
      basePrice: '290.00',
    },
    {
      flightNumber: 'AF-203',
      originId: originDxb.id,
      destinationId: destSharm.id,
      aircraftLayoutId: layoutB787.id,
      departureTime: new Date(now + oneDay * 7),
      arrivalTime: new Date(now + oneDay * 7 + 3.5 * 3600000),
      basePrice: '240.00',
    },
    {
      flightNumber: 'AF-204',
      originId: originJfk.id,
      destinationId: destMalaga.id,
      aircraftLayoutId: layoutB787.id,
      departureTime: new Date(now + oneDay * 4),
      arrivalTime: new Date(now + oneDay * 4 + 7 * 3600000),
      basePrice: '450.00',
    },
    {
      flightNumber: 'AF-205',
      originId: originJfk.id,
      destinationId: destNice.id,
      aircraftLayoutId: layoutB787.id,
      departureTime: new Date(now + oneDay * 6),
      arrivalTime: new Date(now + oneDay * 6 + 8 * 3600000),
      basePrice: '490.00',
    },
  ];

  const insertedFlights = await db.insert(flights).values(flightData).returning();

  // 5. Seed Seats for each flight
  console.log('5. Seeding Seats with Economy & Business classes and baggage allowances...');
  for (const f of insertedFlights) {
    const seatRows = [
      // Business Class (35-40 kg baggage allowance)
      { seatNumber: '1A', class: 'BUSINESS' as const, baggageAllowanceKg: 40, extraBaggagePricePerKg: '10.00' },
      { seatNumber: '1K', class: 'BUSINESS' as const, baggageAllowanceKg: 40, extraBaggagePricePerKg: '10.00' },
      { seatNumber: '2A', class: 'BUSINESS' as const, baggageAllowanceKg: 35, extraBaggagePricePerKg: '10.00' },
      // Economy Class (25-30 kg allowance for generous family travel)
      { seatNumber: '10A', class: 'ECONOMY' as const, baggageAllowanceKg: 30, extraBaggagePricePerKg: '12.00' },
      { seatNumber: '10B', class: 'ECONOMY' as const, baggageAllowanceKg: 30, extraBaggagePricePerKg: '12.00' },
      { seatNumber: '10C', class: 'ECONOMY' as const, baggageAllowanceKg: 30, extraBaggagePricePerKg: '12.00' },
      { seatNumber: '11A', class: 'ECONOMY' as const, baggageAllowanceKg: 25, extraBaggagePricePerKg: '15.00' },
      { seatNumber: '11B', class: 'ECONOMY' as const, baggageAllowanceKg: 25, extraBaggagePricePerKg: '15.00' },
      { seatNumber: '12A', class: 'ECONOMY' as const, baggageAllowanceKg: 20, extraBaggagePricePerKg: '15.00' },
    ];

    await db.insert(seats).values(
      seatRows.map((s) => ({
        flightId: f.id,
        seatNumber: s.seatNumber,
        class: s.class,
        baggageAllowanceKg: s.baggageAllowanceKg,
        extraBaggagePricePerKg: s.extraBaggagePricePerKg,
        status: 'AVAILABLE' as const,
      }))
    );
  }

  console.log('\n🎉 AeroFlow database seeding completed successfully!');
}

seed()
  .then(() => {
    console.log('Done.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
