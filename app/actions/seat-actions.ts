'use server';

import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { db } from '@/db';
import { flights, seats, airports, aircraftLayouts } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import {
  holdSeat,
  releaseSeat,
  getLockedSeatsForFlight,
  getSeatLockHolder,
  getSeatLockRemainingTtl,
} from '@/lib/seat-lock';

/**
 * Returns a stable user ID:
 * Prefers Clerk authenticated user ID, falls back to a persistent visitor cookie.
 */
export async function getEffectiveUserId(allowSetCookie: boolean = false): Promise<string> {
  try {
    const { userId } = await auth();
    if (userId) return userId;
  } catch (e) {
    // Ignore error if auth context is unavailable
  }

  try {
    const cookieStore = await cookies();
    let guestId = cookieStore.get('aeroflow_passenger_id')?.value;
    if (guestId) return guestId;

    if (allowSetCookie) {
      guestId = `passenger_${crypto.randomUUID().slice(0, 12)}`;
      cookieStore.set('aeroflow_passenger_id', guestId, {
        maxAge: 60 * 60 * 24 * 7, // 7 days
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      });
      return guestId;
    }
  } catch (e) {
    // Ignore error
  }

  return 'passenger_guest_session';
}

export type SeatMapStatus = 'AVAILABLE' | 'HELD_BY_ME' | 'HELD' | 'BOOKED';

export interface SeatWithState {
  id: string;
  flightId: string;
  seatNumber: string;
  class: 'BUSINESS' | 'ECONOMY';
  baggageAllowanceKg: number;
  extraBaggagePricePerKg: string;
  visualStatus: SeatMapStatus;
  remainingTtl?: number;
  row: number;
  letter: string;
}

export interface FlightCabinData {
  flight: {
    id: string;
    flightNumber: string;
    departureTime: string;
    arrivalTime: string;
    basePrice: string;
    origin: { code: string; name: string; city: string; country: string };
    destination: { code: string; name: string; city: string; country: string };
    aircraftModel: string;
    totalSeats: number;
  };
  cabins: Array<{
    cabinClass: 'BUSINESS' | 'ECONOMY';
    rows: number;
    startRow: number;
    endRow: number;
    layout: string;
    seatLetters: string[];
  }>;
  exitRows: number[];
  wingRows: { startRow: number; endRow: number };
  seats: SeatWithState[];
  currentUserId: string;
  myHeldSeat: SeatWithState | null;
}

/**
 * Fetches all cabin data, combining PostgreSQL seat records with real-time Redis locks.
 */
