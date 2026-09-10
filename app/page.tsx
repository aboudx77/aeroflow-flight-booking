import { db } from '@/db';
import { flights, airports, seats, aircraftLayouts } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { FlightSearchPortal, type FlightCardData, type AirportOption } from '@/components/search/FlightSearchPortal';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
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

    const layout = f.aircraftLayoutId ? layoutMap.get(f.aircraftLayoutId) : null;
    const aircraftModel = layout?.aircraftModel || 'Boeing 787-9 Dreamliner';

    const flightSeats = seatsByFlight.get(f.id) || [];
    const availableSeats = flightSeats.filter((s) => s.status === 'AVAILABLE');
    const businessAvailable = availableSeats.filter((s) => s.class === 'BUSINESS').length;
    const economyAvailable = availableSeats.filter((s) => s.class === 'ECONOMY').length;

    return {
      id: f.id,
      flightNumber: f.flightNumber,
      departureTime: f.departureTime.toISOString(),
      arrivalTime: f.arrivalTime.toISOString(),
      basePrice: f.basePrice,
      aircraftModel,
      origin: {
        id: orig.id,
        code: orig.code,
        name: orig.name,
        city: orig.city,
        country: orig.country,
      },
      destination: {
        id: dest.id,
        code: dest.code,
        name: dest.name,
        city: dest.city,
        country: dest.country,
      },
      totalSeats: flightSeats.length,
      availableSeats: availableSeats.length,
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
}
