'use client';

import React, {
  Suspense,
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { z } from 'zod';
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
} from 'lucide-react';
import { AircraftFuselage } from './AircraftFuselage';
import { BaggageSelector } from './BaggageSelector';
import { HoldCountdownTimer } from './HoldCountdownTimer';
import type { FlightCabinData, SeatWithState } from '@/app/actions/seat-actions';
import { holdSeatAction, releaseSeatAction } from '@/app/actions/seat-actions';
import { createCheckoutSessionAction } from '@/app/actions/checkout-actions';
import { calculateBookingPricing, getSeatFare } from '@/lib/pricing';

interface FlightSeatBookingViewProps {
  initialData: FlightCabinData;
  allFlightsList?: Array<{ id: string; flightNumber: string; route: string }>;
}

interface BookingDraft {
  fullName: string;
  passportNumber: string;
  email: string;
  phone: string;
  extraWeightKg: number;
  cabinFilter: 'ALL' | 'BUSINESS' | 'ECONOMY';
}

const DEFAULT_DRAFT: BookingDraft = {
  fullName: '',
  passportNumber: '',
  email: '',
  phone: '',
  extraWeightKg: 0,
  cabinFilter: 'ALL',
};

const DEFAULT_DRAFT_JSON = JSON.stringify(DEFAULT_DRAFT);

const passengerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, 'Enter full name as shown on passport (min 3 characters).')
    .max(100, 'Full name cannot exceed 100 characters.'),
  passportNumber: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z0-9]{6,20}$/,
      'Passport or National ID must be 6–20 letters/numbers.'
    ),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address for booking confirmation.'),
  phone: z
    .string()
    .trim()
    .regex(
      /^\+?[0-9\s\-()]{7,20}$/,
      'Enter a valid mobile phone number (7–20 digits).'
    ),
});

type PassengerFieldErrors = Partial<
  Record<'fullName' | 'passportNumber' | 'email' | 'phone', string>
>;

const draftListeners = new Set<() => void>();

function subscribeDraft(callback: () => void) {
  draftListeners.add(callback);
  return () => {
    draftListeners.delete(callback);
  };
}

function getDraftSnapshot(storageKey: string): string {
  if (typeof window === 'undefined') return DEFAULT_DRAFT_JSON;
  try {
    return window.sessionStorage.getItem(storageKey) || DEFAULT_DRAFT_JSON;
  } catch {
    return DEFAULT_DRAFT_JSON;
  }
}

function writeDraftSnapshot(storageKey: string, next: BookingDraft) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  draftListeners.forEach((listener) => listener());
}

