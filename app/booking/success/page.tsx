import React from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import {
  CheckCircle2,
  Plane,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import { db } from '@/db';
import {
  flights,
  seats,
  airports,
  bookings,
  passengers,
} from '@/db/schema';
import { eq } from 'drizzle-orm';
import { stripe } from '@/lib/stripe';
import {
  DEMO_BOOKING_COOKIE_NAME,
  getDemoBookingByRef,
  inspectSignedDemoBookingCookie,
} from '@/lib/demo-store';
import {
  isDatabaseConfigured,
  isStripeConfigured,
} from '@/lib/runtime-mode';
import { getEffectiveUserId } from '@/app/actions/seat-actions';
import { resolveBookingBaggagePolicy } from '@/lib/pricing';
import { PrintBoardingPassButton } from '@/components/booking/PrintBoardingPassButton';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Booking Confirmation | AeroFlow',
  description:
    'Verified AeroFlow boarding pass, PNR record, seat allocation, and itemized fare receipt.',
  openGraph: {
    title: 'Booking Confirmation | AeroFlow',
    description:
      'Verified AeroFlow boarding pass, PNR record, and itemized fare receipt.',
    images: ['/hero-aeroflow.jpg'],
  },
};

interface BookingSuccessPageProps {
  searchParams: Promise<{
    ref?: string;
    session_id?: string;
  }>;
}

interface VerifiedConfirmation {
  isDemo: boolean;
  pnr: string;
  bookingRef: string;
  flightNumber: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  seatNumbers: string[];
  cabinClass: 'BUSINESS' | 'ECONOMY';
  includedBaggageKg: number;
  extraBaggageKg: number;
  netAirfare: string;
  taxesAndFees: string;
  extraBaggageTotal: string;
  totalPrice: string;
  passengerName: string;
  passportNumber: string;
  email?: string;
  phone?: string;
}

