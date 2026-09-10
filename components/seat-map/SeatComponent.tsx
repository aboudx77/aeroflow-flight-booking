'use client';

import React from 'react';
import { Lock, Check, User } from 'lucide-react';
import type { SeatWithState } from '@/app/actions/seat-actions';

interface SeatComponentProps {
  seat: SeatWithState;
  isSelectedByMe: boolean;
  isHolding: boolean;
  onSelect: (seat: SeatWithState) => void;
}

export const SeatComponent: React.FC<SeatComponentProps> = ({
  seat,
  isSelectedByMe,
  isHolding,
  onSelect,
}) => {
  const isBusiness = seat.class === 'BUSINESS';
  const isBooked = seat.visualStatus === 'BOOKED';
  const isHeldByOther = seat.visualStatus === 'HELD';
  const isAvailable = seat.visualStatus === 'AVAILABLE' && !isSelectedByMe;

  let stateStyles = '';
  let cursorStyle = 'cursor-pointer';
  let badgeContent: React.ReactNode = null;

  if (isSelectedByMe) {
    // Vinyl Noir Primary Pill Voice: Bone-warm fill with dark charcoal ink
    stateStyles =
      'bg-[#ece6dc] text-[#15110e] border-[#ece6dc] shadow-[0_1px_2px_rgba(0,0,0,0.3)] scale-105 z-20 font-bold';
    badgeContent = <Check className="w-3.5 h-3.5 text-[#15110e] stroke-[2.5]" />;
  } else if (isBooked) {
    // Vinyl Noir Disabled / Muted: deep charcoal, 0.45 opacity, bone-50 text
    stateStyles =
      'bg-[#15110e] border-[rgba(236,230,220,0.04)] text-[#8a8278] opacity-45 pointer-events-none select-none';
    cursorStyle = 'cursor-not-allowed';
    badgeContent = <User className="w-3 h-3 text-[#8a8278]" />;
  } else if (isHeldByOther) {
    // Vinyl Noir Accent: Burnt amber border + amber-soft background, pulsing
    stateStyles =
      'bg-[rgba(217,122,44,0.14)] border-[#d97a2c] text-[#d97a2c] shadow-[0_4px_20px_-8px_rgba(217,122,44,0.4)] animate-pulse pointer-events-none select-none';
    cursorStyle = 'cursor-not-allowed';
    badgeContent = <Lock className="w-3 h-3 text-[#d97a2c]" />;
  } else if (isBusiness) {
    // Vinyl Noir Secondary Surface: Card #262220 with hairline
    stateStyles =
      'bg-[#262220] border-[rgba(236,230,220,0.12)] text-[#ece6dc] hover:border-[#d97a2c] hover:bg-[rgba(217,122,44,0.10)] hover:scale-105';
  } else {
    // Vinyl Noir Stage Lift: #1c1815 with hairline
    stateStyles =
      'bg-[#1c1815] border-[rgba(236,230,220,0.08)] text-[#ece6dc] hover:border-[#d97a2c] hover:bg-[rgba(217,122,44,0.10)] hover:scale-105';
  }

  const dimensions = isBusiness
    ? 'w-12 h-14 sm:w-14 sm:h-16 rounded-[10px]'
    : 'w-9 h-11 sm:w-10 sm:h-12 rounded-[6px]';

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isBooked || isHeldByOther || isHolding) return;
    onSelect(seat);
  };

  return (
    <div className="relative group flex items-center justify-center">
      <button
        type="button"
        disabled={isBooked || isHeldByOther || isHolding}
        onClick={handleClick}
        aria-label={`Seat ${seat.seatNumber} (${seat.class}, ${seat.visualStatus})`}
        className={`relative flex flex-col items-center justify-between p-1.5 transition-all duration-200 border ${dimensions} ${stateStyles} ${cursorStyle} focus:outline-none`}
      >
        {/* Headrest Indentation Contour */}
        <div
          className={`w-4/5 h-2 rounded-t-[2px] transition-colors ${
            isSelectedByMe
              ? 'bg-[#15110e]/20'
              : isBooked
              ? 'bg-[#8a8278]/20'
              : isHeldByOther
              ? 'bg-[#d97a2c]/30'
              : isBusiness
              ? 'bg-[rgba(236,230,220,0.12)]'
              : 'bg-[rgba(236,230,220,0.08)] group-hover:bg-[#d97a2c]/30'
          }`}
        />

        {/* Center Seat Indicator / Letter */}
        <div className="flex items-center justify-center flex-1 my-0.5">
          {badgeContent ? (
            badgeContent
          ) : (
            <span
              className={`font-mono text-xs font-medium tracking-tight ${
                isSelectedByMe
                  ? 'text-[#15110e]'
                  : isBusiness
                  ? 'text-[#ece6dc]'
                  : 'text-[#ece6dc]'
              }`}
            >
              {seat.seatNumber}
            </span>
          )}
        </div>

        {/* Bottom Seat Edge */}
        <div
          className={`w-full h-1 rounded-b-[2px] ${
            isSelectedByMe
              ? 'bg-[#15110e]/40'
              : isBooked
              ? 'bg-[#8a8278]/20'
              : isHeldByOther
              ? 'bg-[#d97a2c]'
              : isBusiness
              ? 'bg-[rgba(236,230,220,0.16)] group-hover:bg-[#d97a2c]'
              : 'bg-[rgba(236,230,220,0.08)] group-hover:bg-[#d97a2c]'
          }`}
        />

        {/* Subtle Business Class Corner Notch */}
        {isBusiness && isAvailable && (
          <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#d97a2c]/60" />
        )}
      </button>

      {/* Tooltip in Vinyl Noir Editorial Style */}
      <div className="pointer-events-none absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-50 transition-opacity duration-200">
        <div className="w-52 p-3 rounded-[10px] bg-[#1c1815] border border-[rgba(236,230,220,0.10)] shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px] text-left">
          <div className="flex items-center justify-between border-b border-[rgba(236,230,220,0.08)] pb-1.5 mb-2">
            <span className="font-display-italic text-lg text-[#ece6dc]">
              Seat {seat.seatNumber}
            </span>
            <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[3px] bg-[#262220] text-[#ece6dc] border border-[rgba(236,230,220,0.08)]">
              {seat.class}
            </span>
          </div>

          <div className="space-y-1 text-[11px] text-[#8a8278]">
            <div className="flex justify-between">
              <span>Status:</span>
              <span
                className={`font-medium ${
                  isSelectedByMe
                    ? 'text-[#ece6dc]'
                    : isBooked
                    ? 'text-[#8a8278]'
                    : isHeldByOther
                    ? 'text-[#d97a2c]'
                    : 'text-[#ece6dc]'
                }`}
              >
                {isSelectedByMe
                  ? 'Selected by You'
                  : isBooked
                  ? 'Booked (PostgreSQL)'
                  : isHeldByOther
                  ? 'Held (Redis 10m TTL)'
                  : 'Available'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Included Luggage:</span>
              <span className="text-[#ece6dc] font-mono">{seat.baggageAllowanceKg} kg</span>
            </div>
            <div className="flex justify-between">
              <span>Extra Luggage:</span>
              <span className="text-[#ece6dc] font-mono">${seat.extraBaggagePricePerKg}/kg</span>
            </div>
          </div>
        </div>
        <div className="w-2 h-2 -mt-1 bg-[#1c1815] border-r border-b border-[rgba(236,230,220,0.10)] transform rotate-45" />
      </div>
    </div>
  );
};
