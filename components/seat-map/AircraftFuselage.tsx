'use client';

import React from 'react';
import { CabinSection } from './CabinSection';
import type { SeatWithState } from '@/app/actions/seat-actions';
import { Coffee, ShieldCheck } from 'lucide-react';

interface AircraftFuselageProps {
  aircraftModel: string;
  seats: SeatWithState[];
  selectedSeatId: string | null;
  isHolding: boolean;
  onSeatSelect: (seat: SeatWithState) => void;
  filterCabin?: 'ALL' | 'BUSINESS' | 'ECONOMY';
}

export const AircraftFuselage: React.FC<AircraftFuselageProps> = ({
  aircraftModel,
  seats,
  selectedSeatId,
  isHolding,
  onSeatSelect,
  filterCabin = 'ALL',
}) => {
  const businessRows = [1, 2, 3, 4];
  const economyRows = [10, 11, 12, 13, 14, 15, 16, 17, 18];

  const businessSeats = seats.filter((s) => s.class === 'BUSINESS');
  const economySeats = seats.filter((s) => s.class === 'ECONOMY');

  return (
    <div className="relative mx-auto max-w-2xl py-6 select-none">
      {/* Aerodynamic Cockpit Nose Section */}
      <div className="relative flex flex-col items-center">
        {/* Radar Dome Nose Tip */}
        <div className="w-16 h-8 rounded-t-full bg-[#1c1815] border-t border-x border-[rgba(236,230,220,0.12)] shadow-md" />

        {/* Cockpit Windshield */}
        <div className="relative -mt-1 w-36 h-12 rounded-t-2xl bg-[#1c1815] border-t border-x border-[rgba(236,230,220,0.10)] flex items-center justify-center overflow-hidden">
          {/* Cockpit Glass Panes with subtle sepia warmth */}
          <div className="flex items-center gap-1.5 opacity-70">
            <div className="w-6 h-5 rounded-tl-lg bg-[#262220] border border-[rgba(236,230,220,0.18)]" />
            <div className="w-8 h-6 rounded-t-sm bg-[#262220] border border-[rgba(236,230,220,0.18)]" />
            <div className="w-6 h-5 rounded-tr-lg bg-[#262220] border border-[rgba(236,230,220,0.18)]" />
          </div>
          <span className="absolute bottom-1 font-mono text-[8px] uppercase tracking-widest text-[#8a8278]">
            FLIGHT DECK
          </span>
        </div>

        {/* Front Exit Doors (L1 / R1) */}
        <div className="w-full flex items-center justify-between px-4 py-1 text-[9px] font-mono text-[#8a8278]">
          <span className="bg-[#1c1815] border border-[rgba(236,230,220,0.08)] px-2 py-0.5 rounded text-[#d97a2c]">
            EXIT L1
          </span>
          <span className="text-[10px] tracking-widest uppercase font-mono text-[#8a8278]">
            Forward Galley & Lavatory
          </span>
          <span className="bg-[#1c1815] border border-[rgba(236,230,220,0.08)] px-2 py-0.5 rounded text-[#d97a2c]">
            EXIT R1
          </span>
        </div>
      </div>

      {/* Main Fuselage Body Container */}
      <div className="relative rounded-[10px] border border-[rgba(236,230,220,0.10)] bg-[#15110e] p-3 sm:p-5 shadow-[rgba(0,0,0,0.4)_0_1px_0_inset,rgba(0,0,0,0.5)_0_8px_24px_-12px]">
        {/* Subtle Warm Inset Highlight */}
        <div className="absolute inset-0 rounded-[10px] border-t border-[rgba(236,230,220,0.08)] pointer-events-none" />

        {/* Wings Backdrop Decoration */}
        <div className="pointer-events-none absolute top-1/2 left-0 right-0 -translate-y-12 flex justify-between z-0 opacity-40">
          {/* Port Wing */}
          <div className="relative -ml-16 sm:-ml-24 w-20 sm:w-28 h-48 border-t border-l border-[rgba(236,230,220,0.08)] bg-gradient-to-br from-[#1c1815] to-transparent -skew-y-12 rounded-tl-2xl">
            <div className="absolute top-2 left-2 w-2 h-2 rounded-full bg-[#d97a2c] animate-pulse" />
            <span className="absolute bottom-4 left-3 font-mono text-[9px] text-[#8a8278] -rotate-90">
              PORT WING
            </span>
          </div>

          {/* Starboard Wing */}
          <div className="relative -mr-16 sm:-mr-24 w-20 sm:w-28 h-48 border-t border-r border-[rgba(236,230,220,0.08)] bg-gradient-to-bl from-[#1c1815] to-transparent skew-y-12 rounded-tr-2xl">
            <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#d97a2c] animate-pulse" />
            <span className="absolute bottom-4 right-3 font-mono text-[9px] text-[#8a8278] rotate-90">
              STARBOARD
            </span>
          </div>
        </div>

        {/* 1. Business Class Section */}
        {(filterCabin === 'ALL' || filterCabin === 'BUSINESS') && (
          <CabinSection
            cabinClass="BUSINESS"
            title="Executive Suite"
            subtitle="Spacious 1-2-1 Direct Aisle Access"
            rows={businessRows}
            seats={businessSeats}
            selectedSeatId={selectedSeatId}
            isHolding={isHolding}
            onSeatSelect={onSeatSelect}
          />
        )}

        {/* Mid-Cabin Galley, Lavatory & Exit 2 Divider */}
        {filterCabin === 'ALL' && (
          <div className="my-6 relative z-10">
            <div className="flex items-center justify-between px-3 py-2 rounded-[6px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] text-[#8a8278] text-xs">
              <span className="font-mono text-[10px] text-[#d97a2c] bg-[#15110e] border border-[#d97a2c]/20 px-2 py-0.5 rounded-[3px]">
                EXIT L2
              </span>

              <div className="flex items-center gap-4 text-[11px]">
                <span className="flex items-center gap-1.5 text-[#ece6dc]">
                  <Coffee className="w-3.5 h-3.5 text-[#d97a2c]" />
                  AeroFlow Galley
                </span>
                <span className="text-[#8a8278]">•</span>
                <span className="flex items-center gap-1.5 text-[#ece6dc]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8a8278]" />
                  Lavatories
                </span>
              </div>

              <span className="font-mono text-[10px] text-[#d97a2c] bg-[#15110e] border border-[#d97a2c]/20 px-2 py-0.5 rounded-[3px]">
                EXIT R2
              </span>
            </div>
          </div>
        )}

        {/* 2. Economy Class Section */}
        {(filterCabin === 'ALL' || filterCabin === 'ECONOMY') && (
          <CabinSection
            cabinClass="ECONOMY"
            title="Main Cabin"
            subtitle="3-3-3 Seating with Generous Recline"
            rows={economyRows}
            seats={economySeats}
            selectedSeatId={selectedSeatId}
            isHolding={isHolding}
            onSeatSelect={onSeatSelect}
            exitRows={[15]}
            wingRows={{ startRow: 12, endRow: 16 }}
          />
        )}

        {/* Rear Aft Galley & Lavatory */}
        <div className="mt-6 flex items-center justify-between px-4 py-2 rounded-[6px] bg-[#1c1815] border border-[rgba(236,230,220,0.08)] text-[10px] font-mono text-[#8a8278]">
          <span className="text-[#d97a2c] bg-[#15110e] border border-[#d97a2c]/20 px-2 py-0.5 rounded-[3px]">
            EXIT L3
          </span>
          <span className="font-mono uppercase tracking-wider text-[#8a8278]">
            Aft Galley & Facilities
          </span>
          <span className="text-[#d97a2c] bg-[#15110e] border border-[#d97a2c]/20 px-2 py-0.5 rounded-[3px]">
            EXIT R3
          </span>
        </div>
      </div>

      {/* Aerodynamic Aircraft Tail Cone */}
      <div className="relative flex flex-col items-center mt-1">
        <div className="w-32 h-8 rounded-b-[10px] bg-[#1c1815] border-b border-x border-[rgba(236,230,220,0.10)] flex items-center justify-center">
          <span className="font-display-italic text-sm text-[#8a8278]">
            {aircraftModel}
          </span>
        </div>
        <div className="w-8 h-5 bg-[#1c1815] rounded-b-full border-b border-x border-[rgba(236,230,220,0.10)] shadow-lg" />
      </div>
    </div>
  );
};
