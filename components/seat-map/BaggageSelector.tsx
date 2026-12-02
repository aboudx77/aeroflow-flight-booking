'use client';

import React from 'react';
import { Luggage, Plus, Minus, CheckCircle2 } from 'lucide-react';
import type { SeatWithState } from '@/app/actions/seat-actions';
import { calculateBookingPricing } from '@/lib/pricing';

interface BaggageSelectorProps {
  selectedSeats: SeatWithState[];
  passengerCount: number;
  baseFlightPrice: string;
  extraWeightKg: number;
  onWeightChange: (kg: number) => void;
}

const MAX_EXTRA_WEIGHT_KG = 40;
const QUICK_OPTIONS = [0, 5, 10, 15, 25, 40];

export const BaggageSelector: React.FC<BaggageSelectorProps> = ({
  selectedSeats,
  passengerCount,
  baseFlightPrice,
  extraWeightKg,
  onWeightChange,
}) => {
  const pricing = calculateBookingPricing({
    baseEconomyPrice: baseFlightPrice || '380.00',
    selectedSeats,
    passengerCount,
    extraBaggageKg: extraWeightKg,
  });
  const includedAllowance = pricing.includedBaggageKg;
  const extraRatePerKg = pricing.extraBaggageRate;
  const netAirfare = pricing.netAirfare;
  const taxesAndFees = pricing.taxesAndFees;
  const extraCost = pricing.extraBaggageTotal;
  const totalDue = pricing.grandTotal;
  const seatCountLabel =
    selectedSeats.length > 0 ? selectedSeats.length : passengerCount;

  const handleDecrement = () => {
    if (extraWeightKg > 0) {
      onWeightChange(Math.max(0, extraWeightKg - 1));
    }
  };

  const handleIncrement = () => {
    if (extraWeightKg < MAX_EXTRA_WEIGHT_KG) {
      onWeightChange(Math.min(MAX_EXTRA_WEIGHT_KG, extraWeightKg + 1));
    }
  };

  return (
    <div className="ae-card p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#0F1A2E]/10 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#F4F3EF] border border-[#0F1A2E]/10 flex items-center justify-center text-[#0F1A2E]">
            <Luggage className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0F1A2E]">
              Luggage & Fare Summary
            </h3>
            <p className="text-xs text-[#4B5565]">
              {selectedSeats.length > 0
                ? `Seats ${selectedSeats.map((s) => s.seatNumber).join(', ')}`
                : 'Select a seat to lock allowance'}
            </p>
          </div>
        </div>

        {selectedSeats.length > 0 && (
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#F4F3EF] text-[#0F1A2E] border border-[#0F1A2E]/10">
            {pricing.cabinClass}
          </span>
        )}
      </div>

      {/* Included Allowance */}
      <div className="rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#0F1A2E] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#E84D22]" />
            Included Allowance
          </span>
          <span className="font-mono text-[11px] font-semibold text-[#0F1A2E]">
            INCLUDED
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-lg bg-white border border-[#0F1A2E]/10 flex items-center justify-between">
            <span className="text-[#4B5565]">Cabin Bag</span>
            <span className="font-mono tabular-nums font-semibold text-[#0F1A2E]">
              7 kg
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-white border border-[#0F1A2E]/10 flex items-center justify-between">
            <span className="text-[#4B5565]">Checked</span>
            <span className="font-mono tabular-nums font-bold text-[#0F1A2E]">
              {includedAllowance} kg
            </span>
          </div>
        </div>
      </div>

      {/* Extra Checked Weight Controls */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <label
              htmlFor="extra-baggage-slider"
              className="text-xs font-semibold text-[#0F1A2E] block"
            >
              Additional Checked Weight
            </label>
            <span className="text-[11px] text-[#4B5565] font-mono tabular-nums">
              ${extraRatePerKg.toFixed(2)} / kg (up to {MAX_EXTRA_WEIGHT_KG} kg)
            </span>
          </div>

          <div className="text-right font-mono tabular-nums">
            <span className="text-sm font-bold text-[#0F1A2E]">
              +{extraWeightKg} kg
            </span>
            <span className="text-[11px] text-[#4B5565] block">
              +${extraCost.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleDecrement}
            disabled={extraWeightKg <= 0}
            aria-label="Decrease extra baggage by 1 kg"
            className="w-10 h-10 rounded-lg bg-[#F4F3EF] border border-[#0F1A2E]/15 text-[#0F1A2E] hover:border-[#0F1A2E] flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="flex-1">
            <input
              id="extra-baggage-slider"
              type="range"
              min={0}
              max={MAX_EXTRA_WEIGHT_KG}
              step={1}
              value={extraWeightKg}
              onChange={(e) => onWeightChange(parseInt(e.target.value, 10))}
              aria-valuetext={`${extraWeightKg} kilograms`}
              className="w-full accent-[#E84D22] cursor-pointer h-10 bg-transparent"
            />
          </div>

          <button
            type="button"
            onClick={handleIncrement}
            disabled={extraWeightKg >= MAX_EXTRA_WEIGHT_KG}
            aria-label="Increase extra baggage by 1 kg"
            className="w-10 h-10 rounded-lg bg-[#F4F3EF] border border-[#0F1A2E]/15 text-[#0F1A2E] hover:border-[#0F1A2E] flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
          {QUICK_OPTIONS.map((kg) => {
            const isActive = extraWeightKg === kg;
            const cost = kg * extraRatePerKg;
            return (
              <button
                key={kg}
                type="button"
                onClick={() => onWeightChange(kg)}
                className={`min-h-[44px] py-2 px-1 rounded-lg text-center border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0F1A2E] text-white border-[#0F1A2E] font-semibold'
                    : 'bg-[#F4F3EF] text-[#0F1A2E] border-[#0F1A2E]/10 hover:border-[#0F1A2E]/35'
                }`}
              >
                <div className="text-[11px] font-mono tabular-nums">+{kg}k</div>
                <div
                  className={`text-[10px] font-mono tabular-nums ${
                    isActive ? 'text-white/80' : 'text-[#4B5565]'
                  }`}
                >
                  ${Math.round(cost)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Itemized Price Breakdown (30% Navy Summary Card) */}
      <div className="rounded-xl bg-[#0F1A2E] text-white p-4 space-y-2.5">
        <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#B8C2D4] flex items-center justify-between">
          <span>Fare Breakdown</span>
          <span>USD</span>
        </div>

        <div className="space-y-1.5 text-xs pt-1">
          <div className="flex justify-between text-[#D8E0EE]">
            <span>
              Airfare ({seatCountLabel}{' '}
              {seatCountLabel === 1 ? 'passenger' : 'passengers'})
            </span>
            <span className="font-mono tabular-nums font-medium text-white">
              ${netAirfare.toFixed(2)}
            </span>
          </div>

          <div className="flex justify-between text-[#D8E0EE]">
            <span>Airport &amp; Carrier Taxes</span>
            <span className="font-mono tabular-nums font-medium text-white">
              ${taxesAndFees.toFixed(2)}
            </span>
          </div>

          <div className="flex justify-between text-[#D8E0EE]">
            <span>Checked Luggage ({includedAllowance} kg/pax)</span>
            <span className="font-mono tabular-nums text-[#B8C2D4]">$0.00</span>
          </div>

          {extraWeightKg > 0 && (
            <div className="flex justify-between text-[#FF9B7D]">
              <span>
                Extra Baggage (+{extraWeightKg} kg @ ${extraRatePerKg.toFixed(2)})
              </span>
              <span className="font-mono tabular-nums font-semibold">
                +${extraCost.toFixed(2)}
              </span>
            </div>
          )}

          <div className="border-t border-white/15 pt-2.5 mt-2 flex justify-between items-baseline">
            <span className="text-sm font-semibold text-white">Total Due</span>
            <span className="text-2xl font-mono tabular-nums font-bold text-white transition-all duration-150">
              ${totalDue.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
