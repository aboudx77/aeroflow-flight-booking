'use client';

import React from 'react';
import { SeatComponent } from './SeatComponent';
import type { SeatWithState } from '@/app/actions/seat-actions';
import { DoorOpen } from 'lucide-react';

interface CabinSectionProps {
  cabinClass: 'BUSINESS' | 'ECONOMY';
  title: string;
  subtitle: string;
  rows: number[];
  seats: SeatWithState[];
  selectedSeatId: string | null;
  isHolding: boolean;
  onSeatSelect: (seat: SeatWithState) => void;
  exitRows?: number[];
  wingRows?: { startRow: number; endRow: number };
}

export const CabinSection: React.FC<CabinSectionProps> = ({
  cabinClass,
  title,
  subtitle,
  rows,
  seats,
  selectedSeatId,
  isHolding,
  onSeatSelect,
  exitRows = [15],
  wingRows = { startRow: 12, endRow: 16 },
}) => {
  const isBusiness = cabinClass === 'BUSINESS';

  // Map seat by "row-letter"
  const seatMap = new Map<string, SeatWithState>();
  for (const s of seats) {
    seatMap.set(`${s.row}-${s.letter}`, s);
  }

  // Column letters
  const businessColumns = {
    left: ['A'],
    center: ['E', 'F'],
    right: ['K'],
  };

  const economyColumns = {
    left: ['A', 'B', 'C'],
    center: ['D', 'E', 'F'],
    right: ['G', 'H', 'K'],
  };

  const columns = isBusiness ? businessColumns : economyColumns;

  return (
    <div className="relative py-4">
      {/* Cabin Section Header */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 mb-4 rounded-[10px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px]">
        <div>
          <h4 className="font-display-italic text-xl text-[#ece6dc] tracking-wide">
            {title}
          </h4>
          <p className="text-[11px] text-[#8a8278]">{subtitle}</p>
        </div>

        <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#262220] text-[#ece6dc] border border-[rgba(236,230,220,0.08)]">
          {isBusiness ? '1-2-1 Suites' : '3-3-3 Main Cabin'}
        </span>
      </div>

      {/* Column Letter Labels */}
      <div className="flex items-center justify-center gap-1 sm:gap-2 mb-2 px-6 text-[10px] font-mono font-medium text-[#8a8278]">
        {/* Left window indicator */}
        <span className="w-5 text-center text-[8px] uppercase tracking-wider text-[#8a8278]">
          WIN
        </span>

        {/* Left block letters */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {columns.left.map((letter) => (
            <div
              key={`hdr-${letter}`}
              className={`${
                isBusiness ? 'w-12 sm:w-14' : 'w-9 sm:w-10'
              } text-center`}
            >
              {letter}
            </div>
          ))}
        </div>

        {/* Aisle 1 */}
        <div className="w-7 sm:w-9 text-center text-[8px] uppercase tracking-wider text-[#8a8278]">
          AISLE
        </div>

        {/* Center block letters */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {columns.center.map((letter) => (
            <div
              key={`hdr-${letter}`}
              className={`${
                isBusiness ? 'w-12 sm:w-14' : 'w-9 sm:w-10'
              } text-center`}
            >
              {letter}
            </div>
          ))}
        </div>

        {/* Aisle 2 */}
        <div className="w-7 sm:w-9 text-center text-[8px] uppercase tracking-wider text-[#8a8278]">
          AISLE
        </div>

        {/* Right block letters */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {columns.right.map((letter) => (
            <div
              key={`hdr-${letter}`}
              className={`${
                isBusiness ? 'w-12 sm:w-14' : 'w-9 sm:w-10'
              } text-center`}
            >
              {letter}
            </div>
          ))}
        </div>

        {/* Right window indicator */}
        <span className="w-5 text-center text-[8px] uppercase tracking-wider text-[#8a8278]">
          WIN
        </span>
      </div>

      {/* Rows */}
      <div className="space-y-2">
        {rows.map((rowNum) => {
          const isExit = exitRows.includes(rowNum);
          const isWing =
            wingRows && rowNum >= wingRows.startRow && rowNum <= wingRows.endRow;

          return (
            <div key={`row-${rowNum}`} className="relative">
              {/* Exit Row Header */}
              {isExit && (
                <div className="flex items-center justify-between my-2 px-3 py-1 rounded-[6px] bg-[#1c1815] border border-[#d97a2c]/30 text-[#d97a2c] text-[10px]">
                  <div className="flex items-center gap-1.5 font-mono uppercase tracking-wider">
                    <DoorOpen className="w-3.5 h-3.5 text-[#d97a2c]" />
                    Emergency Exit Row {rowNum} — Extra Legroom
                  </div>
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[rgba(217,122,44,0.14)] text-[#d97a2c]">
                    +15 cm
                  </span>
                </div>
              )}

              {/* Row Grid */}
              <div
                className={`relative flex items-center justify-center gap-1 sm:gap-2 py-1 px-2 rounded-[6px] transition-colors ${
                  isExit
                    ? 'bg-[#1c1815]/60'
                    : isWing
                    ? 'bg-[#1c1815]/30'
                    : 'hover:bg-[#1c1815]/40'
                }`}
              >
                {/* Left Fuselage Oval Passenger Window */}
                <div
                  className="w-5 flex items-center justify-center"
                  title={`Row ${rowNum} Window (Port)`}
                >
                  <div className="w-2 h-4 rounded-full border border-[rgba(236,230,220,0.14)] bg-[#1c1815] shadow-inner" />
                </div>

                {/* Left Block */}
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {columns.left.map((letter) => {
                    const seat = seatMap.get(`${rowNum}-${letter}`);
                    if (!seat) {
                      return (
                        <div
                          key={`empty-${rowNum}-${letter}`}
                          className={isBusiness ? 'w-12 sm:w-14' : 'w-9 sm:w-10'}
                        />
                      );
                    }
                    return (
                      <SeatComponent
                        key={seat.id}
                        seat={seat}
                        isSelectedByMe={selectedSeatId === seat.id}
                        isHolding={isHolding}
                        onSelect={onSeatSelect}
                      />
                    );
                  })}
                </div>

                {/* Left Aisle with Row Number Badge */}
                <div className="w-7 sm:w-9 flex items-center justify-center">
                  <span className="font-mono text-[10px] text-[#8a8278] px-1 py-0.5 rounded-[3px] bg-[#1c1815] border border-[rgba(236,230,220,0.06)]">
                    {rowNum}
                  </span>
                </div>

                {/* Center Block */}
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {columns.center.map((letter) => {
                    const seat = seatMap.get(`${rowNum}-${letter}`);
                    if (!seat) {
                      return (
                        <div
                          key={`empty-${rowNum}-${letter}`}
                          className={isBusiness ? 'w-12 sm:w-14' : 'w-9 sm:w-10'}
                        />
                      );
                    }
                    return (
                      <SeatComponent
                        key={seat.id}
                        seat={seat}
                        isSelectedByMe={selectedSeatId === seat.id}
                        isHolding={isHolding}
                        onSelect={onSeatSelect}
                      />
                    );
                  })}
                </div>

                {/* Right Aisle with Row Number Badge */}
                <div className="w-7 sm:w-9 flex items-center justify-center">
                  <span className="font-mono text-[10px] text-[#8a8278] px-1 py-0.5 rounded-[3px] bg-[#1c1815] border border-[rgba(236,230,220,0.06)]">
                    {rowNum}
                  </span>
                </div>

                {/* Right Block */}
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {columns.right.map((letter) => {
                    const seat = seatMap.get(`${rowNum}-${letter}`);
                    if (!seat) {
                      return (
                        <div
                          key={`empty-${rowNum}-${letter}`}
                          className={isBusiness ? 'w-12 sm:w-14' : 'w-9 sm:w-10'}
                        />
                      );
                    }
                    return (
                      <SeatComponent
                        key={seat.id}
                        seat={seat}
                        isSelectedByMe={selectedSeatId === seat.id}
                        isHolding={isHolding}
                        onSelect={onSeatSelect}
                      />
                    );
                  })}
                </div>

                {/* Right Fuselage Oval Passenger Window */}
                <div
                  className="w-5 flex items-center justify-center"
                  title={`Row ${rowNum} Window (Starboard)`}
                >
                  <div className="w-2 h-4 rounded-full border border-[rgba(236,230,220,0.14)] bg-[#1c1815] shadow-inner" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
