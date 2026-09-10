import { db } from '@/db';
import { flights, airports, seats, aircraftLayouts } from '@/db/schema';
import { FlightSearchPortal, type FlightCardData, type AirportOption } from '@/components/search/FlightSearchPortal';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    // Fetch all airports
    const allAirports = await db.select().from(airports);
    const airportMap = new Map(allAirports.map((a) => [a.id, a]));

    const airportsList: AirportOption[] = allAirports.map((a) => ({
      id: a.id,
      code: a.code,
      city: a.city,
      name: a.name,
      country: a.country,
    }));

    // Fetch all flights
    const allFlights = await db.select().from(flights);

    // Fetch all aircraft layouts
    const allLayouts = await db.select().from(aircraftLayouts);
    const layoutMap = new Map(allLayouts.map((l) => [l.id, l]));

    // Fetch all seats to compute real-time availability counts
    const allSeats = await db.select().from(seats);
    const seatsByFlight = new Map<string, typeof allSeats>();
    for (const s of allSeats) {
      const list = seatsByFlight.get(s.flightId) || [];
      list.push(s);
      seatsByFlight.set(s.flightId, list);
    }

    // Format flight card data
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
        code: 'NCE',
        name: "Nice Côte d'Azur",
        city: 'Nice',
        country: 'France',
      };
      const layout = layoutMap.get(f.aircraftLayoutId || '') || {
        aircraftModel: 'Boeing 787-9 Dreamliner',
        totalSeats: 290,
      };

      const flightSeats = seatsByFlight.get(f.id) || [];
      const availableSeats = flightSeats.filter((s) => s.status === 'AVAILABLE').length;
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

    return (
      <FlightSearchPortal
        initialFlights={flightCards}
        airportsList={airportsList}
      />
    );
  } catch (err: unknown) {
    console.error('Database connection error:', err);
    return (
      <div className="min-h-screen bg-[#15110e] text-[#ece6dc] flex items-center justify-center p-6 selection:bg-[#d97a2c]/30">
        <div className="max-w-lg w-full bg-[#1c1815] border border-[#d97a2c]/40 rounded-2xl p-8 space-y-5 shadow-2xl text-center">
          <div className="w-12 h-12 rounded-full bg-[rgba(217,122,44,0.14)] text-[#d97a2c] flex items-center justify-center mx-auto text-xl font-bold font-mono">
            !
          </div>
          <h2 className="font-display-italic text-3xl text-[#ece6dc]">
            Configuration Required in Vercel
          </h2>
          <p className="text-xs text-[#8a8278] leading-relaxed">
            AeroFlow requires your database connection string to load flights. Please ensure your environment variables are configured in Vercel.
          </p>
          <div className="text-left bg-[#15110e] border border-[rgba(236,230,220,0.08)] rounded-xl p-4 text-xs font-mono text-[#8a8278] space-y-2">
            <p className="text-[#ece6dc] font-semibold">How to add in 1 click:</p>
            <p>1. Go to <span className="text-[#d97a2c]">Vercel Dashboard → aeroflow-flight-booking</span></p>
            <p>2. Open <span className="text-[#d97a2c]">Settings → Environment Variables</span></p>
            <p>3. Copy all lines from <code className="text-[#ece6dc]">.env.local</code> and paste into Vercel</p>
            <p>4. Click <span className="text-[#ece6dc]">Save</span> and trigger a <span className="text-[#d97a2c]">Redeploy</span></p>
          </div>
        </div>
      </div>
    );
  }
}
