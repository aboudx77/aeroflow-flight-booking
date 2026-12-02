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
    stateStyles =
      'bg-[#E84D22] text-white border-[#E84D22] shadow-sm scale-[1.04] z-20 font-bold';
    badgeContent = (
      <div className="flex flex-col items-center leading-none gap-0.5">
        <Check className="w-3 h-3 text-white stroke-[2.75]" />
        <span className="font-mono text-[10px] font-bold">{seat.seatNumber}</span>
      </div>
    );
  } else if (isBooked) {
    stateStyles =
      'bg-[#EAE8E2] border-transparent text-[#4B5565]/55 select-none';
    cursorStyle = 'cursor-not-allowed';
    badgeContent = <User className="w-3.5 h-3.5 text-[#4B5565]/55" />;
  } else if (isHeldByOther) {
    stateStyles =
      'bg-[#0F1A2E]/10 border-[#0F1A2E]/35 text-[#0F1A2E] select-none';
    cursorStyle = 'cursor-not-allowed';
    badgeContent = <Lock className="w-3.5 h-3.5 text-[#0F1A2E]" />;
  } else if (isBusiness) {
    stateStyles =
      'bg-[#F4F3EF] border-[#0F1A2E]/30 text-[#0F1A2E] hover:border-[#E84D22] hover:bg-[#E84D22]/[0.08]';
  } else {
    stateStyles =
      'bg-white border-[#0F1A2E]/20 text-[#0F1A2E] hover:border-[#E84D22] hover:bg-[#E84D22]/[0.08]';
  }

  const dimensions = isBusiness
    ? 'w-12 h-14 sm:w-14 sm:h-16 rounded-lg'
    : 'w-10 h-11 sm:w-10 sm:h-12 rounded-md';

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
        aria-pressed={isSelectedByMe}
        aria-label={`Seat ${seat.seatNumber}, ${seat.class} class, ${
          isSelectedByMe
            ? 'selected by you'
            : isBooked
            ? 'booked'
            : isHeldByOther
            ? 'held by another passenger'
            : `available, ${seat.baggageAllowanceKg}kg included`
        }`}
        className={`relative flex flex-col items-center justify-between p-1 transition-[transform,background-color,border-color] duration-150 border ${dimensions} ${stateStyles} ${cursorStyle} active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#0F1A2E]`}
      >
        <div
          className={`w-4/5 h-1.5 rounded-t-xs ${
            isSelectedByMe
              ? 'bg-white/30'
              : isBooked
              ? 'bg-[#4B5565]/20'
              : isHeldByOther
              ? 'bg-[#0F1A2E]/25'
              : 'bg-[#0F1A2E]/12'
          }`}
        />

        <div className="flex items-center justify-center flex-1">
          {badgeContent ? (
            badgeContent
          ) : (
            <span className="font-mono tabular-nums text-[11px] font-semibold tracking-tight text-[#0F1A2E]">
              {seat.seatNumber}
            </span>
          )}
        </div>

        <div
          className={`w-full h-1 rounded-b-xs ${
            isSelectedByMe
              ? 'bg-white/40'
              : isBooked
              ? 'bg-[#4B5565]/15'
              : isHeldByOther
              ? 'bg-[#0F1A2E]/40'
              : 'bg-[#0F1A2E]/10 group-hover:bg-[#E84D22]/60'
          }`}
        />

        {isBusiness && isAvailable && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#0F1A2E]/45"
          />
        )}
      </button>

      {/* Desktop Hover Tooltip */}
      <div className="pointer-events-none absolute bottom-full mb-2 hidden lg:group-hover:flex flex-col items-center z-50">
        <div className="w-52 p-3 rounded-xl bg-[#0F1A2E] text-white shadow-[0_12px_28px_-10px_rgba(15,26,46,0.45)] text-left">
          <div className="flex items-center justify-between border-b border-white/15 pb-1.5 mb-2">
            <span className="font-mono font-bold text-sm">
              Seat {seat.seatNumber}
            </span>
            <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-white/10 text-[#D8E0EE]">
              {seat.class}
            </span>
          </div>

          <div className="space-y-1 text-[11px] text-[#D8E0EE]">
            <div className="flex justify-between">
              <span>Status</span>
              <span className="font-semibold text-white">
                {isSelectedByMe
                  ? 'Selected by you'
                  : isBooked
                  ? 'Booked'
                  : isHeldByOther
                  ? 'Held (10m)'
                  : 'Available'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Included bag</span>
              <span className="font-mono tabular-nums text-white">
                {seat.baggageAllowanceKg} kg
              </span>
            </div>
            <div className="flex justify-between">
              <span>Extra rate</span>
              <span className="font-mono tabular-nums text-white">
                ${seat.extraBaggagePricePerKg}/kg
              </span>
            </div>
          </div>
        </div>
        <div className="w-2 h-2 -mt-1 bg-[#0F1A2E] rotate-45" />
      </div>
    </div>
  );
};
