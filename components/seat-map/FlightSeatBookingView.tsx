'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  X,
  CreditCard,
  Loader2,
  Lock,
  Check,
  User,
  Radio,
} from 'lucide-react';
import { AircraftFuselage } from './AircraftFuselage';
import { BaggageSelector } from './BaggageSelector';
import { HoldCountdownTimer } from './HoldCountdownTimer';
import type { FlightCabinData, SeatWithState } from '@/app/actions/seat-actions';
import { holdSeatAction, releaseSeatAction } from '@/app/actions/seat-actions';
import { createCheckoutSessionAction } from '@/app/actions/checkout-actions';

interface FlightSeatBookingViewProps {
  initialData: FlightCabinData;
  allFlightsList?: Array<{ id: string; flightNumber: string; route: string }>;
}

export const FlightSeatBookingView: React.FC<FlightSeatBookingViewProps> = ({
  initialData,
  allFlightsList = [],
}) => {
  const router = useRouter();
  const [cabinData, setCabinData] = useState<FlightCabinData>(initialData);
  const [selectedSeat, setSelectedSeat] = useState<SeatWithState | null>(
    initialData.myHeldSeat || null
  );
  const [extraWeightKg, setExtraWeightKg] = useState<number>(0);
  const [passengerName, setPassengerName] = useState<string>('Alex Johnson');
  const [passportNumber, setPassportNumber] = useState<string>('AB9876543');
  const [cabinFilter, setCabinFilter] = useState<'ALL' | 'BUSINESS' | 'ECONOMY'>('ALL');

  // Collision Alert State
  const [collisionAlert, setCollisionAlert] = useState<string | null>(null);

  // Transition & Loading states
  const [isHoldingSeat, startHoldTransition] = useTransition();
  const [isRedirectingToStripe, setIsRedirectingToStripe] = useState<boolean>(false);

  const flight = cabinData.flight;

  // Handle seat click
  const handleSeatClick = (seat: SeatWithState) => {
    setCollisionAlert(null);
    if (selectedSeat?.id === seat.id) return;

    startHoldTransition(async () => {
      const result = await holdSeatAction({
        flightId: flight.id,
        seatId: seat.id,
        previousSeatId: selectedSeat?.id,
      });

      if (!result.success) {
        setCollisionAlert(
          result.message ||
            `Seat ${seat.seatNumber} is currently held by another passenger. Please choose an available seat.`
        );

        setCabinData((prev) => ({
          ...prev,
          seats: prev.seats.map((s) =>
            s.id === seat.id ? { ...s, visualStatus: 'HELD' } : s
          ),
        }));
        return;
      }

      if (result.seat) {
        setSelectedSeat(result.seat);

        setCabinData((prev) => ({
          ...prev,
          seats: prev.seats.map((s) => {
            if (s.id === seat.id) {
              return { ...s, visualStatus: 'HELD_BY_ME', remainingTtl: result.ttl || 600 };
            }
            if (selectedSeat && s.id === selectedSeat.id) {
              return { ...s, visualStatus: 'AVAILABLE', remainingTtl: undefined };
            }
            return s;
          }),
        }));
      }
    });
  };

  // Release current seat hold
  const handleReleaseSeat = async () => {
    if (!selectedSeat) return;
    const seatToRelease = selectedSeat;
    setSelectedSeat(null);

    setCabinData((prev) => ({
      ...prev,
      seats: prev.seats.map((s) =>
        s.id === seatToRelease.id ? { ...s, visualStatus: 'AVAILABLE' } : s
      ),
    }));

    await releaseSeatAction({
      flightId: flight.id,
      seatId: seatToRelease.id,
    });
  };

  // Handle timer expiration
  const handleTimerExpire = () => {
    setCollisionAlert(
      `Your 10-minute hold on seat ${selectedSeat?.seatNumber} has expired. Please reselect.`
    );
    handleReleaseSeat();
  };

  // Handle Stripe Checkout Redirect
  const handleProceedToCheckout = async () => {
    if (!selectedSeat) return;

    setIsRedirectingToStripe(true);
    setCollisionAlert(null);

    try {
      const res = await createCheckoutSessionAction({
        flightId: flight.id,
        seatId: selectedSeat.id,
        extraBaggageKg: extraWeightKg,
        passengerName,
        passportNumber,
      });

      if (res.success && res.url) {
        window.location.href = res.url;
      } else {
        setIsRedirectingToStripe(false);
        setCollisionAlert(
          res.message || 'Checkout failed. Please ensure your seat hold is active.'
        );
      }
    } catch (err: unknown) {
      setIsRedirectingToStripe(false);
      setCollisionAlert('Failed to connect to checkout session. Please try again.');
    }
  };

  const depDate = new Date(flight.departureTime);
  const arrDate = new Date(flight.arrivalTime);
  const durationMs = arrDate.getTime() - depDate.getTime();
  const durationHours = Math.floor(durationMs / (1000 * 60 * 60));
  const durationMins = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));

  const basePriceNum = parseFloat(flight.basePrice);
  const extraRate = selectedSeat ? parseFloat(selectedSeat.extraBaggagePricePerKg) : 15.0;
  const grandTotal = basePriceNum + extraWeightKg * extraRate;

  return (
    <div className="min-h-screen bg-[#15110e] text-[#ece6dc] selection:bg-[#d97a2c]/30">
      {/* Editorial Flight Banner Header */}
      <header className="border-b border-[rgba(236,230,220,0.08)] bg-[#15110e]/90 backdrop-blur-md sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Route in Instrument Serif Italic */}
            <div className="space-y-1">
              <Link
                href="/"
                className="font-mono text-[10px] uppercase tracking-wider text-[#8a8278] hover:text-[#ece6dc] flex items-center gap-1 mb-1 transition-colors"
              >
                ← All Routes & AI Concierge
              </Link>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-full bg-[#262220] text-[#8a8278] border border-[rgba(236,230,220,0.08)]">
                  {flight.flightNumber}
                </span>
                <span className="font-display-italic text-sm text-[#8a8278]">
                  {flight.aircraftModel}
                </span>
              </div>

              <div className="flex items-baseline gap-3">
                <h1 className="font-display-italic text-3xl sm:text-4xl text-[#ece6dc] tracking-tight">
                  {flight.origin.city} to {flight.destination.city}
                </h1>
                <span className="font-mono text-xs text-[#8a8278]">
                  ({flight.origin.code} → {flight.destination.code})
                </span>
              </div>
            </div>

            {/* Flight Timing & Switcher */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-[#8a8278] font-mono">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#8a8278]" />
                <span className="text-[#ece6dc]">
                  {depDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#8a8278]" />
                <span className="text-[#ece6dc]">
                  {depDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  • {durationHours}h {durationMins}m nonstop
                </span>
              </div>

              {allFlightsList.length > 1 && (
                <div className="flex items-center gap-2">
                  <span className="text-[#8a8278]">Flight:</span>
                  <select
                    value={flight.id}
                    onChange={(e) => {
                      router.push(`/flights/${e.target.value}`);
                    }}
                    className="bg-[#1c1815] border border-[rgba(236,230,220,0.10)] rounded-full px-3 py-1 text-xs text-[#ece6dc] focus:outline-none focus:border-[#d97a2c]"
                  >
                    {allFlightsList.map((f) => (
                      <option key={f.id} value={f.id} className="bg-[#1c1815] text-[#ece6dc]">
                        {f.flightNumber} ({f.route})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
        {/* Instant Taken Alert Banner */}
        {collisionAlert && (
          <div className="mb-6 rounded-[10px] bg-[#1c1815] border border-[#d97a2c] p-4 shadow-[0_4px_20px_-8px_rgba(217,122,44,0.4)] flex items-center justify-between gap-3 animate-in fade-in duration-200">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[rgba(217,122,44,0.14)] flex items-center justify-center text-[#d97a2c] shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-display-italic text-base text-[#ece6dc]">
                  Reservation Notice
                </h4>
                <p className="text-xs text-[#8a8278]">{collisionAlert}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCollisionAlert(null)}
              className="p-1.5 rounded-full text-[#8a8278] hover:text-[#ece6dc] hover:bg-[#262220] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Legend Bar in Vinyl Noir Style */}
        <div className="mb-8 rounded-[10px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] p-3.5 flex flex-wrap items-center justify-between gap-4 text-xs shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px]">
          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            {/* Available */}
            <div className="flex items-center gap-2">
              <div className="w-5 h-6 rounded-[3px] border border-[rgba(236,230,220,0.10)] bg-[#1c1815] flex items-center justify-center text-[10px] text-[#ece6dc] font-mono">
                A
              </div>
              <span className="text-[#ece6dc] font-medium">Available</span>
            </div>

            {/* Selected by You */}
            <div className="flex items-center gap-2">
              <div className="w-5 h-6 rounded-[3px] bg-[#ece6dc] text-[#15110e] flex items-center justify-center shadow-sm">
                <Check className="w-3 h-3 stroke-[2.5]" />
              </div>
              <span className="text-[#ece6dc] font-semibold">Selected</span>
            </div>

            {/* Temporarily Held (Redis Lock) */}
            <div className="flex items-center gap-2">
              <div className="w-5 h-6 rounded-[3px] border border-[#d97a2c] bg-[rgba(217,122,44,0.14)] flex items-center justify-center text-[#d97a2c] animate-pulse">
                <Lock className="w-3 h-3" />
              </div>
              <span className="text-[#d97a2c] font-medium">
                Held (Redis 10m TTL)
              </span>
            </div>

            {/* Booked (PostgreSQL) */}
            <div className="flex items-center gap-2">
              <div className="w-5 h-6 rounded-[3px] border border-[rgba(236,230,220,0.04)] bg-[#15110e] flex items-center justify-center text-[#8a8278] opacity-45">
                <User className="w-3 h-3" />
              </div>
              <span className="text-[#8a8278]">Booked (PostgreSQL)</span>
            </div>

            {/* Executive Suite */}
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-[6px] border border-[rgba(236,230,220,0.14)] bg-[#262220] flex items-center justify-center text-[#ece6dc] font-display-italic text-sm">
                S
              </div>
              <span className="text-[#ece6dc]">Suite</span>
            </div>
          </div>

          {/* Cabin View Toggle Filter */}
          <div className="flex items-center gap-1 bg-[#15110e] border border-[rgba(236,230,220,0.08)] rounded-full p-1">
            {(['ALL', 'BUSINESS', 'ECONOMY'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCabinFilter(mode)}
                className={`px-3 py-1 rounded-full text-[11px] transition-colors ${
                  cabinFilter === mode
                    ? 'bg-[#ece6dc] text-[#15110e] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                    : 'text-[#8a8278] hover:text-[#ece6dc]'
                }`}
              >
                {mode === 'ALL'
                  ? 'All Cabins'
                  : mode === 'BUSINESS'
                  ? 'Suites'
                  : 'Main Cabin'}
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Fuselage Seat Map */}
          <div className="lg:col-span-7 xl:col-span-8 overflow-x-auto pb-8">
            <AircraftFuselage
              aircraftModel={flight.aircraftModel}
              seats={cabinData.seats}
              selectedSeatId={selectedSeat?.id || null}
              isHolding={isHoldingSeat}
              onSeatSelect={handleSeatClick}
              filterCabin={cabinFilter}
            />
          </div>

          {/* Right: Sticky Bento Panel */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-36">
            {/* 10-Minute Countdown Timer Widget */}
            {selectedSeat && (
              <HoldCountdownTimer
                initialSeconds={selectedSeat.remainingTtl || 600}
                onExpire={handleTimerExpire}
                onRelease={handleReleaseSeat}
                seatNumber={selectedSeat.seatNumber}
              />
            )}

            {/* Selected Seat Overview Card */}
            <div className="rounded-[10px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] p-5 shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px]">
              <div className="flex items-center justify-between border-b border-[rgba(236,230,220,0.08)] pb-3 mb-4">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#8a8278]">
                  Selected Allocation
                </span>
                {selectedSeat ? (
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-[rgba(217,122,44,0.14)] text-[#d97a2c] border border-[#d97a2c]/30">
                    Redis Hold Active
                  </span>
                ) : (
                  <span className="text-xs text-[#8a8278]">No seat selected</span>
                )}
              </div>

              {selectedSeat ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-mono text-3xl font-medium text-[#ece6dc]">
                        {selectedSeat.seatNumber}
                      </div>
                      <span className="font-display-italic text-base text-[#d97a2c]">
                        {selectedSeat.class} Class
                      </span>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-[#ece6dc] font-medium">
                        {selectedSeat.class === 'BUSINESS'
                          ? 'Lie-Flat Suite'
                          : selectedSeat.row === 15
                          ? 'Exit Row (+Legroom)'
                          : 'Main Cabin'}
                      </div>
                      <span className="font-mono text-[11px] text-[#8a8278]">
                        Row {selectedSeat.row} • {selectedSeat.letter}
                      </span>
                    </div>
                  </div>

                  {/* Passenger Details input */}
                  <div className="pt-3 border-t border-[rgba(236,230,220,0.08)] space-y-2">
                    <label className="font-mono text-[10px] uppercase tracking-widest text-[#8a8278] block">
                      Passenger Credentials
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={passengerName}
                        onChange={(e) => setPassengerName(e.target.value)}
                        placeholder="Full Name"
                        className="bg-[#15110e] border border-[rgba(236,230,220,0.10)] rounded-[6px] px-3 py-2 text-xs text-[#ece6dc] placeholder-[#8a8278] focus:outline-none focus:border-[#d97a2c]"
                      />
                      <input
                        type="text"
                        value={passportNumber}
                        onChange={(e) => setPassportNumber(e.target.value)}
                        placeholder="Passport / ID"
                        className="bg-[#15110e] border border-[rgba(236,230,220,0.10)] rounded-[6px] px-3 py-2 text-xs text-[#ece6dc] placeholder-[#8a8278] focus:outline-none focus:border-[#d97a2c]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center space-y-2 text-[#8a8278]">
                  <p className="font-display-italic text-lg text-[#ece6dc]">
                    Choose a seat from the cabin
                  </p>
                  <p className="text-xs">
                    Seats are locked atomically in Redis for 10 minutes.
                  </p>
                </div>
              )}
            </div>

            {/* Dynamic Baggage Selector */}
            <BaggageSelector
              selectedSeat={selectedSeat}
              baseFlightPrice={flight.basePrice}
              extraWeightKg={extraWeightKg}
              onWeightChange={setExtraWeightKg}
            />

            {/* Checkout Action Button (Vinyl Noir Primary Pill Recipe) */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={!selectedSeat || isRedirectingToStripe || isHoldingSeat}
                onClick={handleProceedToCheckout}
                className={`w-full vn-btn-primary py-3.5 text-center text-sm font-semibold transition-all ${
                  selectedSeat && !isRedirectingToStripe && !isHoldingSeat
                    ? 'cursor-pointer'
                    : 'opacity-45 cursor-not-allowed'
                }`}
              >
                {isRedirectingToStripe ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Redirecting to Stripe...
                  </span>
                ) : isHoldingSeat ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Securing Redis Lock...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {selectedSeat
                        ? `Checkout • $${grandTotal.toFixed(2)}`
                        : 'Select a Seat to Continue'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-[11px] text-[#8a8278] text-center font-mono">
                <ShieldCheck className="w-3.5 h-3.5 text-[#d97a2c]" />
                <span>Idempotent Stripe Webhook • PostgreSQL Transaction</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
