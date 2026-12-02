'use server';

import { cookies, headers } from 'next/headers';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';
import { db, dbPool } from '@/db';
import { flights, seats, airports } from '@/db/schema';
import { eq, and, inArray, ne } from 'drizzle-orm';
import { getEffectiveUserId } from './seat-actions';
import { getSeatLockHolder } from '@/lib/seat-lock';
import {
  isDatabaseConfigured,
  isDemoMode,
  isRedisConfigured,
  isStripeConfigured,
} from '@/lib/runtime-mode';
import {
  DEMO_AIRPORTS,
  DEMO_FLIGHT_DEFINITIONS,
  generateDemoSeatsForFlight,
  getDemoFlightTimes,
  isDemoFlightId,
} from '@/lib/demo-data';
import {
  DEMO_BOOKING_COOKIE_NAME,
  bookDemoSeatsAtomically,
  saveDemoBooking,
  signDemoBookingCookie,
} from '@/lib/demo-store';
import { calculateBookingPricing, getSeatFare } from '@/lib/pricing';

export interface CheckoutResult {
  success: boolean;
  url?: string;
  error?: string;
  message?: string;
}

const checkoutInputSchema = z.object({
  flightId: z.string().trim().min(1, 'Flight ID is required.'),
  seatIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one seat before checkout.')
    .max(4, 'Up to 4 seats can be booked per checkout.'),
  extraBaggageKg: z
    .number()
    .int()
    .min(0, 'Extra baggage cannot be negative.')
    .max(40, 'Extra baggage cannot exceed 40 kg.'),
  passengerName: z
    .string()
    .trim()
    .min(3, 'Full name must be at least 3 characters.')
    .max(100, 'Full name cannot exceed 100 characters.'),
  passportNumber: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9]{6,20}$/,
      'Passport or National ID must be 6–20 alphanumeric characters.'
    ),
  email: z.string().trim().email('A valid email address is required.'),
  phone: z
    .string()
    .trim()
    .regex(
      /^\+?[0-9\s\-()]{7,20}$/,
      'A valid mobile phone number is required.'
    ),
});

export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