export async function getFlightCabinDataAction(flightId?: string): Promise<FlightCabinData | null> {
  const currentUserId = await getEffectiveUserId();

  // Find flight
  let targetFlightId = flightId;
  if (!targetFlightId) {
    const [firstFlight] = await db.select().from(flights).limit(1);
    if (!firstFlight) return null;
    targetFlightId = firstFlight.id;
  }

  const [flightRecord] = await db
    .select()
    .from(flights)
    .where(eq(flights.id, targetFlightId))
    .limit(1);

  if (!flightRecord) return null;

  // Fetch Origin & Destination
  const allAirports = await db.select().from(airports);
  const airportMap = new Map(allAirports.map((a) => [a.id, a]));
  const origin = airportMap.get(flightRecord.originId) || {
    code: 'DXB',
    name: 'Dubai International',
    city: 'Dubai',
    country: 'UAE',
  };
  const destination = airportMap.get(flightRecord.destinationId) || {
    code: 'NCE',
    name: "Nice Côte d'Azur",
    city: 'Nice',
    country: 'France',
  };

  // Fetch Aircraft Layout
  let layoutConfig = {
    cabins: [
      { cabinClass: 'BUSINESS' as const, rows: 4, layout: '1-2-1', seatLetters: ['A', 'E', 'F', 'K'] },
      { cabinClass: 'ECONOMY' as const, rows: 9, layout: '3-3-3', seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'] },
    ],
    exitRows: [15],
    wings: { startRow: 12, endRow: 16 },
  };

  let aircraftModel = 'Boeing 787-9 Dreamliner';
  if (flightRecord.aircraftLayoutId) {
    const [layout] = await db
      .select()
      .from(aircraftLayouts)
      .where(eq(aircraftLayouts.id, flightRecord.aircraftLayoutId))
      .limit(1);

    if (layout) {
      aircraftModel = layout.aircraftModel;
      if (layout.seatConfiguration) {
        layoutConfig = {
          cabins: layout.seatConfiguration.cabins,
          exitRows: layout.seatConfiguration.exitRows || [15],
          wings: layout.seatConfiguration.wings || { startRow: 12, endRow: 16 },
        };
      }
    }
  }

  // Fetch all seats for this flight from PostgreSQL
  const dbSeats = await db
    .select()
    .from(seats)
    .where(eq(seats.flightId, targetFlightId));

  // Query Redis for all active seat locks on this flight
  const lockedSeatIds = await getLockedSeatsForFlight(targetFlightId);

  let myHeldSeat: SeatWithState | null = null;

  // Process seats and map to visual states
  const processedSeats: SeatWithState[] = await Promise.all(
    dbSeats.map(async (s) => {
      // Parse row and letter from seatNumber (e.g. '12A' -> row 12, letter 'A')
      const match = s.seatNumber.match(/^(\d+)([A-Z])$/);
      const row = match ? parseInt(match[1], 10) : 1;
      const letter = match ? match[2] : 'A';

      let visualStatus: SeatMapStatus = 'AVAILABLE';
      let remainingTtl: number | undefined = undefined;

      if (s.status === 'BOOKED') {
        visualStatus = 'BOOKED';
      } else if (lockedSeatIds.includes(s.id)) {
        const holder = await getSeatLockHolder(targetFlightId!, s.id);
        if (holder === currentUserId) {
          visualStatus = 'HELD_BY_ME';
          const ttl = await getSeatLockRemainingTtl(targetFlightId!, s.id);
          remainingTtl = ttl > 0 ? ttl : 600;
        } else {
          visualStatus = 'HELD';
        }
      }

      const seatObj: SeatWithState = {
        id: s.id,
        flightId: s.flightId,
        seatNumber: s.seatNumber,
        class: s.class,
        baggageAllowanceKg: s.baggageAllowanceKg,
        extraBaggagePricePerKg: s.extraBaggagePricePerKg,
        visualStatus,
        remainingTtl,
        row,
        letter,
      };

      if (visualStatus === 'HELD_BY_ME') {
        myHeldSeat = seatObj;
      }

      return seatObj;
    })
  );

  return {
    flight: {
      id: flightRecord.id,
      flightNumber: flightRecord.flightNumber,
      departureTime: flightRecord.departureTime.toISOString(),
      arrivalTime: flightRecord.arrivalTime.toISOString(),
      basePrice: flightRecord.basePrice,
      origin: {
        code: origin.code,
        name: origin.name,
        city: origin.city,
        country: origin.country,
      },
      destination: {
        code: destination.code,
        name: destination.name,
        city: destination.city,
        country: destination.country,
      },
      aircraftModel,
      totalSeats: processedSeats.length,
    },
    cabins: [
      {
        cabinClass: 'BUSINESS',
        rows: 4,
        startRow: 1,
        endRow: 4,
        layout: '1-2-1',
        seatLetters: ['A', 'E', 'F', 'K'],
      },
      {
        cabinClass: 'ECONOMY',
        rows: 9,
        startRow: 10,
        endRow: 18,
        layout: '3-3-3',
        seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'],
      },
    ],
    exitRows: [15],
    wingRows: { startRow: 12, endRow: 16 },
    seats: processedSeats,
    currentUserId,
    myHeldSeat,
  };
}

/**
 * Server Action: holdSeatAction
 * Locks a seat for 10 minutes (600s) in Redis using NX flag.
 */
export async function holdSeatAction({
  flightId,
  seatId,
  previousSeatId,
}: {
  flightId: string;
  seatId: string;
  previousSeatId?: string;
}): Promise<{
  success: boolean;
  error?: string;
  message?: string;
  ttl?: number;
  seat?: SeatWithState;
  isReacquired?: boolean;
}> {
  const userId = await getEffectiveUserId(true);

  // 1. Release previous seat if switching
  if (previousSeatId && previousSeatId !== seatId) {
    try {
      await releaseSeat(flightId, previousSeatId, userId);
    } catch (err) {
      console.warn('Could not release previous seat hold:', err);
    }
  }

  // 2. Validate seat exists and is not BOOKED in PostgreSQL
  const [targetSeat] = await db
    .select()
    .from(seats)
    .where(and(eq(seats.id, seatId), eq(seats.flightId, flightId)))
    .limit(1);

  if (!targetSeat) {
    return {
      success: false,
      error: 'NOT_FOUND',
      message: 'Selected seat does not exist on this flight.',
    };
  }

  if (targetSeat.status === 'BOOKED') {
    return {
      success: false,
      error: 'SEAT_TAKEN',
      message: `Seat ${targetSeat.seatNumber} is already booked. Please choose another seat.`,
    };
  }

  // 3. Atomically acquire lock in Redis
  const locked = await holdSeat(flightId, seatId, userId);

  if (!locked) {
    // Check if the current user already holds it
    const currentHolder = await getSeatLockHolder(flightId, seatId);
    if (currentHolder === userId) {
      const ttl = await getSeatLockRemainingTtl(flightId, seatId);
      const match = targetSeat.seatNumber.match(/^(\d+)([A-Z])$/);
      return {
        success: true,
        isReacquired: true,
        ttl: ttl > 0 ? ttl : 600,
        seat: {
          id: targetSeat.id,
          flightId: targetSeat.flightId,
          seatNumber: targetSeat.seatNumber,
          class: targetSeat.class,
          baggageAllowanceKg: targetSeat.baggageAllowanceKg,
          extraBaggagePricePerKg: targetSeat.extraBaggagePricePerKg,
          visualStatus: 'HELD_BY_ME',
          remainingTtl: ttl > 0 ? ttl : 600,
          row: match ? parseInt(match[1], 10) : 1,
          letter: match ? match[2] : 'A',
        },
      };
    }

    return {
      success: false,
      error: 'SEAT_TAKEN',
      message: `Seat ${targetSeat.seatNumber} is currently held by another passenger. Please select another seat.`,
    };
  }

  const match = targetSeat.seatNumber.match(/^(\d+)([A-Z])$/);
  return {
    success: true,
    ttl: 600,
    seat: {
      id: targetSeat.id,
      flightId: targetSeat.flightId,
      seatNumber: targetSeat.seatNumber,
      class: targetSeat.class,
      baggageAllowanceKg: targetSeat.baggageAllowanceKg,
      extraBaggagePricePerKg: targetSeat.extraBaggagePricePerKg,
      visualStatus: 'HELD_BY_ME',
      remainingTtl: 600,
      row: match ? parseInt(match[1], 10) : 1,
      letter: match ? match[2] : 'A',
    },
  };
}

/**
 * Server Action: releaseSeatAction
 * Releases the Redis lock if owned by the current user.
 */
export async function releaseSeatAction({
  flightId,
  seatId,
}: {
  flightId: string;
  seatId: string;
}): Promise<{ success: boolean }> {
  const userId = await getEffectiveUserId(true);
  const released = await releaseSeat(flightId, seatId, userId);
  return { success: released };
}

/**
 * Server Action: getSeatLockTtlAction
 * Checks remaining TTL in seconds for a held seat.
 */
export async function getSeatLockTtlAction(
  flightId: string,
  seatId: string
): Promise<{ ttl: number; isHeldByMe: boolean }> {
  const userId = await getEffectiveUserId();
  const holder = await getSeatLockHolder(flightId, seatId);
  const ttl = await getSeatLockRemainingTtl(flightId, seatId);

  return {
    ttl: ttl > 0 ? ttl : 0,
    isHeldByMe: holder === userId,
  };
}