async function resolveVerifiedBooking(
  bookingRef?: string,
  sessionId?: string
): Promise<VerifiedConfirmation | null> {
  // 1. Demo Mode lookup via server-side memory store (bound to session userId)
  // and HMAC-SHA256 HttpOnly cookie (never trusts URL price/passenger params).
  if (bookingRef) {
    const cleanRef = bookingRef.trim();
    let demoBooking = null;

    try {
      const cookieStore = await cookies();
      const signedCookie = cookieStore.get(DEMO_BOOKING_COOKIE_NAME)?.value;

      if (signedCookie) {
        const inspected = inspectSignedDemoBookingCookie(signedCookie);
        if (!inspected.validSignature) {
          // Reject immediately on tampered HMAC signature even if ref exists in memory
          return null;
        }
        if (inspected.record?.bookingRef === cleanRef) {
          demoBooking = inspected.record;
        }
      }

      if (!demoBooking) {
        const memoryRecord = getDemoBookingByRef(cleanRef);
        if (memoryRecord) {
          const currentUserId = await getEffectiveUserId(false);
          if (memoryRecord.userId === currentUserId) {
            demoBooking = memoryRecord;
          }
        }
      }
    } catch {
      demoBooking = null;
    }

    if (!demoBooking) return null;

    return {
      isDemo: true,
      pnr: demoBooking.pnr,
      bookingRef: demoBooking.bookingRef,
      flightNumber: demoBooking.flightNumber,
      originCode: demoBooking.originCode,
      originCity: demoBooking.originCity,
      destinationCode: demoBooking.destinationCode,
      destinationCity: demoBooking.destinationCity,
      departureTime: demoBooking.departureTime,
      arrivalTime: demoBooking.arrivalTime,
      seatNumbers: demoBooking.seatNumbers,
      cabinClass: demoBooking.cabinClass,
      includedBaggageKg: demoBooking.includedBaggageKg,
      extraBaggageKg: demoBooking.extraBaggageKg,
      netAirfare: demoBooking.netAirfare,
      taxesAndFees: demoBooking.taxesAndFees,
      extraBaggageTotal: demoBooking.extraBaggageTotal,
      totalPrice: demoBooking.totalPrice,
      passengerName: demoBooking.passengerName,
      passportNumber: demoBooking.passportNumber,
      email: demoBooking.email,
      phone: demoBooking.phone,
    };
  }

  // 2. Production Mode lookup via Stripe session verification + PostgreSQL
  if (sessionId && isStripeConfigured() && isDatabaseConfigured()) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId.trim());
      if (session.payment_status !== 'paid') {
        return null;
      }

      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id || session.id;

      const [bookingRecord] = await db
        .select()
        .from(bookings)
        .where(eq(bookings.stripePaymentIntentId, paymentIntentId))
        .limit(1);

      if (!bookingRecord) {
        return null;
      }

      const [flightRecord] = await db
        .select()
        .from(flights)
        .where(eq(flights.id, bookingRecord.flightId))
        .limit(1);

      if (!flightRecord) {
        return null;
      }

      const [allAirports, bookingPassengers] = await Promise.all([
        db.select().from(airports),
        db
          .select()
          .from(passengers)
          .where(eq(passengers.bookingId, bookingRecord.id)),
      ]);

      const airportMap = new Map(allAirports.map((a) => [a.id, a]));
      const origin = airportMap.get(flightRecord.originId);
      const destination = airportMap.get(flightRecord.destinationId);

      const seatRecords = await Promise.all(
        bookingPassengers.map((p) =>
          db
            .select()
            .from(seats)
            .where(eq(seats.id, p.selectedSeatId))
            .limit(1)
            .then((rows) => rows[0])
        )
      );

      const validSeats = seatRecords.filter(
        (s): s is NonNullable<typeof s> => Boolean(s)
      );
      const baggagePolicy = resolveBookingBaggagePolicy(validSeats);
      const extraBaggageKg = parseInt(
        session.metadata?.extraBaggageKg || '0',
        10
      );
      const extraBaggageTotal =
        Math.round(extraBaggageKg * baggagePolicy.extraBaggageRate * 100) / 100;
      const totalSettled = Number(bookingRecord.totalPrice);
      const baseTotal = Math.max(0, totalSettled - extraBaggageTotal);
      const netAirfare = Math.round(baseTotal * 0.88 * 100) / 100;
      const taxesAndFees = Math.round((baseTotal - netAirfare) * 100) / 100;

      return {
        isDemo: false,
        pnr: bookingRecord.pnr,
        bookingRef: bookingRecord.pnr,
        flightNumber: flightRecord.flightNumber,
        originCode: origin?.code || 'ORIGIN',
        originCity: origin?.city || 'Origin',
        destinationCode: destination?.code || 'DEST',
        destinationCity: destination?.city || 'Destination',
        departureTime: flightRecord.departureTime.toISOString(),
        arrivalTime: flightRecord.arrivalTime.toISOString(),
        seatNumbers: validSeats.map((s) => s.seatNumber),
        cabinClass: baggagePolicy.cabinClass,
        includedBaggageKg: baggagePolicy.includedBaggageKg,
        extraBaggageKg,
        netAirfare: netAirfare.toFixed(2),
        taxesAndFees: taxesAndFees.toFixed(2),
        extraBaggageTotal: extraBaggageTotal.toFixed(2),
        totalPrice: totalSettled.toFixed(2),
        passengerName:
          bookingPassengers[0]?.fullName ||
          session.metadata?.passengerName ||
          'Verified Passenger',
        passportNumber:
          bookingPassengers[0]?.passportNumber ||
          session.metadata?.passportNumber ||
          '',
        email: session.metadata?.email,
        phone: session.metadata?.phone,
      };
    } catch (err: unknown) {
      console.error(
        '❌ [Booking Success] Failed to verify Stripe session:',
        err instanceof Error ? err.message : err
      );
      return null;
    }
  }

  return null;
}

