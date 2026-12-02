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
  selectedSeatIds: Set<string>;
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
  selectedSeatIds,
  isHolding,
  onSeatSelect,
  exitRows = [15],
  wingRows = { startRow: 12, endRow: 16 },
}) => {
  const isBusiness = cabinClass === 'BUSINESS';

  const seatMap = new Map<string, SeatWithState>();
  for (const s of seats) {
    seatMap.set(`${s.row}-${s.letter}`, s);
  }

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
    <div className="relative py-3">
      {/* Cabin Section Header */}
      <div className="flex items-center justify-between px-4 py-3 mb-4 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10">
        <div>
          <h3 className="text-base font-bold text-[#0F1A2E]">{title}</h3>
          <p className="text-xs text-[#4B5565]">{subtitle}</p>
        </div>

        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-white text-[#0F1A2E] border border-[#0F1A2E]/12">
          {isBusiness ? '1-2-1 Suites' : '3-3-3 Economy'}
        </span>
      </div>

      {/* Column Letter Labels */}
      <div className="flex items-center justify-center gap-1 sm:gap-2 mb-2 px-2 text-[10px] font-mono font-semibold text-[#4B5565]">
        <span className="w-4 text-center text-[9px] uppercase">W</span>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {columns.left.map((letter) => (
            <div
              key={`hdr-${letter}`}
              className={`${isBusiness ? 'w-12 sm:w-14' : 'w-10'} text-center`}
            >
              {letter}
            </div>
          ))}
        </div>

        <div className="w-6 sm:w-8 text-center text-[9px] uppercase">Aisle</div>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {columns.center.map((letter) => (
            <div
              key={`hdr-${letter}`}
              className={`${isBusiness ? 'w-12 sm:w-14' : 'w-10'} text-center`}
            >
              {letter}
            </div>
          ))}
        </div>

        <div className="w-6 sm:w-8 text-center text-[9px] uppercase">Aisle</div>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {columns.right.map((letter) => (
            <div
              key={`hdr-${letter}`}
              className={`${isBusiness ? 'w-12 sm:w-14' : 'w-10'} text-center`}
            >
              {letter}
            </div>
          ))}
        </div>

        <span className="w-4 text-center text-[9px] uppercase">W</span>
      </div>

      {/* Rows */}
      <div className="space-y-1.5">
        {rows.map((rowNum) => {
          const isExit = exitRows.includes(rowNum);
          const isWing =
            wingRows && rowNum >= wingRows.startRow && rowNum <= wingRows.endRow;

          return (
            <div key={`row-${rowNum}`} className="relative">
              {isExit && (
                <div className="flex items-center justify-between my-2 px-3 py-1.5 rounded-lg bg-[#E84D22]/10 border border-[#E84D22]/25 text-[#0F1A2E] text-[11px]">
                  <div className="flex items-center gap-1.5 font-mono font-semibold uppercase tracking-wider">
                    <DoorOpen className="w-3.5 h-3.5 text-[#E84D22]" />
                    Exit Row {rowNum} — Extra Legroom
                  </div>
                  <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-white text-[#E84D22]">
                    +15 cm
                  </span>
                </div>
              )}

              <div
                className={`relative flex items-center justify-center gap-1 sm:gap-2 py-1 px-2 rounded-lg transition-colors ${
                  isExit
                    ? 'bg-[#E84D22]/[0.04]'
                    : isWing
                    ? 'bg-[#F4F3EF]/80'
                    : 'hover:bg-[#F4F3EF]/60'
                }`}
              >
                <div
                  className="w-4 flex items-center justify-center"
                  title={`Row ${rowNum} Port Window`}
                >
                  <div className="w-1.5 h-3.5 rounded-full border border-[#0F1A2E]/20 bg-[#F4F3EF]" />
                </div>

                {/* Left Block */}
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {columns.left.map((letter) => {
                    const seat = seatMap.get(`${rowNum}-${letter}`);
                    if (!seat) {
                      return (
                        <div
                          key={`empty-${rowNum}-${letter}`}
                          className={isBusiness ? 'w-12 sm:w-14' : 'w-10'}
                        />
                      );
                    }
                    return (
                      <SeatComponent
                        key={seat.id}
                        seat={seat}
                        isSelectedByMe={selectedSeatIds.has(seat.id)}
                        isHolding={isHolding}
                        onSelect={onSeatSelect}
                      />
                    );
                  })}
                </div>

                {/* Left Aisle */}
                <div className="w-6 sm:w-8 flex items-center justify-center">
                  <span className="font-mono tabular-nums text-[10px] font-medium text-[#4B5565]">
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
                          className={isBusiness ? 'w-12 sm:w-14' : 'w-10'}
                        />
                      );
                    }
                    return (
                      <SeatComponent
                        key={seat.id}
                        seat={seat}
                        isSelectedByMe={selectedSeatIds.has(seat.id)}
                        isHolding={isHolding}
                        onSelect={onSeatSelect}
                      />
                    );
                  })}
                </div>

                {/* Right Aisle */}
                <div className="w-6 sm:w-8 flex items-center justify-center">
                  <span className="font-mono tabular-nums text-[10px] font-medium text-[#4B5565]">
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
                          className={isBusiness ? 'w-12 sm:w-14' : 'w-10'}
                        />
                      );
                    }
                    return (
                      <SeatComponent
                        key={seat.id}
                        seat={seat}
                        isSelectedByMe={selectedSeatIds.has(seat.id)}
                        isHolding={isHolding}
                        onSelect={onSeatSelect}
                      />
                    );
                  })}
                </div>

                <div
                  className="w-4 flex items-center justify-center"
                  title={`Row ${rowNum} Starboard Window`}
                >
                  <div className="w-1.5 h-3.5 rounded-full border border-[#0F1A2E]/20 bg-[#F4F3EF]" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
