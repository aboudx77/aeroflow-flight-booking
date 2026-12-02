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
import {
  isClerkConfigured,
  isDatabaseConfigured,
  isDemoMode,
  isRedisConfigured,
} from '@/lib/runtime-mode';
import {
  generateDemoSeatsForFlight,
  isDemoFlightId,
} from '@/lib/demo-data';
import {
  getDemoFlightCabinData,
  getDemoSeatLockHolder,
  getDemoSeatLockRemainingTtl,
  holdDemoSeat,
  isDemoSeatBooked,
  releaseDemoSeat,
} from '@/lib/demo-store';

const GUEST_COOKIE_NAME = 'aeroflow_passenger_id';

/**
 * Returns a stable per-visitor identifier:
 * Prefers Clerk authenticated user ID when Clerk is configured,
 * otherwise uses the per-browser `aeroflow_passenger_id` cookie or generates a unique ID.
 */
export async function getEffectiveUserId(
  allowSetCookie: boolean = false
): Promise<string> {
  if (isClerkConfigured()) {
    try {
      const { userId } = await auth();
      if (userId) return userId;
    } catch {
      // Fall through to guest cookie when auth context is unavailable
    }
  }

  try {
    const cookieStore = await cookies();
    const guestId = cookieStore.get(GUEST_COOKIE_NAME)?.value;
    if (guestId) return guestId;

    const generatedId = `passenger_${crypto.randomUUID()}`;
    if (allowSetCookie) {
      cookieStore.set(GUEST_COOKIE_NAME, generatedId, {
        maxAge: 60 * 60 * 24 * 7,
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      });
    }
    return generatedId;
  } catch {
    return `passenger_${crypto.randomUUID()}`;
  }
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

function shouldUseDemoSeatEngine(flightId?: string): boolean {
  if (flightId && isDemoFlightId(flightId)) return true;
  return isDemoMode() || !isDatabaseConfigured() || !isRedisConfigured();
}

function parseSeatRowAndLetter(seatNumber: string): {
  row: number;
  letter: string;
} {
  const match = seatNumber.match(/^(\d+)([A-Z])$/);
  return {
    row: match ? parseInt(match[1], 10) : 1,
    letter: match ? match[2] : 'A',
  };
}

/**
 * Fetches all cabin data, combining database/demo seat records with active locks.
 */
export async function getFlightCabinDataAction(
  flightId?: string
): Promise<FlightCabinData | null> {
  const currentUserId = await getEffectiveUserId();

  if (shouldUseDemoSeatEngine(flightId)) {
    const targetDemoId = flightId || 'demo-af-201';
    return getDemoFlightCabinData(targetDemoId, currentUserId);
  }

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

  let layoutConfig = {
    cabins: [
      {
        cabinClass: 'BUSINESS' as const,
        rows: 4,
        layout: '1-2-1',
        seatLetters: ['A', 'E', 'F', 'K'],
      },
      {
        cabinClass: 'ECONOMY' as const,
        rows: 9,
        layout: '3-3-3',
        seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'],
      },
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

  const dbSeats = await db
    .select()
    .from(seats)
    .where(eq(seats.flightId, targetFlightId));

  const lockedSeatIds = await getLockedSeatsForFlight(targetFlightId);
  let myHeldSeat: SeatWithState | null = null;

  const processedSeats: SeatWithState[] = await Promise.all(
    dbSeats.map(async (s) => {
      const { row, letter } = parseSeatRowAndLetter(s.seatNumber);

      let visualStatus: SeatMapStatus = 'AVAILABLE';
      let remainingTtl: number | undefined;

      if (s.status === 'BOOKED') {
        visualStatus = 'BOOKED';
      } else if (lockedSeatIds.includes(s.id)) {
        const holder = await getSeatLockHolder(targetFlightId, s.id);
        if (holder === currentUserId) {
          visualStatus = 'HELD_BY_ME';
          const ttl = await getSeatLockRemainingTtl(targetFlightId, s.id);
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

      if (visualStatus === 'HELD_BY_ME' && !myHeldSeat) {
        myHeldSeat = seatObj;
      }

      return seatObj;
    })
  );

  // Build cabin layout dynamically from layoutConfig and actual seats
  let nextStartRow = 1;
  const resolvedCabins = layoutConfig.cabins.map((cabin) => {
    const cabinSeats = processedSeats.filter(
      (s) => s.class === cabin.cabinClass
    );
    const seatRows = cabinSeats.map((s) => s.row);
    const startRow =
      seatRows.length > 0 ? Math.min(...seatRows) : nextStartRow;
    const endRow =
      seatRows.length > 0
        ? Math.max(...seatRows)
        : startRow + cabin.rows - 1;
    nextStartRow = endRow + 1;

    return {
      cabinClass: cabin.cabinClass,
      rows: cabin.rows,
      startRow,
      endRow,
      layout: cabin.layout,
      seatLetters: cabin.seatLetters,
    };
  });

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
    cabins: resolvedCabins,
    exitRows: layoutConfig.exitRows,
    wingRows: layoutConfig.wings,
    seats: processedSeats,
    currentUserId,
    myHeldSeat,
  };
}

/**
 * Server Action: holdSeatAction
 * Locks a seat for 10 minutes (600s). Supports holding multiple seats per session
 * (when `previousSeatId` is omitted) or swapping a single seat (when `previousSeatId` is provided).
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

  if (shouldUseDemoSeatEngine(flightId)) {
    if (previousSeatId && previousSeatId !== seatId) {
      releaseDemoSeat(flightId, previousSeatId, userId);
    }

    const templates = generateDemoSeatsForFlight(flightId);
    const targetSeat = templates.find((s) => s.id === seatId);

    if (!targetSeat) {
      return {
        success: false,
        error: 'NOT_FOUND',
        message: 'Selected seat does not exist on this flight.',
      };
    }

    if (isDemoSeatBooked(flightId, seatId)) {
      return {
        success: false,
        error: 'SEAT_TAKEN',
        message: `Seat ${targetSeat.seatNumber} is already booked. Please choose another seat.`,
      };
    }

    if (targetSeat.initiallyHeldByOther) {
      return {
        success: false,
        error: 'SEAT_TAKEN',
        message: `Seat ${targetSeat.seatNumber} is currently held by another passenger. Please select another seat.`,
      };
    }

    const existingHolder = getDemoSeatLockHolder(flightId, seatId);
    const locked = holdDemoSeat(flightId, seatId, userId, 600);

    if (!locked) {
      return {
        success: false,
        error: 'SEAT_TAKEN',
        message: `Seat ${targetSeat.seatNumber} is currently held by another passenger. Please select another seat.`,
      };
    }

    const ttl = getDemoSeatLockRemainingTtl(flightId, seatId) || 600;
    return {
      success: true,
      isReacquired: existingHolder === userId,
      ttl,
      seat: {
        id: targetSeat.id,
        flightId: targetSeat.flightId,
        seatNumber: targetSeat.seatNumber,
        class: targetSeat.class,
        baggageAllowanceKg: targetSeat.baggageAllowanceKg,
        extraBaggagePricePerKg: targetSeat.extraBaggagePricePerKg,
        visualStatus: 'HELD_BY_ME',
        remainingTtl: ttl,
        row: targetSeat.row,
        letter: targetSeat.letter,
      },
    };
  }

  // Production Path: PostgreSQL + Upstash Redis
  if (previousSeatId && previousSeatId !== seatId) {
    try {
      await releaseSeat(flightId, previousSeatId, userId);
    } catch (err) {
      console.warn('Could not release previous seat hold:', err);
    }
  }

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

  const locked = await holdSeat(flightId, seatId, userId);
  const { row, letter } = parseSeatRowAndLetter(targetSeat.seatNumber);

  if (!locked) {
    const currentHolder = await getSeatLockHolder(flightId, seatId);
    if (currentHolder === userId) {
      const ttl = await getSeatLockRemainingTtl(flightId, seatId);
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
          row,
          letter,
        },
      };
    }

    return {
      success: false,
      error: 'SEAT_TAKEN',
      message: `Seat ${targetSeat.seatNumber} is currently held by another passenger. Please select another seat.`,
    };
  }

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
      row,
      letter,
    },
  };
}

/**
 * Server Action: releaseSeatAction
 * Releases the lock if owned by the current user.
 */
export async function releaseSeatAction({
  flightId,
  seatId,
}: {
  flightId: string;
  seatId: string;
}): Promise<{ success: boolean }> {
  const userId = await getEffectiveUserId(true);

  if (shouldUseDemoSeatEngine(flightId)) {
    return { success: releaseDemoSeat(flightId, seatId, userId) };
  }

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

  if (shouldUseDemoSeatEngine(flightId)) {
    const holder = getDemoSeatLockHolder(flightId, seatId);
    const ttl = getDemoSeatLockRemainingTtl(flightId, seatId);
    return {
      ttl,
      isHeldByMe: holder === userId,
    };
  }

  const holder = await getSeatLockHolder(flightId, seatId);
  const ttl = await getSeatLockRemainingTtl(flightId, seatId);

  return {
    ttl: ttl > 0 ? ttl : 0,
    isHeldByMe: holder === userId,
  };
}
