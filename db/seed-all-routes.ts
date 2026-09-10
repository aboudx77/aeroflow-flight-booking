import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { db } from './index';
import { airports, aircraftLayouts, flights, seats, bookings, passengers } from './schema';
import { eq, inArray } from 'drizzle-orm';
import { holdSeat } from '../lib/seat-lock';
import { redis } from '../lib/redis';

interface RouteDefinition {
  flightNumber: string;
  origCode: string;
  destCode: string;
  basePrice: string;
  durationHours: number;
  daysOffset: number;
}

async function seedAllRoutes() {
  console.log('✈️ Starting Global Network Flight Seeding for All Airport Hubs...\n');

  // 1. Fetch layout and airports
  const [layoutB787] = await db.select().from(aircraftLayouts).limit(1);
  if (!layoutB787) {
    console.error('No aircraft layout found in DB. Run pnpm db:seed first.');
    process.exit(1);
  }

  const allAirports = await db.select().from(airports);
  const airportMap = new Map(allAirports.map((a) => [a.code, a]));

  const routeDefinitions: RouteDefinition[] = [
    // London (LHR) Hub
    { flightNumber: 'AF-101', origCode: 'LHR', destCode: 'DXB', basePrice: '420.00', durationHours: 7, daysOffset: 2 },
    { flightNumber: 'AF-102', origCode: 'LHR', destCode: 'JFK', basePrice: '480.00', durationHours: 8, daysOffset: 3 },
    { flightNumber: 'AF-103', origCode: 'LHR', destCode: 'NCE', basePrice: '195.00', durationHours: 2, daysOffset: 1 },
    { flightNumber: 'AF-104', origCode: 'LHR', destCode: 'AYT', basePrice: '260.00', durationHours: 4, daysOffset: 4 },
    { flightNumber: 'AF-105', origCode: 'LHR', destCode: 'HND', basePrice: '890.00', durationHours: 13, daysOffset: 5 },

    // Dubai (DXB) Hub
    { flightNumber: 'AF-201', origCode: 'DXB', destCode: 'LHR', basePrice: '430.00', durationHours: 7.5, daysOffset: 2 },
    { flightNumber: 'AF-202', origCode: 'DXB', destCode: 'NCE', basePrice: '380.00', durationHours: 6, daysOffset: 3 },
    { flightNumber: 'AF-203', origCode: 'DXB', destCode: 'AYT', basePrice: '290.00', durationHours: 4.5, daysOffset: 4 },
    { flightNumber: 'AF-204', origCode: 'DXB', destCode: 'SSH', basePrice: '240.00', durationHours: 3.5, daysOffset: 1 },
    { flightNumber: 'AF-205', origCode: 'DXB', destCode: 'JFK', basePrice: '780.00', durationHours: 14, daysOffset: 5 },
    { flightNumber: 'AF-206', origCode: 'DXB', destCode: 'HND', basePrice: '620.00', durationHours: 9.5, daysOffset: 6 },

    // New York (JFK) Hub
    { flightNumber: 'AF-301', origCode: 'JFK', destCode: 'LHR', basePrice: '470.00', durationHours: 7, daysOffset: 1 },
    { flightNumber: 'AF-302', origCode: 'JFK', destCode: 'DXB', basePrice: '790.00', durationHours: 12.5, daysOffset: 3 },
    { flightNumber: 'AF-303', origCode: 'JFK', destCode: 'AGP', basePrice: '450.00', durationHours: 7.5, daysOffset: 4 },
    { flightNumber: 'AF-304', origCode: 'JFK', destCode: 'NCE', basePrice: '490.00', durationHours: 8, daysOffset: 2 },
    { flightNumber: 'AF-305', origCode: 'JFK', destCode: 'HND', basePrice: '920.00', durationHours: 14, daysOffset: 6 },

    // Tokyo (HND) Hub
    { flightNumber: 'AF-401', origCode: 'HND', destCode: 'DXB', basePrice: '610.00', durationHours: 10, daysOffset: 3 },
    { flightNumber: 'AF-402', origCode: 'HND', destCode: 'LHR', basePrice: '880.00', durationHours: 14, daysOffset: 5 },
    { flightNumber: 'AF-403', origCode: 'HND', destCode: 'JFK', basePrice: '930.00', durationHours: 13, daysOffset: 4 },

    // Antalya (AYT) & Mediterranean
    { flightNumber: 'AF-501', origCode: 'AYT', destCode: 'LHR', basePrice: '250.00', durationHours: 4.5, daysOffset: 2 },
    { flightNumber: 'AF-502', origCode: 'AYT', destCode: 'DXB', basePrice: '280.00', durationHours: 4, daysOffset: 4 },
    { flightNumber: 'AF-601', origCode: 'NCE', destCode: 'LHR', basePrice: '190.00', durationHours: 2, daysOffset: 1 },
    { flightNumber: 'AF-602', origCode: 'NCE', destCode: 'DXB', basePrice: '370.00', durationHours: 6, daysOffset: 3 },
    { flightNumber: 'AF-701', origCode: 'SSH', destCode: 'DXB', basePrice: '230.00', durationHours: 3.5, daysOffset: 2 },
    { flightNumber: 'AF-801', origCode: 'AGP', destCode: 'JFK', basePrice: '460.00', durationHours: 8, daysOffset: 5 },
  ];

  const now = Date.now();
  const oneDay = 86400000;

  console.log(`Clearing existing flights and seeding ${routeDefinitions.length} interconnected network routes...`);

  // Clean existing in foreign-key dependency order
  await db.delete(passengers);
  await db.delete(bookings);
  await db.delete(seats);
  await db.delete(flights);

  for (const def of routeDefinitions) {
    const orig = airportMap.get(def.origCode);
    const dest = airportMap.get(def.destCode);

    if (!orig || !dest) {
      console.warn(`Skipping route ${def.origCode} -> ${def.destCode}: airport not found`);
      continue;
    }

    const departureTime = new Date(now + def.daysOffset * oneDay + 14 * 3600000);
    const arrivalTime = new Date(departureTime.getTime() + def.durationHours * 3600000);

    const [flight] = await db
      .insert(flights)
      .values({
        flightNumber: def.flightNumber,
        originId: orig.id,
        destinationId: dest.id,
        aircraftLayoutId: layoutB787.id,
        departureTime,
        arrivalTime,
        basePrice: def.basePrice,
      })
      .returning();

    console.log(`Created Flight ${flight.flightNumber}: ${def.origCode} (${orig.city}) → ${def.destCode} (${dest.city}) [$${def.basePrice}]`);

    // Seed 97 seats for this flight
    const seatRecords: Array<{
      flightId: string;
      seatNumber: string;
      class: 'BUSINESS' | 'ECONOMY';
      baggageAllowanceKg: number;
      extraBaggagePricePerKg: string;
      status: 'AVAILABLE' | 'BOOKED' | 'LOCKED';
    }> = [];

    // Business Class (1-2-1)
    const businessRows = [1, 2, 3, 4];
    const businessLetters = ['A', 'E', 'F', 'K'];
    const bookedBusinessSeats = ['1E', '2K', '3F'];

    for (const row of businessRows) {
      for (const letter of businessLetters) {
        const seatNum = `${row}${letter}`;
        seatRecords.push({
          flightId: flight.id,
          seatNumber: seatNum,
          class: 'BUSINESS',
          baggageAllowanceKg: 40,
          extraBaggagePricePerKg: '10.00',
          status: bookedBusinessSeats.includes(seatNum) ? 'BOOKED' : 'AVAILABLE',
        });
      }
    }

    // Economy Class (3-3-3)
    const economyRows = [10, 11, 12, 13, 14, 15, 16, 17, 18];
    const economyLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'];
    const bookedEconomySeats = ['10C', '11E', '12D', '14B', '15F', '16A', '17H'];

    for (const row of economyRows) {
      const isExitRow = row === 15;
      for (const letter of economyLetters) {
        const seatNum = `${row}${letter}`;
        seatRecords.push({
          flightId: flight.id,
          seatNumber: seatNum,
          class: 'ECONOMY',
          baggageAllowanceKg: isExitRow ? 30 : 25,
          extraBaggagePricePerKg: isExitRow ? '12.00' : '15.00',
          status: bookedEconomySeats.includes(seatNum) ? 'BOOKED' : 'AVAILABLE',
        });
      }
    }

    // Insert seats in batches
    for (let i = 0; i < seatRecords.length; i += 50) {
      const batch = seatRecords.slice(i, i + 50);
      await db.insert(seats).values(batch);
    }
  }

  // Pre-seed 1 temporary Redis lock on AF-101 for seat 11B
  const [firstFlight] = await db.select().from(flights).where(eq(flights.flightNumber, 'AF-101')).limit(1);
  if (firstFlight) {
    const seat11B = await db
      .select()
      .from(seats)
      .where(eq(seats.flightId, firstFlight.id))
      .then((s) => s.find((x) => x.seatNumber === '11B'));

    if (seat11B) {
      await holdSeat(firstFlight.id, seat11B.id, 'user_redis_demo_held', redis);
      console.log(`🔒 Pre-locked seat 11B with 10m TTL in Redis on flight ${firstFlight.flightNumber}`);
    }
  }

  console.log('\n========================================================');
  console.log('✅ ALL ROUTES AND FLIGHTS SEEDED SUCCESSFULLY!');
  console.log('========================================================');
}

seedAllRoutes()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seeding all routes failed:', err);
    process.exit(1);
  });
