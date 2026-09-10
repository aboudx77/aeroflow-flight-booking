import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { db } from './index';
import { flights, seats } from './schema';
import { eq } from 'drizzle-orm';
import { holdSeat } from '../lib/seat-lock';

async function seedCabinSeats() {
  console.log('✈️ Seeding comprehensive cabin layout seats...');

  const allFlights = await db.select().from(flights);
  if (allFlights.length === 0) {
    console.error('No flights found in database. Run db:seed first.');
    process.exit(1);
  }

  for (const flight of allFlights) {
    console.log(`Processing Flight: ${flight.flightNumber} (${flight.id})`);

    // Clean up existing seats for this flight to avoid duplicates
    await db.delete(seats).where(eq(seats.flightId, flight.id));

    const seatRecords: Array<{
      flightId: string;
      seatNumber: string;
      class: 'BUSINESS' | 'ECONOMY';
      baggageAllowanceKg: number;
      extraBaggagePricePerKg: string;
      status: 'AVAILABLE' | 'BOOKED' | 'LOCKED';
    }> = [];

    // 1. Business Class: Rows 1-4, 1-2-1 layout (A, E, F, K)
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

    // 2. Economy Class: Rows 10-18, 3-3-3 layout (A, B, C | D, E, F | G, H, K)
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

    // Insert in batches of 50
    for (let i = 0; i < seatRecords.length; i += 50) {
      const batch = seatRecords.slice(i, i + 50);
      await db.insert(seats).values(batch);
    }

    console.log(`✅ Seeded ${seatRecords.length} seats for ${flight.flightNumber}`);

    // If it's AF-201, let's also temporarily lock 1 seat in Redis to demonstrate the 3 visual states out of the box!
    if (flight.flightNumber === 'AF-201') {
      const sampleHeld = await db
        .select()
        .from(seats)
        .where(eq(seats.flightId, flight.id))
        .then((s) => s.find((seat) => seat.seatNumber === '11B'));

      if (sampleHeld) {
        // Hold seat in Redis with a sample passenger userId
        await holdSeat(flight.id, sampleHeld.id, 'user_demo_passenger_locked');
        console.log(`🔒 Seeded sample Redis lock for seat 11B (${sampleHeld.id})`);
      }
    }
  }

  console.log('🎉 Cabin layout seats seeding complete!');
}

seedCabinSeats()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  });
