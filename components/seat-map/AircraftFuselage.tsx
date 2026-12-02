'use client';

import React from 'react';
import { CabinSection } from './CabinSection';
import type { SeatWithState } from '@/app/actions/seat-actions';
import { Coffee, ShieldCheck } from 'lucide-react';

interface AircraftFuselageProps {
  aircraftModel: string;
  seats: SeatWithState[];
  selectedSeatIds: Set<string>;
  isHolding: boolean;
  onSeatSelect: (seat: SeatWithState) => void;
  filterCabin?: 'ALL' | 'BUSINESS' | 'ECONOMY';
}

export const AircraftFuselage: React.FC<AircraftFuselageProps> = ({
  aircraftModel,
  seats,
  selectedSeatIds,
  isHolding,
  onSeatSelect,
  filterCabin = 'ALL',
}) => {
  const businessRows = [1, 2, 3, 4];
  const economyRows = [10, 11, 12, 13, 14, 15, 16, 17, 18];

  const businessSeats = seats.filter((s) => s.class === 'BUSINESS');
  const economySeats = seats.filter((s) => s.class === 'ECONOMY');

  return (
    <div className="relative mx-auto min-w-[500px] max-w-2xl py-4 select-none">
      {/* Flight Deck Nose */}
      <div className="relative flex flex-col items-center">
        <div className="w-16 h-7 rounded-t-full bg-white border-t border-x border-[#0F1A2E]/15" />
        <div className="relative -mt-1 w-36 h-11 rounded-t-2xl bg-white border-t border-x border-[#0F1A2E]/15 flex items-center justify-center">
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-4 rounded-tl-md bg-[#0F1A2E]/15 border border-[#0F1A2E]/20" />
            <div className="w-8 h-5 rounded-t-xs bg-[#0F1A2E]/15 border border-[#0F1A2E]/20" />
            <div className="w-6 h-4 rounded-tr-md bg-[#0F1A2E]/15 border border-[#0F1A2E]/20" />
          </div>
          <span className="sr-only">Flight Deck</span>
        </div>

        <div className="w-full flex items-center justify-between px-4 py-1.5 text-[10px] font-mono text-[#4B5565]">
          <span className="bg-white border border-[#0F1A2E]/12 px-2 py-0.5 rounded font-semibold text-[#E84D22]">
            EXIT L1
          </span>
          <span className="uppercase tracking-wider">Forward Galley</span>
          <span className="bg-white border border-[#0F1A2E]/12 px-2 py-0.5 rounded font-semibold text-[#E84D22]">
            EXIT R1
          </span>
        </div>
      </div>

      {/* Main Fuselage Card */}
      <div className="relative rounded-2xl border border-[#0F1A2E]/15 bg-white p-3 sm:p-5 shadow-[0_8px_28px_-16px_rgba(15,26,46,0.18)]">
        {(filterCabin === 'ALL' || filterCabin === 'BUSINESS') && (
          <CabinSection
            cabinClass="BUSINESS"
            title="Executive Suite"
            subtitle="1-2-1 Direct Aisle Access"
            rows={businessRows}
            seats={businessSeats}
            selectedSeatIds={selectedSeatIds}
            isHolding={isHolding}
            onSeatSelect={onSeatSelect}
          />
        )}

        {filterCabin === 'ALL' && (
          <div className="my-5">
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F4F3EF] border border-[#0F1A2E]/10 text-[#4B5565] text-xs">
              <span className="font-mono text-[10px] font-semibold text-[#E84D22] bg-white border border-[#0F1A2E]/10 px-2 py-0.5 rounded">
                EXIT L2
              </span>

              <div className="flex items-center gap-3 text-[11px] font-medium text-[#0F1A2E]">
                <span className="flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-[#E84D22]" />
                  Galley
                </span>
                <span className="text-[#4B5565]">•</span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#4B5565]" />
                  Lavatories
                </span>
              </div>

              <span className="font-mono text-[10px] font-semibold text-[#E84D22] bg-white border border-[#0F1A2E]/10 px-2 py-0.5 rounded">
                EXIT R2
              </span>
            </div>
          </div>
        )}

        {(filterCabin === 'ALL' || filterCabin === 'ECONOMY') && (
          <CabinSection
            cabinClass="ECONOMY"
            title="Main Cabin"
            subtitle="3-3-3 Standard Seating"
            rows={economyRows}
            seats={economySeats}
            selectedSeatIds={selectedSeatIds}
            isHolding={isHolding}
            onSeatSelect={onSeatSelect}
            exitRows={[15]}
            wingRows={{ startRow: 12, endRow: 16 }}
          />
        )}

        <div className="mt-5 flex items-center justify-between px-4 py-2 rounded-lg bg-[#F4F3EF] border border-[#0F1A2E]/10 text-[10px] font-mono text-[#4B5565]">
          <span className="font-semibold text-[#E84D22] bg-white border border-[#0F1A2E]/10 px-2 py-0.5 rounded">
            EXIT L3
          </span>
          <span className="uppercase tracking-wider">Aft Facilities</span>
          <span className="font-semibold text-[#E84D22] bg-white border border-[#0F1A2E]/10 px-2 py-0.5 rounded">
            EXIT R3
          </span>
        </div>
      </div>

      {/* Tail Cone */}
      <div className="relative flex flex-col items-center mt-1">
        <div className="px-4 h-8 rounded-b-xl bg-white border-b border-x border-[#0F1A2E]/15 flex items-center justify-center">
          <span className="font-mono text-xs font-medium text-[#4B5565]">
            {aircraftModel}
          </span>
        </div>
        <div className="w-8 h-4 bg-white rounded-b-full border-b border-x border-[#0F1A2E]/15" />
      </div>
    </div>
  );
};