const FlightSeatBookingViewInner: React.FC<FlightSeatBookingViewProps> = ({
  initialData,
  allFlightsList = [],
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();

  const passengerCount = useMemo(() => {
    const raw = parseInt(searchParams.get('passengers') || '1', 10);
    if (Number.isNaN(raw)) return 1;
    return Math.min(4, Math.max(1, raw));
  }, [searchParams]);

  const [cabinData, setCabinData] = useState<FlightCabinData>(initialData);
  const [selectedSeats, setSelectedSeats] = useState<SeatWithState[]>(() => {
    const heldByMe = initialData.seats.filter(
      (s) => s.visualStatus === 'HELD_BY_ME'
    );
    if (heldByMe.length > 0) return heldByMe;
    return initialData.myHeldSeat ? [initialData.myHeldSeat] : [];
  });

  const draftKey = `aeroflow_booking_draft_${initialData.flight.id}`;
  const rawDraft = useSyncExternalStore(
    subscribeDraft,
    () => getDraftSnapshot(draftKey),
    () => DEFAULT_DRAFT_JSON
  );

  const draft: BookingDraft = useMemo(() => {
    try {
      return { ...DEFAULT_DRAFT, ...JSON.parse(rawDraft) };
    } catch {
      return DEFAULT_DRAFT;
    }
  }, [rawDraft]);

  const updateDraft = useCallback(
    (patch: Partial<BookingDraft>) => {
      writeDraftSnapshot(draftKey, { ...draft, ...patch });
    },
    [draftKey, draft]
  );

  const [fieldErrors, setFieldErrors] = useState<PassengerFieldErrors>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState<boolean>(false);
  const [collisionAlert, setCollisionAlert] = useState<string | null>(null);
  const [isHoldingSeat, startHoldTransition] = useTransition();
  const [isRedirectingToStripe, setIsRedirectingToStripe] =
    useState<boolean>(false);
  const submitLockRef = useRef<boolean>(false);
  const seatActionLockRef = useRef<boolean>(false);
  const lastSeatActionAtRef = useRef<number>(0);

  const flight = cabinData.flight;

  const selectedSeatIds = useMemo(
    () => new Set(selectedSeats.map((s) => s.id)),
    [selectedSeats]
  );

  const validateFields = useCallback(
    (candidate: BookingDraft): PassengerFieldErrors => {
      const parsed = passengerSchema.safeParse({
        fullName: candidate.fullName,
        passportNumber: candidate.passportNumber,
        email: candidate.email,
        phone: candidate.phone,
      });

      if (parsed.success) return {};

      const errors: PassengerFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof PassengerFieldErrors;
        if (key && !errors[key]) {
          errors[key] = issue.message;
        }
      }
      return errors;
    },
    []
  );

  const handleFieldChange = (
    field: 'fullName' | 'passportNumber' | 'email' | 'phone',
    value: string
  ) => {
    const nextDraft = { ...draft, [field]: value };
    updateDraft({ [field]: value });
    if (hasAttemptedSubmit) {
      setFieldErrors(validateFields(nextDraft));
    }
  };

  // Handle seat click (supports 1 or multiple passengers)
  const handleSeatClick = (seat: SeatWithState) => {
    const now = Date.now();
    if (
      seatActionLockRef.current ||
      isHoldingSeat ||
      now - lastSeatActionAtRef.current < 350
    ) {
      return;
    }
    lastSeatActionAtRef.current = now;
    setCollisionAlert(null);

    const alreadySelected = selectedSeats.some((s) => s.id === seat.id);
    if (alreadySelected) {
      // Toggle off: release this seat
      seatActionLockRef.current = true;
      setSelectedSeats((prev) => prev.filter((s) => s.id !== seat.id));
      setCabinData((prev) => ({
        ...prev,
        seats: prev.seats.map((s) =>
          s.id === seat.id
            ? { ...s, visualStatus: 'AVAILABLE', remainingTtl: undefined }
            : s
        ),
      }));
      startHoldTransition(async () => {
        try {
          await releaseSeatAction({ flightId: flight.id, seatId: seat.id });
        } finally {
          seatActionLockRef.current = false;
        }
      });
      return;
    }

    // Prevent selecting more seats than current passengerCount
    if (
      selectedSeats.length > passengerCount ||
      (passengerCount > 1 && selectedSeats.length >= passengerCount)
    ) {
      setCollisionAlert(
        `You already hold ${selectedSeats.length} ${
          selectedSeats.length === 1 ? 'seat' : 'seats'
        } for ${passengerCount} ${
          passengerCount === 1 ? 'passenger' : 'passengers'
        }. Release an extra seat first.`
      );
      return;
    }

    const previousSeatId =
      passengerCount === 1 && selectedSeats.length === 1
        ? selectedSeats[0].id
        : undefined;

    seatActionLockRef.current = true;
    startHoldTransition(async () => {
      try {
        const result = await holdSeatAction({
          flightId: flight.id,
          seatId: seat.id,
          previousSeatId,
        });

        if (!result.success) {
          setCollisionAlert(
            result.message ||
              `Seat ${seat.seatNumber} is currently held by another passenger.`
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
          const heldSeat = result.seat;
          setSelectedSeats((prev) => {
            if (previousSeatId) {
              return [heldSeat];
            }
            return [...prev, heldSeat];
          });

          setCabinData((prev) => ({
            ...prev,
            seats: prev.seats.map((s) => {
              if (s.id === seat.id) {
                return {
                  ...s,
                  visualStatus: 'HELD_BY_ME',
                  remainingTtl: result.ttl || 600,
                };
              }
              if (previousSeatId && s.id === previousSeatId) {
                return {
                  ...s,
                  visualStatus: 'AVAILABLE',
                  remainingTtl: undefined,
                };
              }
              return s;
            }),
          }));
        }
      } finally {
        seatActionLockRef.current = false;
      }
    });
  };

  const handleReleaseExtraSeats = useCallback(async () => {
    if (selectedSeats.length <= passengerCount || seatActionLockRef.current) return;
    const keptSeats = selectedSeats.slice(0, passengerCount);
    const extraSeats = selectedSeats.slice(passengerCount);
    const extraIds = new Set(extraSeats.map((s) => s.id));

    seatActionLockRef.current = true;
    setCollisionAlert(null);
    setSelectedSeats(keptSeats);
    setCabinData((prev) => ({
      ...prev,
      seats: prev.seats.map((s) =>
        extraIds.has(s.id)
          ? { ...s, visualStatus: 'AVAILABLE', remainingTtl: undefined }
          : s
      ),
    }));

    startHoldTransition(async () => {
      try {
        await Promise.all(
          extraSeats.map((s) =>
            releaseSeatAction({ flightId: flight.id, seatId: s.id })
          )
        );
      } finally {
        seatActionLockRef.current = false;
      }
    });
  }, [flight.id, passengerCount, selectedSeats]);

  const handleReleaseAllSeats = useCallback(async () => {
    if (selectedSeats.length === 0) return;
    const seatsToRelease = [...selectedSeats];
    const releaseIds = new Set(seatsToRelease.map((s) => s.id));

    setSelectedSeats([]);
    setCabinData((prev) => ({
      ...prev,
      seats: prev.seats.map((s) =>
        releaseIds.has(s.id)
          ? { ...s, visualStatus: 'AVAILABLE', remainingTtl: undefined }
          : s
      ),
    }));

    await Promise.all(
      seatsToRelease.map((s) =>
        releaseSeatAction({ flightId: flight.id, seatId: s.id })
      )
    );
  }, [flight.id, selectedSeats]);

  const handleTimerExpire = useCallback(() => {
    setCollisionAlert(
      'Your 10-minute seat hold has expired. Please reselect your seats.'
    );
    void handleReleaseAllSeats();
  }, [handleReleaseAllSeats]);

  const handleProceedToCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isRedirectingToStripe || isHoldingSeat) return;

    setHasAttemptedSubmit(true);
    const errors = validateFields(draft);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstErrorField = Object.keys(errors)[0];
      const inputEl = document.getElementById(`passenger-${firstErrorField}`);
      inputEl?.focus();
      return;
    }

    if (selectedSeats.length !== passengerCount) {
      setCollisionAlert(
        selectedSeats.length > passengerCount
          ? `You currently hold ${selectedSeats.length} seats for ${passengerCount} ${
              passengerCount === 1 ? 'passenger' : 'passengers'
            }. Release extra seats before checkout.`
          : `Please select ${passengerCount} ${
              passengerCount === 1 ? 'seat' : 'seats'
            } before proceeding (${selectedSeats.length}/${passengerCount} selected).`
      );
      return;
    }

    submitLockRef.current = true;
    setIsRedirectingToStripe(true);
    setCollisionAlert(null);

    try {
      const res = await createCheckoutSessionAction({
        flightId: flight.id,
        seatIds: selectedSeats.map((s) => s.id),
        extraBaggageKg: draft.extraWeightKg,
        passengerName: draft.fullName.trim(),
        passportNumber: draft.passportNumber.trim().toUpperCase(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
      });

      if (res.success && res.url) {
        try {
          window.sessionStorage.removeItem(draftKey);
        } catch {
          // Ignore storage cleanup error
        }
        window.location.href = res.url;
      } else {
        submitLockRef.current = false;
        setIsRedirectingToStripe(false);
        setCollisionAlert(
          res.message ||
            'Checkout failed. Please verify your seat hold is still active.'
        );
      }
    } catch {
      submitLockRef.current = false;
      setIsRedirectingToStripe(false);
      setCollisionAlert(
        'Failed to connect to checkout session. Please try again.'
      );
    }
  };

  const depDate = new Date(flight.departureTime);
  const arrDate = new Date(flight.arrivalTime);
  const durationMs = arrDate.getTime() - depDate.getTime();
  const durationHours = Math.floor(durationMs / (1000 * 60 * 60));
  const durationMins = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));

  const pricing = calculateBookingPricing({
    baseEconomyPrice: flight.basePrice,
    selectedSeats,
    passengerCount,
    extraBaggageKg: draft.extraWeightKg,
  });
  const grandTotal = pricing.grandTotal;
  const hasExtraSeats = selectedSeats.length > passengerCount;

  const earliestTtl = selectedSeats.reduce(
    (min, s) => Math.min(min, s.remainingTtl || 600),
    600
  );

  const timerKey = `${selectedSeats.map((s) => s.id).join('-')}-${earliestTtl}`;
  const seatSummaryLabel =
    selectedSeats.length === 1
      ? `Seat ${selectedSeats[0].seatNumber}`
      : `${selectedSeats.length} Seats (${selectedSeats
          .map((s) => s.seatNumber)
          .join(', ')})`;

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#0F1A2E]">
      {/* Flight Context Header */}
      <section className="border-b border-[#0F1A2E]/10 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Link
                href="/"
                className="inline-flex items-center min-h-[40px] gap-1.5 text-xs font-semibold text-[#4B5565] hover:text-[#0F1A2E] transition-colors"
              >
                ← Back to flight search
              </Link>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#F4F3EF] text-[#0F1A2E] border border-[#0F1A2E]/12">
                  {flight.flightNumber}
                </span>
                <span className="text-xs font-medium text-[#4B5565]">
                  {flight.aircraftModel}
                </span>
                <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#0F1A2E] text-white">
                  {passengerCount}{' '}
                  {passengerCount === 1 ? 'Passenger' : 'Passengers'}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1A2E]">
                  {flight.origin.city} to {flight.destination.city}
                </h1>
                <span className="font-mono text-xs font-semibold text-[#4B5565]">
                  ({flight.origin.code} → {flight.destination.code})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#0F1A2E]">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#4B5565]" />
                <span>
                  {depDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    timeZone: 'UTC',
                  })}
                </span>
              </div>

              <div className="flex items-center gap-1.5 tabular-nums">
                <Clock className="w-4 h-4 text-[#4B5565]" />
                <span>
                  {depDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZone: 'UTC',
                  })}{' '}
                  • {durationHours}h {durationMins}m nonstop
                </span>
              </div>

              {allFlightsList.length > 1 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="flight-switcher" className="text-[#4B5565]">
                    Flight:
                  </label>
                  <select
                    id="flight-switcher"
                    value={flight.id}
                    onChange={(e) => {
                      router.push(
                        `/flights/${e.target.value}?passengers=${passengerCount}`
                      );
                    }}
                    className="min-h-[40px] bg-[#F4F3EF] border border-[#0F1A2E]/15 rounded-lg px-3 py-1.5 text-xs font-sans font-semibold text-[#0F1A2E] focus:outline-none focus:border-[#0F1A2E]"
                  >
                    {allFlightsList.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.flightNumber} ({f.route})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Selected Seat Quick Summary (Replaces Hover Tooltip on 375px) */}
      <div className="lg:hidden sticky top-16 z-30 border-b border-[#0F1A2E]/12 bg-[#0F1A2E] text-white px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-mono text-[#D8E0EE]">
              {selectedSeats.length} / {passengerCount} seats selected
            </div>
            <div className="text-sm font-semibold truncate">
              {selectedSeats.length > 0
                ? selectedSeats
                    .map(
                      (s) =>
                        `${s.seatNumber} (${s.class}, ${s.baggageAllowanceKg}kg)`
                    )
                    .join(' • ')
                : 'Tap any available seat below'}
            </div>
          </div>
          <a
            href="#checkout-panel"
            className="ae-btn-primary min-h-[44px] py-2 px-3.5 text-xs shrink-0 font-mono tabular-nums"
          >
            ${grandTotal.toFixed(2)} ↓
          </a>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {hasExtraSeats && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-white border border-[#E84D22] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 ae-animate-in"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#E84D22]/12 flex items-center justify-center text-[#E84D22] shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0F1A2E]">
                  Extra Held Seats Detected ({selectedSeats.length}/{passengerCount})
                </h2>
                <p className="text-xs text-[#4B5565]">
                  You hold {selectedSeats.length} seats for {passengerCount}{' '}
                  {passengerCount === 1 ? 'passenger' : 'passengers'}. Release extra seats before checkout.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleReleaseExtraSeats()}
              disabled={isHoldingSeat}
              className="ae-btn-primary min-h-[40px] py-2 px-4 text-xs font-semibold shrink-0"
            >
              Release extra seats
            </button>
          </div>
        )}

        {collisionAlert && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-white border border-[#E84D22] p-4 shadow-sm flex items-center justify-between gap-3 ae-animate-in"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#E84D22]/12 flex items-center justify-center text-[#E84D22] shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#0F1A2E]">
                  Seat Reservation Notice
                </h2>
                <p className="text-xs text-[#4B5565]">{collisionAlert}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setCollisionAlert(null)}
              className="min-w-[40px] min-h-[40px] p-2 rounded-lg text-[#4B5565] hover:text-[#0F1A2E] hover:bg-[#F4F3EF] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Seat Legend & Cabin Filter */}
        <div className="mb-6 ae-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <span className="w-5 h-6 rounded border border-[#0F1A2E]/25 bg-white inline-flex items-center justify-center font-mono text-[10px] font-semibold">
                A
              </span>
              <span className="font-medium text-[#0F1A2E]">Available</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-5 h-6 rounded bg-[#E84D22] text-white inline-flex items-center justify-center">
                <Check className="w-3 h-3 stroke-[2.75]" />
              </span>
              <span className="font-semibold text-[#0F1A2E]">Selected</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-5 h-6 rounded border border-[#0F1A2E]/35 bg-[#0F1A2E]/10 text-[#0F1A2E] inline-flex items-center justify-center">
                <Lock className="w-3 h-3" />
              </span>
              <span className="font-medium text-[#0F1A2E]">Held (10m)</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-5 h-6 rounded bg-[#EAE8E2] text-[#4B5565]/60 inline-flex items-center justify-center">
                <User className="w-3 h-3" />
              </span>
              <span className="text-[#4B5565]">Booked</span>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter cabin view"
            className="inline-flex items-center gap-1 bg-[#F4F3EF] border border-[#0F1A2E]/10 rounded-full p-1"
          >
            {(['ALL', 'BUSINESS', 'ECONOMY'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateDraft({ cabinFilter: mode })}
                className={`min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F1A2E] ${
                  draft.cabinFilter === mode
                    ? 'bg-[#0F1A2E] text-white'
                    : 'text-[#4B5565] hover:text-[#0F1A2E]'
                }`}
              >
                {mode === 'ALL'
                  ? 'All Cabins'
                  : mode === 'BUSINESS'
                  ? 'Business'
                  : 'Economy'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Interactive Seat Map */}
          <div className="lg:col-span-7 xl:col-span-8 overflow-x-auto pb-4 rounded-2xl">
            <AircraftFuselage
              aircraftModel={flight.aircraftModel}
              seats={cabinData.seats}
              selectedSeatIds={selectedSeatIds}
              isHolding={isHoldingSeat}
              onSeatSelect={handleSeatClick}
              filterCabin={draft.cabinFilter}
            />
          </div>

          {/* Right: Passenger Details, Baggage & Checkout */}
          <form
            id="checkout-panel"
            onSubmit={handleProceedToCheckout}
            noValidate
            className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24"
          >
            {selectedSeats.length > 0 && (
              <HoldCountdownTimer
                key={timerKey}
                initialSeconds={earliestTtl}
                onExpire={handleTimerExpire}
                onRelease={() => void handleReleaseAllSeats()}
                seatLabel={seatSummaryLabel}
              />
            )}

            {/* Selected Seats & Passenger Form */}
            <div className="ae-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#0F1A2E]/10 pb-3">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4B5565]">
                  Seat Allocation ({selectedSeats.length}/{passengerCount})
                </span>
                {selectedSeats.length > 0 ? (
                  <span className="font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#E84D22]/12 text-[#E84D22]">
                    Lock Active
                  </span>
                ) : (
                  <span className="text-xs text-[#4B5565]">Select seat(s)</span>
                )}
              </div>

              {selectedSeats.length > 0 ? (
                <div className="space-y-2">
                  {selectedSeats.map((seat) => {
                    const seatFare = getSeatFare(flight.basePrice, seat.class);
                    return (
                      <div
                        key={seat.id}
                        className="flex items-center justify-between rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 px-3.5 py-2.5"
                      >
                        <div>
                          <span className="font-mono text-lg font-bold text-[#0F1A2E]">
                            {seat.seatNumber}
                          </span>
                          <span className="ml-2 text-xs font-semibold text-[#E84D22]">
                            {seat.class}
                          </span>
                        </div>
                        <div className="text-right text-xs text-[#4B5565] font-mono tabular-nums">
                          <span className="font-semibold text-[#0F1A2E] block">
                            ${seatFare.toFixed(2)}
                          </span>
                          <span>
                            {pricing.includedBaggageKg}kg bag • ${pricing.extraBaggageRate}/kg extra
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-4 text-center rounded-xl bg-[#F4F3EF] border border-dashed border-[#0F1A2E]/20 px-4">
                  <p className="text-sm font-semibold text-[#0F1A2E]">
                    Choose {passengerCount}{' '}
                    {passengerCount === 1 ? 'seat' : 'seats'} from the cabin map
                  </p>
                  <p className="text-xs text-[#4B5565] mt-0.5">
                    Selected seats are held for 10 minutes while you check out.
                  </p>
                </div>
              )}

              {/* Primary Passenger Credentials */}
              <div className="pt-3 border-t border-[#0F1A2E]/10 space-y-3.5">
                <h3 className="text-sm font-bold text-[#0F1A2E]">
                  Primary Passenger Details
                </h3>

                <div className="space-y-1.5">
                  <label
                    htmlFor="passenger-fullName"
                    className="block text-xs font-semibold text-[#0F1A2E]"
                  >
                    Full Name (as on Passport){' '}
                    <span aria-hidden="true" className="text-[#E84D22]">
                      *
                    </span>
                  </label>
                  <input
                    id="passenger-fullName"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={!!fieldErrors.fullName}
                    aria-describedby={
                      fieldErrors.fullName ? 'error-fullName' : undefined
                    }
                    autoComplete="name"
                    value={draft.fullName}
                    onChange={(e) =>
                      handleFieldChange('fullName', e.target.value)
                    }
                    placeholder="e.g. Tariq Al-Mansoor"
                    className={`w-full rounded-lg bg-[#F4F3EF] border px-3 py-2.5 text-sm text-[#0F1A2E] placeholder-[#4B5565]/70 focus:outline-none focus:bg-white transition-colors ${
                      fieldErrors.fullName
                        ? 'border-[#C53030]'
                        : 'border-[#0F1A2E]/15 focus:border-[#0F1A2E]'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p
                      id="error-fullName"
                      role="alert"
                      className="text-xs font-medium text-[#C53030]"
                    >
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="passenger-passportNumber"
                    className="block text-xs font-semibold text-[#0F1A2E]"
                  >
                    Passport / National ID{' '}
                    <span aria-hidden="true" className="text-[#E84D22]">
                      *
                    </span>
                  </label>
                  <input
                    id="passenger-passportNumber"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={!!fieldErrors.passportNumber}
                    aria-describedby={
                      fieldErrors.passportNumber
                        ? 'error-passportNumber'
                        : undefined
                    }
                    value={draft.passportNumber}
                    onChange={(e) =>
                      handleFieldChange(
                        'passportNumber',
                        e.target.value.toUpperCase()
                      )
                    }
                    placeholder="e.g. N9842104"
                    className={`w-full rounded-lg bg-[#F4F3EF] border px-3 py-2.5 text-sm font-mono uppercase text-[#0F1A2E] placeholder-[#4B5565]/70 focus:outline-none focus:bg-white transition-colors ${
                      fieldErrors.passportNumber
                        ? 'border-[#C53030]'
                        : 'border-[#0F1A2E]/15 focus:border-[#0F1A2E]'
                    }`}
                  />
                  {fieldErrors.passportNumber && (
                    <p
                      id="error-passportNumber"
                      role="alert"
                      className="text-xs font-medium text-[#C53030]"
                    >
                      {fieldErrors.passportNumber}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="passenger-email"
                      className="block text-xs font-semibold text-[#0F1A2E]"
                    >
                      Email{' '}
                      <span aria-hidden="true" className="text-[#E84D22]">
                        *
                      </span>
                    </label>
                    <input
                      id="passenger-email"
                      type="email"
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.email}
                      aria-describedby={
                        fieldErrors.email ? 'error-email' : undefined
                      }
                      autoComplete="email"
                      value={draft.email}
                      onChange={(e) =>
                        handleFieldChange('email', e.target.value)
                      }
                      placeholder="name@domain.com"
                      className={`w-full rounded-lg bg-[#F4F3EF] border px-3 py-2.5 text-sm text-[#0F1A2E] placeholder-[#4B5565]/70 focus:outline-none focus:bg-white transition-colors ${
                        fieldErrors.email
                          ? 'border-[#C53030]'
                          : 'border-[#0F1A2E]/15 focus:border-[#0F1A2E]'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p
                        id="error-email"
                        role="alert"
                        className="text-xs font-medium text-[#C53030]"
                      >
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="passenger-phone"
                      className="block text-xs font-semibold text-[#0F1A2E]"
                    >
                      Mobile Phone{' '}
                      <span aria-hidden="true" className="text-[#E84D22]">
                        *
                      </span>
                    </label>
                    <input
                      id="passenger-phone"
                      type="tel"
                      required
                      aria-required="true"
                      aria-invalid={!!fieldErrors.phone}
                      aria-describedby={
                        fieldErrors.phone ? 'error-phone' : undefined
                      }
                      autoComplete="tel"
                      value={draft.phone}
                      onChange={(e) =>
                        handleFieldChange('phone', e.target.value)
                      }
                      placeholder="+971 50 123 4567"
                      className={`w-full rounded-lg bg-[#F4F3EF] border px-3 py-2.5 text-sm font-mono text-[#0F1A2E] placeholder-[#4B5565]/70 focus:outline-none focus:bg-white transition-colors ${
                        fieldErrors.phone
                          ? 'border-[#C53030]'
                          : 'border-[#0F1A2E]/15 focus:border-[#0F1A2E]'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p
                        id="error-phone"
                        role="alert"
                        className="text-xs font-medium text-[#C53030]"
                      >
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Baggage & Itemized Price */}
            <BaggageSelector
              selectedSeats={selectedSeats}
              passengerCount={passengerCount}
              baseFlightPrice={flight.basePrice}
              extraWeightKg={draft.extraWeightKg}
              onWeightChange={(kg) => updateDraft({ extraWeightKg: kg })}
            />

            {/* Confirm & Book CTA */}
            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={
                  selectedSeats.length !== passengerCount ||
                  isRedirectingToStripe ||
                  isHoldingSeat
                }
                className="w-full ae-btn-primary py-3.5 text-sm font-semibold gap-2"
              >
                {isRedirectingToStripe ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Checkout...</span>
                  </>
                ) : isHoldingSeat ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Securing Seat Lock...</span>
                  </>
                ) : hasExtraSeats ? (
                  <span>Release extra seats to continue</span>
                ) : selectedSeats.length === passengerCount ? (
                  <>
                    <CreditCard className="w-4 h-4" />
                    <span className="font-mono tabular-nums">
                      Confirm &amp; Book • ${grandTotal.toFixed(2)}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <span>
                    Select {passengerCount - selectedSeats.length} more{' '}
                    {passengerCount - selectedSeats.length === 1
                      ? 'seat'
                      : 'seats'}{' '}
                    to continue
                  </span>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-[#4B5565]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F1A2E]" />
                <span>Atomic Redis lock • Stripe encrypted checkout</span>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

export const FlightSeatBookingView: React.FC<FlightSeatBookingViewProps> = (
  props
) => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F3EF] flex items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-[#0F1A2E]">
            <Loader2 className="w-4 h-4 animate-spin text-[#E84D22]" />
            <span>Loading cabin seat map...</span>
          </div>
        </div>
      }
    >
      <FlightSeatBookingViewInner {...props} />
    </Suspense>
  );
};
