import crypto from 'node:crypto';
import type { FlightCabinData, SeatWithState } from '@/app/actions/seat-actions';
import {
  DEMO_AIRPORTS,
  DEMO_FLIGHT_DEFINITIONS,
  generateDemoSeatsForFlight,
  getDemoFlightTimes,
  getDemoLayoutById,
} from './demo-data';

export interface DemoSeatLock {
  holderId: string;
  expiresAt: number;
}

export interface DemoBookingRecord {
  bookingRef: string;
  pnr: string;
  flightId: string;
  flightNumber: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  seatIds: string[];
  seatNumbers: string[];
  cabinClass: 'BUSINESS' | 'ECONOMY';
  includedBaggageKg: number;
  extraBaggageKg: number;
  extraBaggageRate: string;
  netAirfare: string;
  taxesAndFees: string;
  extraBaggageTotal: string;
  passengerName: string;
  passportNumber: string;
  email: string;
  phone: string;
  passengerCount: number;
  totalPrice: string;
  userId: string;
  createdAt: string;
  status: 'CONFIRMED';
}

interface DemoMemoryStore {
  seatLocks: Map<string, DemoSeatLock>;
  bookedSeats: Set<string>;
  bookings: Map<string, DemoBookingRecord>;
}

const DEMO_LOCK_TTL_SECONDS = 600;

declare global {
  var __aeroflowDemoStore: DemoMemoryStore | undefined;
}

function getStore(): DemoMemoryStore {
  if (!globalThis.__aeroflowDemoStore) {
    globalThis.__aeroflowDemoStore = {
      seatLocks: new Map<string, DemoSeatLock>(),
      bookedSeats: new Set<string>(),
      bookings: new Map<string, DemoBookingRecord>(),
    };
  }
  return globalThis.__aeroflowDemoStore;
}

function getLockKey(flightId: string, seatId: string): string {
  return `${flightId}:${seatId}`;
}

function pruneExpiredLocks(store: DemoMemoryStore): void {
  const now = Date.now();
  for (const [key, lock] of store.seatLocks.entries()) {
    if (lock.expiresAt <= now) {
      store.seatLocks.delete(key);
    }
  }
}

