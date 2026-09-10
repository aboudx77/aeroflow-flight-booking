import React from 'react';
import Link from 'next/link';
import { db } from '@/db';
import { flights, seats, airports } from '@/db/schema';
import { eq } from 'drizzle-orm';
import {
  CheckCircle2,
  Plane,
  ShieldCheck,
  Disc3,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

interface BookingSuccessPageProps {
  searchParams: Promise<{
    session_id?: string;
    flight_id?: string;
    seat_id?: string;
    pnr?: string;
    demo?: string;
    extra_baggage?: string;
    passenger?: string;
    total?: string;
  }>;
}

export default async function BookingSuccessPage({
  searchParams,
}: BookingSuccessPageProps) {
  const params = await searchParams;
  const flightId = params.flight_id;
  const seatId = params.seat_id;
  const pnr = params.pnr || '4YPEAW';
  const passengerName = params.passenger || 'Alex Johnson';
  const extraBaggageKg = parseInt(params.extra_baggage || '0', 10);
  const totalPrice = params.total || '380.00';

  let flightRecord = null;
  let seatRecord = null;
  let origin = { code: 'DXB', city: 'Dubai', name: 'Dubai International' };
  let destination = { code: 'NCE', city: 'Nice', name: "Nice Côte d'Azur" };

  if (flightId) {
    const [f] = await db.select().from(flights).where(eq(flights.id, flightId)).limit(1);
    flightRecord = f;
    if (f) {
      const allAirports = await db.select().from(airports);
      const airportMap = new Map(allAirports.map((a) => [a.id, a]));
      if (airportMap.get(f.originId)) origin = airportMap.get(f.originId)!;
      if (airportMap.get(f.destinationId)) destination = airportMap.get(f.destinationId)!;
    }
  }

  if (seatId) {
    const [s] = await db.select().from(seats).where(eq(seats.id, seatId)).limit(1);
    seatRecord = s;
  }

  const seatNumber = seatRecord?.seatNumber || '1A';
  const cabinClass = seatRecord?.class || 'BUSINESS';
  const includedBaggage = seatRecord?.baggageAllowanceKg || 40;
  const totalBaggage = includedBaggage + extraBaggageKg;

  const depDate = flightRecord
    ? new Date(flightRecord.departureTime)
    : new Date(Date.now() + 86400000 * 3);

  return (
    <div className="min-h-screen bg-[#15110e] text-[#ece6dc] flex flex-col items-center justify-center p-4 sm:p-8 select-none">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header Title in Instrument Serif */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)] flex items-center justify-center mx-auto text-[#d97a2c]">
            <CheckCircle2 className="w-6 h-6 text-[#d97a2c]" />
          </div>
          <h1 className="font-display-italic text-4xl sm:text-5xl text-[#ece6dc] tracking-tight">
            Booking Confirmed
          </h1>
          <p className="text-xs sm:text-sm text-[#8a8278]">
            Your seat reservation is confirmed and permanently recorded in PostgreSQL.
          </p>
        </div>

        {/* Vinyl Record Ticket Pass */}
        <div className="relative overflow-hidden rounded-[10px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px]">
          {/* Subtle Amber Top Lip */}
          <div className="h-[2px] bg-[#d97a2c]" />

          <div className="p-6 sm:p-8 space-y-6">
            {/* Top Pass Header */}
            <div className="flex items-center justify-between border-b border-[rgba(236,230,220,0.08)] pb-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)] flex items-center justify-center text-[#d97a2c]">
                  <Disc3 className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-display-italic text-lg text-[#ece6dc]">
                    {flightRecord?.flightNumber || 'AF-201'}
                  </span>
                  <p className="text-[10px] font-mono uppercase tracking-widest text-[#8a8278]">
                    AeroFlow Edition
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[9px] uppercase font-mono tracking-widest text-[#8a8278] block">
                  PNR RECORD
                </span>
                <span className="font-mono text-xl font-bold text-[#d97a2c] tracking-widest">
                  {pnr}
                </span>
              </div>
            </div>

            {/* Flight Route Display */}
            <div className="grid grid-cols-3 items-center text-center py-2">
              <div className="text-left">
                <div className="font-mono text-3xl sm:text-4xl text-[#ece6dc]">
                  {origin.code}
                </div>
                <div className="font-display-italic text-sm text-[#8a8278]">{origin.city}</div>
                <div className="text-[11px] font-mono text-[#8a8278] mt-1">
                  {depDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>

              <div className="flex flex-col items-center justify-center">
                <span className="text-[9px] font-mono text-[#d97a2c] uppercase tracking-widest mb-1">
                  NONSTOP
                </span>
                <div className="w-full flex items-center gap-2">
                  <div className="h-[1px] flex-1 bg-[rgba(236,230,220,0.10)]" />
                  <Plane className="w-3.5 h-3.5 text-[#8a8278] transform rotate-90" />
                  <div className="h-[1px] flex-1 bg-[rgba(236,230,220,0.10)]" />
                </div>
                <span className="text-[10px] font-mono text-[#8a8278] mt-1">
                  {depDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>

              <div className="text-right">
                <div className="font-mono text-3xl sm:text-4xl text-[#ece6dc]">
                  {destination.code}
                </div>
                <div className="font-display-italic text-sm text-[#8a8278]">
                  {destination.city}
                </div>
                <div className="text-[11px] font-mono text-[#8a8278] mt-1">Arrival +6h</div>
              </div>
            </div>

            {/* Ticket Credentials Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[rgba(236,230,220,0.08)] text-xs">
              <div className="p-3 rounded-[6px] bg-[#15110e] border border-[rgba(236,230,220,0.06)]">
                <span className="text-[9px] uppercase font-mono tracking-wider text-[#8a8278] block mb-1">
                  Passenger
                </span>
                <span className="font-medium text-[#ece6dc] block truncate">
                  {passengerName}
                </span>
              </div>

              <div className="p-3 rounded-[6px] bg-[#15110e] border border-[rgba(236,230,220,0.06)]">
                <span className="text-[9px] uppercase font-mono tracking-wider text-[#8a8278] block mb-1">
                  Seat Allocation
                </span>
                <span className="font-mono font-bold text-[#d97a2c] text-base">
                  {seatNumber}
                </span>
                <span className="text-[10px] font-display-italic text-[#8a8278] block">
                  {cabinClass} Class
                </span>
              </div>

              <div className="p-3 rounded-[6px] bg-[#15110e] border border-[rgba(236,230,220,0.06)]">
                <span className="text-[9px] uppercase font-mono tracking-wider text-[#8a8278] block mb-1">
                  Total Luggage
                </span>
                <span className="font-mono text-[#ece6dc] text-sm">
                  {totalBaggage} kg
                </span>
                <span className="text-[10px] text-[#8a8278] block font-mono">
                  {extraBaggageKg > 0 ? `(${includedBaggage}+${extraBaggageKg}k)` : 'Standard'}
                </span>
              </div>

              <div className="p-3 rounded-[6px] bg-[#15110e] border border-[rgba(236,230,220,0.06)]">
                <span className="text-[9px] uppercase font-mono tracking-wider text-[#8a8278] block mb-1">
                  Settled Total
                </span>
                <span className="font-mono font-bold text-[#ece6dc] text-sm">
                  ${totalPrice}
                </span>
                <span className="text-[10px] text-[#d97a2c] block font-mono">
                  Cleared
                </span>
              </div>
            </div>

            {/* Perforated Stub Divider */}
            <div className="relative flex items-center justify-between py-1">
              <div className="w-4 h-4 -ml-8 rounded-full bg-[#15110e] border-r border-[rgba(236,230,220,0.08)]" />
              <div className="flex-1 border-t border-dashed border-[rgba(236,230,220,0.12)] mx-2" />
              <div className="w-4 h-4 -mr-8 rounded-full bg-[#15110e] border-l border-[rgba(236,230,220,0.08)]" />
            </div>

            {/* Barcode / Idempotency note */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2 text-xs text-[#8a8278]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#d97a2c] shrink-0" />
                <span className="font-mono text-[11px]">Seat released from Redis lock & stored in PostgreSQL</span>
              </div>

              {/* Barcode bars */}
              <div className="flex items-center gap-0.5 opacity-60 h-6">
                {Array.from({ length: 28 }).map((_, i) => (
                  <div
                    key={i}
                    className={`bg-[#ece6dc] ${
                      i % 3 === 0 ? 'w-1' : i % 2 === 0 ? 'w-0.5' : 'w-1.5'
                    } h-full`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Return Button matching Vinyl Noir Primary Pill */}
        <div className="text-center pt-2">
          <Link
            href="/"
            className="vn-btn-primary px-8 py-3 text-sm"
          >
            Return to Flight Engine
          </Link>
        </div>
      </div>
    </div>
  );
}