function generatePnr(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let pnr = '';
  for (let i = 0; i < 6; i++) {
    pnr += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pnr;
}

export async function createCheckoutSessionAction(
  rawInput: CheckoutInput
): Promise<CheckoutResult> {
  // 1. Strict server-side Zod validation (rejects empty/spoofed fields)
  const parsed = checkoutInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: 'VALIDATION_ERROR',
      message:
        parsed.error.issues[0]?.message ||
        'Please complete all required passenger details.',
    };
  }

  const {
    flightId,
    extraBaggageKg,
    passengerName,
    passportNumber,
    email,
    phone,
  } = parsed.data;
  const uniqueSeatIds = Array.from(new Set(parsed.data.seatIds));
  const normalizedPassport = passportNumber.toUpperCase();

  const userId = await getEffectiveUserId(true);

  const useDemoCheckout =
    isDemoFlightId(flightId) ||
    isDemoMode() ||
    !isDatabaseConfigured() ||
    !isRedisConfigured();

  // =========================================================================
  // DEMO MODE PATH (In-Memory Atomic Store, Explicit ?ref= Confirmation)
  // =========================================================================
  if (useDemoCheckout) {
    const flightDef = DEMO_FLIGHT_DEFINITIONS.find((f) => f.id === flightId);
    if (!flightDef) {
      return {
        success: false,
        error: 'FLIGHT_NOT_FOUND',
        message: 'Flight details could not be found.',
      };
    }

    const demoSeats = generateDemoSeatsForFlight(flightId);
    const seatMap = new Map(demoSeats.map((s) => [s.id, s]));
    const selectedTemplates = uniqueSeatIds
      .map((id) => seatMap.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    if (selectedTemplates.length !== uniqueSeatIds.length) {
      return {
        success: false,
        error: 'SEAT_NOT_FOUND',
        message: 'One or more selected seats do not exist on this flight.',
      };
    }

    const atomicResult = bookDemoSeatsAtomically(
      flightId,
      uniqueSeatIds,
      userId
    );
    if (!atomicResult.ok) {
      return {
        success: false,
        error: atomicResult.error,
        message:
          atomicResult.error === 'SEAT_ALREADY_BOOKED'
            ? 'One of your selected seats was already booked. Please select another seat.'
            : 'Your 10-minute seat hold has expired or belongs to another session. Please reselect your seat.',
      };
    }

    const pricing = calculateBookingPricing({
      baseEconomyPrice: flightDef.basePrice,
      selectedSeats: selectedTemplates,
      passengerCount: selectedTemplates.length,
      extraBaggageKg,
    });

    const airportMap = new Map(DEMO_AIRPORTS.map((a) => [a.code, a]));
    const origin = airportMap.get(flightDef.originCode) || DEMO_AIRPORTS[0];
    const destination =
      airportMap.get(flightDef.destinationCode) || DEMO_AIRPORTS[1];
    const { departureTime, arrivalTime } = getDemoFlightTimes(flightDef);

    const pnr = generatePnr();
    const bookingRef = `AF-${pnr}`;

    const bookingRecord = saveDemoBooking({
      bookingRef,
      pnr,
      flightId: flightDef.id,
      flightNumber: flightDef.flightNumber,
      originCode: origin.code,
      originCity: origin.city,
      destinationCode: destination.code,
      destinationCity: destination.city,
      departureTime: departureTime.toISOString(),
      arrivalTime: arrivalTime.toISOString(),
      seatIds: selectedTemplates.map((s) => s.id),
      seatNumbers: selectedTemplates.map((s) => s.seatNumber),
      cabinClass: pricing.cabinClass,
      includedBaggageKg: pricing.includedBaggageKg,
      extraBaggageKg,
      extraBaggageRate: pricing.extraBaggageRate.toFixed(2),
      netAirfare: pricing.netAirfare.toFixed(2),
      taxesAndFees: pricing.taxesAndFees.toFixed(2),
      extraBaggageTotal: pricing.extraBaggageTotal.toFixed(2),
      passengerName,
      passportNumber: normalizedPassport,
      email,
      phone,
      passengerCount: selectedTemplates.length,
      totalPrice: pricing.grandTotal.toFixed(2),
      userId,
      createdAt: new Date().toISOString(),
      status: 'CONFIRMED',
    });

    try {
      const cookieStore = await cookies();
      cookieStore.set(
        DEMO_BOOKING_COOKIE_NAME,
        signDemoBookingCookie(bookingRecord),
        {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24,
        }
      );
    } catch {
      // Ignore cookie write failure if response headers are unavailable
    }

    return {
      success: true,
      url: `/booking/success?ref=${encodeURIComponent(bookingRef)}`,
    };
  }

  // =========================================================================
  // PRODUCTION PATH (Redis Lock + Atomic PostgreSQL Check + Stripe Checkout)
  // =========================================================================
  if (!isStripeConfigured()) {
    return {
      success: false,
      error: 'PAYMENT_UNAVAILABLE',
      message: 'Payment gateway is not configured in this environment.',
    };
  }

  // 2. Verify Redis lock ownership for every selected seat
  for (const seatId of uniqueSeatIds) {
    const currentHolder = await getSeatLockHolder(flightId, seatId);
    if (currentHolder !== userId) {
      return {
        success: false,
        error: 'LOCK_EXPIRED',
        message:
          'Your 10-minute seat hold has expired or was not found. Please reselect your seats.',
      };
    }
  }

  // 3. Fetch flight & seats from PostgreSQL
  const [flightRecord] = await db
    .select()
    .from(flights)
    .where(eq(flights.id, flightId))
    .limit(1);

  if (!flightRecord) {
    return {
      success: false,
      error: 'FLIGHT_NOT_FOUND',
      message: 'Flight details could not be found.',
    };
  }

  // Atomic check inside PostgreSQL transaction to prevent double-booking
  let lockedDbSeats: Array<typeof seats.$inferSelect> = [];
  try {
    lockedDbSeats = await dbPool.transaction(async (tx) => {
      const updated = await tx
        .update(seats)
        .set({ status: 'LOCKED' })
        .where(
          and(
            eq(seats.flightId, flightId),
            inArray(seats.id, uniqueSeatIds),
            ne(seats.status, 'BOOKED')
          )
        )
        .returning();

      if (updated.length !== uniqueSeatIds.length) {
        throw new Error('SEAT_ALREADY_BOOKED');
      }
      return updated;
    });
  } catch (err: unknown) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'SEAT_ALREADY_BOOKED') {
      return {
        success: false,
        error: 'SEAT_ALREADY_BOOKED',
        message:
          'One or more selected seats have already been booked. Please select available seats.',
      };
    }
    return {
      success: false,
      error: 'DB_ERROR',
      message: 'Could not verify seat availability. Please try again.',
    };
  }

  const allAirports = await db.select().from(airports);
  const airportMap = new Map(allAirports.map((a) => [a.id, a]));
  const origin = airportMap.get(flightRecord.originId);
  const destination = airportMap.get(flightRecord.destinationId);

  const primarySeat = lockedDbSeats[0];
  const basePriceNum = Number(flightRecord.basePrice);
  const pricing = calculateBookingPricing({
    baseEconomyPrice: basePriceNum,
    selectedSeats: lockedDbSeats,
    passengerCount: lockedDbSeats.length,
    extraBaggageKg,
  });

  const headersList = await headers();
  const host = headersList.get('host') || 'localhost:3000';
  const protocol =
    headersList.get('x-forwarded-proto') ||
    (host.includes('localhost') ? 'http' : 'https');
  const baseUrl = `${protocol}://${host}`;

  try {
    const seatLabels = lockedDbSeats.map((s) => s.seatNumber).join(', ');
    const businessSeats = lockedDbSeats.filter((s) => s.class === 'BUSINESS');
    const economySeats = lockedDbSeats.filter((s) => s.class === 'ECONOMY');
    const lineItems: Array<{
      price_data: {
        currency: string;
        product_data: { name: string; description?: string };
        unit_amount: number;
      };
      quantity: number;
    }> = [];

    if (businessSeats.length > 0) {
      lineItems.push({
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Flight ${flightRecord.flightNumber} (${origin?.code || 'ORIGIN'} → ${destination?.code || 'DEST'}) — Business`,
            description: `Seats ${businessSeats.map((s) => s.seatNumber).join(', ')} • BUSINESS Class • Taxes included`,
          },
          unit_amount: Math.round(getSeatFare(basePriceNum, 'BUSINESS') * 100),
        },
        quantity: businessSeats.length,
      });
    }

    if (economySeats.length > 0) {
      lineItems.push({
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Flight ${flightRecord.flightNumber} (${origin?.code || 'ORIGIN'} → ${destination?.code || 'DEST'}) — Economy`,
            description: `Seats ${economySeats.map((s) => s.seatNumber).join(', ')} • ECONOMY Class • Taxes included`,
          },
          unit_amount: Math.round(getSeatFare(basePriceNum, 'ECONOMY') * 100),
        },
        quantity: economySeats.length,
      });
    }

    if (extraBaggageKg > 0) {
      lineItems.push({
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Additional Checked Baggage (+${extraBaggageKg} kg)`,
            description: `Rate: $${pricing.extraBaggageRate.toFixed(2)}/kg`,
          },
          unit_amount: Math.round(pricing.extraBaggageTotal * 100),
        },
        quantity: 1,
      });
    }

    const passengersPayload = lockedDbSeats.map((s) => ({
      fullName: passengerName,
      passportNumber: normalizedPassport,
      selectedSeatId: s.id,
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      customer_email: email,
      metadata: {
        flightId: flightRecord.id,
        selectedSeatId: primarySeat.id,
        seatId: primarySeat.id,
        seatNumber: seatLabels,
        userId,
        passengerName,
        passportNumber: normalizedPassport,
        email,
        phone,
        extraBaggageKg: String(extraBaggageKg),
        totalPrice: pricing.grandTotal.toFixed(2),
        passengers: JSON.stringify(passengersPayload),
      },
      success_url: `${baseUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/flights/${flightRecord.id}?passengers=${lockedDbSeats.length}&canceled=true`,
    });

    if (session.url) {
      return {
        success: true,
        url: session.url,
      };
    }

    // Revert LOCKED status if Stripe returned no redirect URL
    await db
      .update(seats)
      .set({ status: 'AVAILABLE' })
      .where(
        and(
          eq(seats.flightId, flightId),
          inArray(seats.id, uniqueSeatIds),
          ne(seats.status, 'BOOKED')
        )
      );

    return {
      success: false,
      error: 'SESSION_FAILED',
      message: 'Could not generate Stripe checkout session.',
    };
  } catch (stripeError: unknown) {
    console.error(
      '❌ [Stripe Checkout] Session creation failed:',
      stripeError instanceof Error ? stripeError.message : stripeError
    );

    // Revert LOCKED status safely; NEVER convert a failed payment into a free booking
    try {
      await db
        .update(seats)
        .set({ status: 'AVAILABLE' })
        .where(
          and(
            eq(seats.flightId, flightId),
            inArray(seats.id, uniqueSeatIds),
            ne(seats.status, 'BOOKED')
          )
        );
    } catch {
      // Ignore cleanup failure
    }

    return {
      success: false,
      error: 'STRIPE_CHECKOUT_FAILED',
      message:
        'Payment session could not be created. Your seats were not charged — please try again.',
    };
  }
}