export default async function BookingSuccessPage({
  searchParams,
}: BookingSuccessPageProps) {
  const params = await searchParams;
  const confirmation = await resolveVerifiedBooking(
    params.ref,
    params.session_id
  );

  if (!confirmation) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-[#F4F3EF] text-[#0F1A2E] flex items-center justify-center p-4 sm:p-8">
        <div className="ae-card max-w-lg w-full p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#E84D22]/12 text-[#E84D22] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E84D22]">
              Verification Required
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1A2E]">
              Booking Not Found
            </h1>
            <p className="text-sm text-[#4B5565] leading-relaxed">
              We could not verify a confirmed reservation for this reference. Please complete checkout from an active flight or return to search.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/" className="ae-btn-primary gap-2 text-sm px-6 py-3">
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Flight Search</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const depDate = new Date(confirmation.departureTime);
  const arrDate = new Date(confirmation.arrivalTime);
  const totalBaggage =
    confirmation.includedBaggageKg + confirmation.extraBaggageKg;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F4F3EF] text-[#0F1A2E] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl space-y-6">
        {/* Demo Charge Disclaimer */}
        {confirmation.isDemo && (
          <div className="ae-no-print print:hidden rounded-xl bg-[#0F1A2E] text-white px-4 py-3 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#E84D22] shrink-0" />
              <span className="font-mono font-semibold uppercase tracking-wider">
                Interactive Demo Mode — No Real Charge
              </span>
            </div>
            <span className="font-mono text-[#D8E0EE]">
              Ref: {confirmation.bookingRef}
            </span>
          </div>
        )}

        {/* Confirmation Header */}
        <div className="ae-no-print print:hidden text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[#E84D22] text-white flex items-center justify-center mx-auto shadow-xs">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F1A2E]">
            Booking Confirmed
          </h1>
          <p className="text-sm text-[#4B5565]">
            {confirmation.isDemo
              ? 'Your demo reservation is recorded in the server memory store and seats are marked booked.'
              : 'Your payment is verified and your seats are permanently recorded.'}
          </p>
        </div>

        {/* Aviation Editorial Boarding Pass Card */}
        <section className="ae-card ae-boarding-pass overflow-hidden">
          {/* Top Navy Header Strip */}
          <div className="bg-[#0F1A2E] text-white px-6 py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">
                <Plane className="w-4 h-4 text-[#E84D22] -rotate-45" />
              </div>
              <div>
                <span className="font-mono text-base font-bold block leading-tight">
                  {confirmation.flightNumber}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#B8C2D4]">
                  AeroFlow Direct Carrier
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#B8C2D4] block">
                PNR Record
              </span>
              <span className="font-mono text-xl font-bold text-[#E84D22] tracking-widest">
                {confirmation.pnr}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Route Timeline */}
            <div className="grid grid-cols-3 items-center text-center">
              <div className="text-left">
                <div className="font-mono text-3xl sm:text-4xl font-bold text-[#0F1A2E]">
                  {confirmation.originCode}
                </div>
                <div className="text-xs font-medium text-[#4B5565]">
                  {confirmation.originCity}
                </div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#0F1A2E] mt-1">
                  {depDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'UTC',
                  })}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center px-2">
                <span className="font-mono text-[10px] font-semibold text-[#E84D22] uppercase tracking-wider mb-1">
                  Nonstop
                </span>
                <div className="w-full h-px bg-[#0F1A2E]/20 relative my-1">
                  <Plane className="w-3.5 h-3.5 text-[#0F1A2E] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 bg-white px-0.5" />
                </div>
                <span className="font-mono text-[11px] text-[#4B5565] mt-1">
                  {depDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    timeZone: 'UTC',
                  })}
                </span>
              </div>

              <div className="text-right">
                <div className="font-mono text-3xl sm:text-4xl font-bold text-[#0F1A2E]">
                  {confirmation.destinationCode}
                </div>
                <div className="text-xs font-medium text-[#4B5565]">
                  {confirmation.destinationCity}
                </div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[#0F1A2E] mt-1">
                  {arrDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'UTC',
                  })}
                </div>
              </div>
            </div>

            {/* Passenger & Seat Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#0F1A2E]/10 text-xs">
              <div className="p-3.5 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#4B5565] block mb-1">
                  Primary Passenger
                </span>
                <span className="font-bold text-sm text-[#0F1A2E] block truncate">
                  {confirmation.passengerName}
                </span>
                <span className="font-mono text-[11px] text-[#4B5565] block mt-0.5">
                  ID: {confirmation.passportNumber}
                </span>
                {confirmation.email && (
                  <span className="text-[11px] text-[#4B5565] block truncate mt-0.5">
                    {confirmation.email}
                  </span>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#4B5565] block mb-1">
                  Reserved Seats ({confirmation.seatNumbers.length})
                </span>
                <span className="font-mono font-bold text-[#E84D22] text-base block">
                  {confirmation.seatNumbers.join(', ')}
                </span>
                <span className="font-mono text-[11px] text-[#4B5565] block mt-0.5">
                  {confirmation.cabinClass} Class
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#4B5565] block mb-1">
                  Baggage Allowance
                </span>
                <span className="font-mono font-bold text-[#0F1A2E] text-base block tabular-nums">
                  {totalBaggage} kg
                </span>
                <span className="font-mono text-[11px] text-[#4B5565] block mt-0.5 tabular-nums">
                  {confirmation.extraBaggageKg > 0
                    ? `${confirmation.includedBaggageKg}kg + ${confirmation.extraBaggageKg}kg extra`
                    : 'Included standard'}
                </span>
              </div>
            </div>

            {/* Itemized Price Summary */}
            <div className="rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between text-[#4B5565]">
                <span>
                  Airfare ({confirmation.seatNumbers.length}{' '}
                  {confirmation.seatNumbers.length === 1 ? 'seat' : 'seats'})
                </span>
                <span className="font-mono tabular-nums text-[#0F1A2E] font-medium">
                  ${confirmation.netAirfare}
                </span>
              </div>
              <div className="flex justify-between text-[#4B5565]">
                <span>Airport &amp; Carrier Taxes</span>
                <span className="font-mono tabular-nums text-[#0F1A2E] font-medium">
                  ${confirmation.taxesAndFees}
                </span>
              </div>
              {confirmation.extraBaggageKg > 0 && (
                <div className="flex justify-between text-[#4B5565]">
                  <span>
                    Additional Checked Baggage (+{confirmation.extraBaggageKg} kg)
                  </span>
                  <span className="font-mono tabular-nums text-[#0F1A2E] font-medium">
                    ${confirmation.extraBaggageTotal}
                  </span>
                </div>
              )}
              <div className="border-t border-[#0F1A2E]/12 pt-2.5 flex items-baseline justify-between">
                <span className="font-bold text-sm text-[#0F1A2E]">
                  Settled Total (USD)
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-[#0F1A2E]">
                  ${confirmation.totalPrice}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 text-xs text-[#4B5565] border-t border-[#0F1A2E]/10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E84D22] shrink-0" />
                <span className="font-mono text-[11px]">
                  Verified server-side pricing &amp; seat allocation
                </span>
              </div>
              {confirmation.phone && (
                <span className="font-mono text-[11px] hidden sm:inline">
                  {confirmation.phone}
                </span>
              )}
            </div>
          </div>
        </section>

        <div className="ae-no-print print:hidden flex flex-wrap items-center justify-center gap-3 pt-2">
          <PrintBoardingPassButton />
          <Link href="/" className="ae-btn-primary min-h-[44px] px-8 py-3 text-sm gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Flight Search</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
