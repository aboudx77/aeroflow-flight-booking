export type SeatCabinClass = 'BUSINESS' | 'ECONOMY';

export interface PricedSeatInput {
  class: SeatCabinClass;
}

export interface BaggagePolicy {
  cabinClass: SeatCabinClass;
  includedBaggageKg: number;
  extraBaggageRate: number;
}

export interface BookingPricingBreakdown extends BaggagePolicy {
  totalBaseFare: number;
  netAirfare: number;
  taxesAndFees: number;
  extraBaggageTotal: number;
  grandTotal: number;
}

function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Computes the single-seat fare for a cabin class.
 * ECONOMY = base flight fare; BUSINESS = rounded 1.8x base flight fare.
 */
export function getSeatFare(
  baseEconomyPrice: number | string,
  cabinClass: SeatCabinClass
): number {
  const numericBase =
    typeof baseEconomyPrice === 'string'
      ? parseFloat(baseEconomyPrice)
      : baseEconomyPrice;
  const safeBase = Number.isFinite(numericBase) && numericBase > 0 ? numericBase : 0;

  if (cabinClass === 'BUSINESS') {
    return Math.round(safeBase * 1.8);
  }
  return roundCurrency(safeBase);
}

/**
 * Deterministic, click-order-independent baggage policy:
 * If any selected seat is BUSINESS, Business allowance (40kg, $10/kg) applies;
 * otherwise Economy allowance (25kg, $15/kg) applies.
 */
export function resolveBookingBaggagePolicy(
  selectedSeats: readonly PricedSeatInput[]
): BaggagePolicy {
  const hasBusiness = selectedSeats.some((s) => s.class === 'BUSINESS');
  if (hasBusiness) {
    return {
      cabinClass: 'BUSINESS',
      includedBaggageKg: 40,
      extraBaggageRate: 10,
    };
  }
  return {
    cabinClass: 'ECONOMY',
    includedBaggageKg: 25,
    extraBaggageRate: 15,
  };
}

/**
 * Computes exact client- and server-identical fare breakdown (to 1 cent).
 * When seats are selected, airfare is always summed strictly from `selectedSeats`.
 */
export function calculateBookingPricing({
  baseEconomyPrice,
  selectedSeats,
  passengerCount,
  extraBaggageKg,
}: {
  baseEconomyPrice: number | string;
  selectedSeats: readonly PricedSeatInput[];
  passengerCount: number;
  extraBaggageKg: number;
}): BookingPricingBreakdown {
  const safeExtraKg = Number.isFinite(extraBaggageKg)
    ? Math.max(0, extraBaggageKg)
    : 0;

  const totalBaseFare =
    selectedSeats.length > 0
      ? roundCurrency(
          selectedSeats.reduce(
            (sum, seat) => sum + getSeatFare(baseEconomyPrice, seat.class),
            0
          )
        )
      : roundCurrency(
          getSeatFare(baseEconomyPrice, 'ECONOMY') * Math.max(1, passengerCount)
        );

  const netAirfare = roundCurrency(totalBaseFare * 0.88);
  const taxesAndFees = roundCurrency(totalBaseFare - netAirfare);
  const policy = resolveBookingBaggagePolicy(selectedSeats);
  const extraBaggageTotal = roundCurrency(safeExtraKg * policy.extraBaggageRate);
  const grandTotal = roundCurrency(totalBaseFare + extraBaggageTotal);

  return {
    ...policy,
    totalBaseFare,
    netAirfare,
    taxesAndFees,
    extraBaggageTotal,
    grandTotal,
  };
}
