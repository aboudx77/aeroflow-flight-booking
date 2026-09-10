'use client';

import React from 'react';
import { Luggage, Plus, Minus, CheckCircle2 } from 'lucide-react';
import type { SeatWithState } from '@/app/actions/seat-actions';

interface BaggageSelectorProps {
  selectedSeat: SeatWithState | null;
  baseFlightPrice: string;
  extraWeightKg: number;
  onWeightChange: (kg: number) => void;
}

export const BaggageSelector: React.FC<BaggageSelectorProps> = ({
  selectedSeat,
  baseFlightPrice,
  extraWeightKg,
  onWeightChange,
}) => {
  const isBusiness = selectedSeat?.class === 'BUSINESS';
  const includedAllowance = selectedSeat ? selectedSeat.baggageAllowanceKg : 25;
  const extraRatePerKg = selectedSeat
    ? parseFloat(selectedSeat.extraBaggagePricePerKg)
    : 15.0;

  const extraCost = extraWeightKg * extraRatePerKg;
  const basePriceNum = parseFloat(baseFlightPrice || '380.00');
  const totalPrice = basePriceNum + extraCost;

  const quickOptions = [0, 5, 10, 15, 20, 25];

  const handleDecrement = () => {
    if (extraWeightKg > 0) {
      onWeightChange(Math.max(0, extraWeightKg - 1));
    }
  };

  const handleIncrement = () => {
    if (extraWeightKg < 40) {
      onWeightChange(extraWeightKg + 1);
    }
  };

  return (
    <div className="rounded-[10px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] p-5 shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px] space-y-5">
      {/* Card Header */}
      <div className="flex items-center justify-between border-b border-[rgba(236,230,220,0.08)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)] flex items-center justify-center text-[#d97a2c]">
            <Luggage className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display-italic text-lg text-[#ece6dc] tracking-wide">
              Luggage Allowance
            </h3>
            <p className="text-[11px] text-[#8a8278]">
              Dynamic allowance for seat {selectedSeat?.seatNumber || '—'}
            </p>
          </div>
        </div>

        {selectedSeat && (
          <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#262220] text-[#ece6dc] border border-[rgba(236,230,220,0.10)]">
            {selectedSeat.class}
          </span>
        )}
      </div>

      {/* Included Baggage Box */}
      <div className="rounded-[6px] bg-[#15110e] border border-[rgba(236,230,220,0.06)] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#ece6dc] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#d97a2c]" />
            Complimentary Allowance
          </span>
          <span className="font-mono text-xs font-medium text-[#d97a2c]">FREE</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
          <div className="p-2 rounded-[6px] bg-[#1c1815] border border-[rgba(236,230,220,0.06)] flex items-center justify-between">
            <span className="text-[#8a8278] text-[11px]">1x Cabin Bag</span>
            <span className="font-mono text-[#ece6dc]">7 kg</span>
          </div>
          <div className="p-2 rounded-[6px] bg-[#1c1815] border border-[rgba(236,230,220,0.06)] flex items-center justify-between">
            <span className="text-[#8a8278] text-[11px]">1x Checked</span>
            <span className="font-mono text-[#ece6dc] font-bold">{includedAllowance} kg</span>
          </div>
        </div>
      </div>

      {/* Extra Baggage Stepper & Presets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-xs font-medium text-[#ece6dc] block">
              Additional Baggage Weight
            </label>
            <span className="text-[11px] text-[#8a8278] font-mono">
              ${extraRatePerKg.toFixed(2)} / kg surcharge
            </span>
          </div>

          <div className="text-right">
            <span className="text-sm font-mono font-bold text-[#ece6dc]">
              +{extraWeightKg} kg
            </span>
            <span className="text-[11px] text-[#8a8278] block font-mono">
              (+${extraCost.toFixed(2)})
            </span>
          </div>
        </div>

        {/* Stepper Controls & Slider */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleDecrement}
            disabled={extraWeightKg <= 0}
            className="w-8 h-8 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)] text-[#ece6dc] hover:border-[#d97a2c] flex items-center justify-center transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="flex-1 px-1">
            <input
              type="range"
              min="0"
              max="35"
              step="1"
              value={extraWeightKg}
              onChange={(e) => onWeightChange(parseInt(e.target.value, 10))}
              className="w-full accent-[#d97a2c] cursor-pointer h-1.5 bg-[#262220] rounded-full appearance-none"
            />
          </div>

          <button
            type="button"
            onClick={handleIncrement}
            disabled={extraWeightKg >= 40}
            className="w-8 h-8 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)] text-[#ece6dc] hover:border-[#d97a2c] flex items-center justify-center transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick-Add Chips */}
        <div className="grid grid-cols-6 gap-1.5 pt-1">
          {quickOptions.map((kg) => {
            const isActive = extraWeightKg === kg;
            const cost = kg * extraRatePerKg;
            return (
              <button
                key={kg}
                type="button"
                onClick={() => onWeightChange(kg)}
                className={`py-1.5 px-1 rounded-full text-center transition-all ${
                  isActive
                    ? 'bg-[#ece6dc] text-[#15110e] font-bold shadow-[0_1px_2px_rgba(0,0,0,0.3)]'
                    : 'bg-[#262220] text-[#8a8278] border border-[rgba(236,230,220,0.08)] hover:text-[#ece6dc] hover:border-[rgba(236,230,220,0.18)]'
                }`}
              >
                <div className="text-[11px] font-mono">+{kg}k</div>
                <div className="text-[9px] font-mono opacity-80">
                  {kg === 0 ? '$0' : `$${Math.round(cost)}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Itemized Fare Summary */}
      <div className="rounded-[6px] bg-[#15110e] border border-[rgba(236,230,220,0.08)] p-3.5 space-y-2">
        <div className="text-[10px] font-mono uppercase tracking-widest text-[#8a8278] flex items-center justify-between">
          <span>Fare Calculation</span>
          <span>USD</span>
        </div>

        <div className="space-y-1.5 text-xs pt-1">
          <div className="flex justify-between text-[#8a8278]">
            <span>Flight Base Fare</span>
            <span className="font-mono text-[#ece6dc]">${basePriceNum.toFixed(2)}</span>
          </div>

          <div className="flex justify-between text-[#8a8278]">
            <span>Included Luggage ({includedAllowance}kg)</span>
            <span className="font-mono text-[#d97a2c]">$0.00</span>
          </div>

          {extraWeightKg > 0 && (
            <div className="flex justify-between text-[#d97a2c]">
              <span>Extra Luggage (+{extraWeightKg}kg @ ${extraRatePerKg.toFixed(2)})</span>
              <span className="font-mono font-bold">+${extraCost.toFixed(2)}</span>
            </div>
          )}

          <div className="border-t border-[rgba(236,230,220,0.08)] pt-2 mt-1 flex justify-between items-center text-sm font-bold text-[#ece6dc]">
            <span className="font-display text-base">Total Due</span>
            <span className="text-xl font-mono text-[#ece6dc]">
              ${totalPrice.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
