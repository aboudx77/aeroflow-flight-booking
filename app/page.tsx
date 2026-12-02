import { db } from '@/db';
import { flights, airports, seats, aircraftLayouts } from '@/db/schema';
import {
  FlightSearchPortal,
  type FlightCardData,
  type AirportOption,
} from '@/components/search/FlightSearchPortal';
import { DEMO_AIRPORTS, getDemoFlightCards } from '@/lib/demo-data';
import { isDatabaseConfigured } from '@/lib/runtime-mode';

export const dynamic = 'force-dynamic';

interface HomePageData {
  flightCards: FlightCardData[];
  airportsList: AirportOption[];
  usingDemoData: boolean;
}

async function loadHomePageData(): Promise<HomePageData> {
  if (!isDatabaseConfigured()) {
    return {
      flightCards: getDemoFlightCards(),
      airportsList: DEMO_AIRPORTS,
      usingDemoData: true,
    };
  }

  try {
    const [allAirports, allFlights, allLayouts, allSeats] = await Promise.all([
      db.select().from(airports),
      db.select().from(flights),
      db.select().from(aircraftLayouts),
      db.select().from(seats),
    ]);

    const airportMap = new Map(allAirports.map((a) => [a.id, a]));
    const airportsList: AirportOption[] = allAirports.map((a) => ({
      id: a.id,
      code: a.code,
      city: a.city,
      name: a.name,
      country: a.country,
    }));

    const layoutMap = new Map(allLayouts.map((l) => [l.id, l]));
    const seatsByFlight = new Map<string, typeof allSeats>();
    for (const s of allSeats) {
      const list = seatsByFlight.get(s.flightId) || [];
      list.push(s);
      seatsByFlight.set(s.flightId, list);
    }

    const flightCards: FlightCardData[] = allFlights.map((f) => {
      const orig = airportMap.get(f.originId) || {
        id: f.originId,
        code: 'DXB',
        name: 'Dubai International',
        city: 'Dubai',
        country: 'UAE',
      };
      const dest = airportMap.get(f.destinationId) || {
        id: f.destinationId,
        code: 'LHR',
        name: 'London Heathrow',
        city: 'London',
        country: 'UK',
      };
      const layout = layoutMap.get(f.aircraftLayoutId || '') || {
        aircraftModel: 'Boeing 787-9 Dreamliner',
        totalSeats: 290,
      };

      const flightSeats = seatsByFlight.get(f.id) || [];
      const availableSeats = flightSeats.filter(
        (s) => s.status === 'AVAILABLE'
      ).length;
      const businessAvailable = flightSeats.filter(
        (s) => s.class === 'BUSINESS' && s.status === 'AVAILABLE'
      ).length;
      const economyAvailable = flightSeats.filter(
        (s) => s.class === 'ECONOMY' && s.status === 'AVAILABLE'
      ).length;

      return {
        id: f.id,
        flightNumber: f.flightNumber,
        departureTime: f.departureTime.toISOString(),
        arrivalTime: f.arrivalTime.toISOString(),
        basePrice: f.basePrice,
        aircraftModel: layout.aircraftModel,
        origin: orig,
        destination: dest,
        totalSeats: layout.totalSeats,
        availableSeats,
        businessAvailable,
        economyAvailable,
      };
    });

    if (flightCards.length === 0) {
      return {
        flightCards: getDemoFlightCards(),
        airportsList: DEMO_AIRPORTS,
        usingDemoData: true,
      };
    }

    return {
      flightCards,
      airportsList,
      usingDemoData: false,
    };
  } catch (err: unknown) {
    console.warn(
      '⚠️ [HomePage] Live database unavailable, serving Interactive Demo Mode:',
      err instanceof Error ? err.message : err
    );
    return {
      flightCards: getDemoFlightCards(),
      airportsList: DEMO_AIRPORTS,
      usingDemoData: true,
    };
  }
}

export default async function HomePage() {
  const { flightCards, airportsList, usingDemoData } = await loadHomePageData();

  return (
    <>
      {usingDemoData && (
        <div className="bg-[#0F1A2E] text-[#F4F3EF] border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-[#E84D22]" />
              <span className="font-mono font-semibold uppercase tracking-wider">
                Interactive Demo Mode
              </span>
              <span className="text-[#D8E0EE] hidden sm:inline">
                — Showing simulated carrier schedules with live in-memory seat locking.
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#D8E0EE]">
              {flightCards.length} demo routes active
            </span>
          </div>
        </div>
      )}
      <FlightSearchPortal
        initialFlights={flightCards}
        airportsList={airportsList}
      />
    </>
  );
}