export function holdDemoSeat(
  flightId: string,
  seatId: string,
  userId: string,
  ttlSeconds: number = DEMO_LOCK_TTL_SECONDS
): boolean {
  const store = getStore();
  pruneExpiredLocks(store);

  const key = getLockKey(flightId, seatId);
  if (store.bookedSeats.has(key)) return false;

  const existing = store.seatLocks.get(key);
  if (existing && existing.expiresAt > Date.now()) {
    return existing.holderId === userId;
  }

  store.seatLocks.set(key, {
    holderId: userId,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
  return true;
}

export function releaseDemoSeat(
  flightId: string,
  seatId: string,
  userId: string
): boolean {
  const store = getStore();
  pruneExpiredLocks(store);

  const key = getLockKey(flightId, seatId);
  const existing = store.seatLocks.get(key);
  if (!existing || existing.holderId !== userId) {
    return false;
  }

  store.seatLocks.delete(key);
  return true;
}

export function getDemoSeatLockHolder(
  flightId: string,
  seatId: string
): string | null {
  const store = getStore();
  pruneExpiredLocks(store);
  return store.seatLocks.get(getLockKey(flightId, seatId))?.holderId || null;
}

export function getDemoSeatLockRemainingTtl(
  flightId: string,
  seatId: string
): number {
  const store = getStore();
  pruneExpiredLocks(store);
  const lock = store.seatLocks.get(getLockKey(flightId, seatId));
  if (!lock) return 0;
  return Math.max(0, Math.ceil((lock.expiresAt - Date.now()) / 1000));
}

export function isDemoSeatBooked(flightId: string, seatId: string): boolean {
  const store = getStore();
  const key = getLockKey(flightId, seatId);
  if (store.bookedSeats.has(key)) return true;

  const templates = generateDemoSeatsForFlight(flightId);
  const match = templates.find((s) => s.id === seatId);
  return Boolean(match?.initiallyBooked);
}

/**
 * Atomically verifies that all seats are currently unbooked and locked by `userId`,
 * marks them BOOKED, and releases their locks in one synchronous operation.
 */
export function bookDemoSeatsAtomically(
  flightId: string,
  seatIds: string[],
  userId: string
): { ok: true } | { ok: false; error: 'SEAT_ALREADY_BOOKED' | 'LOCK_EXPIRED' } {
  const store = getStore();
  pruneExpiredLocks(store);

  const templates = generateDemoSeatsForFlight(flightId);
  const templateMap = new Map(templates.map((s) => [s.id, s]));

  for (const seatId of seatIds) {
    const key = getLockKey(flightId, seatId);
    const tpl = templateMap.get(seatId);
    if (!tpl || tpl.initiallyBooked || store.bookedSeats.has(key)) {
      return { ok: false, error: 'SEAT_ALREADY_BOOKED' };
    }
    const lock = store.seatLocks.get(key);
    if (!lock || lock.holderId !== userId) {
      return { ok: false, error: 'LOCK_EXPIRED' };
    }
  }

  for (const seatId of seatIds) {
    const key = getLockKey(flightId, seatId);
    store.bookedSeats.add(key);
    store.seatLocks.delete(key);
  }

  return { ok: true };
}

export function saveDemoBooking(record: DemoBookingRecord): DemoBookingRecord {
  const store = getStore();
  store.bookings.set(record.bookingRef, record);
  return record;
}

export function getDemoBookingByRef(
  bookingRef: string
): DemoBookingRecord | null {
  const store = getStore();
  return store.bookings.get(bookingRef) || null;
}

export const DEMO_BOOKING_COOKIE_NAME = 'aeroflow_demo_booking';

function getDemoCookieSecret(): string {
  return (
    process.env.DEMO_BOOKING_SECRET ||
    process.env.STRIPE_SECRET_KEY ||
    process.env.CLERK_SECRET_KEY ||
    'aeroflow_demo_hmac_fallback_key_v1'
  );
}

/**
 * Signs a DemoBookingRecord with HMAC-SHA256 so it can be persisted in an
 * HttpOnly cookie across Vercel Serverless instances without trusting client edits.
 */
export function signDemoBookingCookie(record: DemoBookingRecord): string {
  const payload = Buffer.from(JSON.stringify(record), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getDemoCookieSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

/**
 * Verifies the HMAC-SHA256 signature and returns whether the cookie signature
 * is authentic alongside the parsed DemoBookingRecord.
 */
export function inspectSignedDemoBookingCookie(
  cookieValue: string | undefined
): { validSignature: boolean; record: DemoBookingRecord | null } {
  if (!cookieValue) return { validSignature: false, record: null };

  const dotIndex = cookieValue.indexOf('.');
  if (dotIndex <= 0) return { validSignature: false, record: null };

  const payload = cookieValue.slice(0, dotIndex);
  const sig = cookieValue.slice(dotIndex + 1);
  if (!payload || !sig) return { validSignature: false, record: null };

  const expectedSig = crypto
    .createHmac('sha256', getDemoCookieSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return { validSignature: false, record: null };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as DemoBookingRecord;
    if (parsed && parsed.status === 'CONFIRMED' && parsed.bookingRef) {
      return { validSignature: true, record: parsed };
    }
    return { validSignature: false, record: null };
  } catch {
    return { validSignature: false, record: null };
  }
}

/**
 * Verifies the HMAC-SHA256 signature and confirms the bookingRef matches `expectedRef`.
 */
export function verifyDemoBookingCookie(
  cookieValue: string | undefined,
  expectedRef: string
): DemoBookingRecord | null {
  if (!cookieValue || !expectedRef) return null;
  const { validSignature, record } = inspectSignedDemoBookingCookie(cookieValue);
  if (!validSignature || !record || record.bookingRef !== expectedRef) {
    return null;
  }
  return record;
}

export function getDemoFlightCabinData(
  flightId: string,
  currentUserId: string
): FlightCabinData | null {
  const def = DEMO_FLIGHT_DEFINITIONS.find((f) => f.id === flightId);
  if (!def) return null;

  const store = getStore();
  pruneExpiredLocks(store);

  const airportMap = new Map(DEMO_AIRPORTS.map((a) => [a.code, a]));
  const origin = airportMap.get(def.originCode) || DEMO_AIRPORTS[0];
  const destination = airportMap.get(def.destinationCode) || DEMO_AIRPORTS[1];
  const layout = getDemoLayoutById(def.layoutId);
  const { departureTime, arrivalTime } = getDemoFlightTimes(def);
  const templates = generateDemoSeatsForFlight(def.id);

  let myHeldSeat: SeatWithState | null = null;

  const seats: SeatWithState[] = templates.map((t) => {
    const key = getLockKey(def.id, t.id);
    const lock = store.seatLocks.get(key);
    const booked = t.initiallyBooked || store.bookedSeats.has(key);

    let visualStatus: SeatWithState['visualStatus'] = 'AVAILABLE';
    let remainingTtl: number | undefined;

    if (booked) {
      visualStatus = 'BOOKED';
    } else if (lock) {
      if (lock.holderId === currentUserId) {
        visualStatus = 'HELD_BY_ME';
        remainingTtl = Math.max(
          1,
          Math.ceil((lock.expiresAt - Date.now()) / 1000)
        );
      } else {
        visualStatus = 'HELD';
      }
    } else if (t.initiallyHeldByOther) {
      visualStatus = 'HELD';
    }

    const seatObj: SeatWithState = {
      id: t.id,
      flightId: t.flightId,
      seatNumber: t.seatNumber,
      class: t.class,
      baggageAllowanceKg: t.baggageAllowanceKg,
      extraBaggagePricePerKg: t.extraBaggagePricePerKg,
      visualStatus,
      remainingTtl,
      row: t.row,
      letter: t.letter,
    };

    if (visualStatus === 'HELD_BY_ME' && !myHeldSeat) {
      myHeldSeat = seatObj;
    }

    return seatObj;
  });

  return {
    flight: {
      id: def.id,
      flightNumber: def.flightNumber,
      departureTime: departureTime.toISOString(),
      arrivalTime: arrivalTime.toISOString(),
      basePrice: def.basePrice,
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
      aircraftModel: layout.aircraftModel,
      totalSeats: seats.length,
    },
    cabins: layout.cabins,
    exitRows: layout.exitRows,
    wingRows: layout.wingRows,
    seats,
    currentUserId,
    myHeldSeat,
  };
}
