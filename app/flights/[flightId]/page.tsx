import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getFlightCabinDataAction,
  type FlightCabinData,
} from '@/app/actions/seat-actions';
import { FlightSeatBookingView } from '@/components/seat-map/FlightSeatBookingView';
import { db } from '@/db';
import { flights, airports } from '@/db/schema';
import {
  DEMO_AIRPORTS,
  DEMO_FLIGHT_DEFINITIONS,
  isDemoFlightId,
  isValidUuid,
} from '@/lib/demo-data';
import { isDatabaseConfigured } from '@/lib/runtime-mode';
import { eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ flightId: string }>;
}): Promise<Metadata> {
  const { flightId } = await params;

  const demoFlight = DEMO_FLIGHT_DEFINITIONS.find((f) => f.id === flightId);
  if (demoFlight) {
    const airportMap = new Map(DEMO_AIRPORTS.map((a) => [a.code, a]));
    const orig = airportMap.get(demoFlight.originCode);
    const dest = airportMap.get(demoFlight.destinationCode);
    const title = `${demoFlight.flightNumber} • ${orig?.city || demoFlight.originCode} to ${dest?.city || demoFlight.destinationCode} | AeroFlow`;
    const description = `Select Business Suite or Main Economy seats on flight ${demoFlight.flightNumber} (${demoFlight.originCode} → ${demoFlight.destinationCode}) with 10-minute atomic seat locking.`;
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: ['/hero-aeroflow.jpg'],
      },
    };
  }

  if (isValidUuid(flightId) && isDatabaseConfigured()) {
    try {
      const [flight] = await db
        .select()
        .from(flights)
        .where(eq(flights.id, flightId))
        .limit(1);
      if (flight) {
        const allAirports = await db.select().from(airports);
        const map = new Map(allAirports.map((a) => [a.id, a]));
        const orig = map.get(flight.originId);
        const dest = map.get(flight.destinationId);
        const title = `${flight.flightNumber} • ${orig?.city || 'Origin'} to ${dest?.city || 'Destination'} | AeroFlow`;
        const description = `Select cabin seats on AeroFlow flight ${flight.flightNumber} with real-time 10-minute Redis locking.`;
        return {
          title,
          description,
          openGraph: {
            title,
            description,
            images: ['/hero-aeroflow.jpg'],
          },
        };
      }
    } catch {
      // Fallback to generic metadata below
    }
  }

  return {
    title: 'Flight Not Found | AeroFlow',
    description: 'The requested flight or route could not be found.',
  };
}

function getDemoFlightsSummaryList() {
  const airportMap = new Map(DEMO_AIRPORTS.map((a) => [a.code, a]));
  return DEMO_FLIGHT_DEFINITIONS.map((f) => ({
    id: f.id,
    flightNumber: f.flightNumber,
    route: `${airportMap.get(f.originCode)?.code || f.originCode} → ${
      airportMap.get(f.destinationCode)?.code || f.destinationCode
    }`,
  }));
}

export default async function FlightSeatPage({
  params,
}: {
  params: Promise<{ flightId: string }>;
}) {
  const { flightId } = await params;

  const demoMatch = isDemoFlightId(flightId);
  const validUuid = isValidUuid(flightId);

  // Immediately return 404 for malformed IDs instead of letting PostgreSQL throw 500
  if (!demoMatch && !validUuid) {
    notFound();
  }

  if (demoMatch) {
    const demoData = await getFlightCabinDataAction(flightId);
    if (!demoData) {
      notFound();
    }
    return (
      <FlightSeatBookingView
        initialData={demoData}
        allFlightsList={getDemoFlightsSummaryList()}
      />
    );
  }

  if (!isDatabaseConfigured()) {
    notFound();
  }

  let initialData: FlightCabinData | null = null;
  const [allFlights, allAirports, cabinData] = await Promise.all([
    db.select().from(flights),
    db.select().from(airports),
    getFlightCabinDataAction(flightId),
  ]);

  initialData = cabinData;
  if (!initialData) {
    notFound();
  }

  const airportMap = new Map(allAirports.map((a) => [a.id, a]));
  const flightList = allFlights.map((f) => {
    const orig = airportMap.get(f.originId)?.code || 'DXB';
    const dest = airportMap.get(f.destinationId)?.code || 'LHR';
    return {
      id: f.id,
      flightNumber: f.flightNumber,
      route: `${orig} → ${dest}`,
    };
  });

  return (
    <FlightSeatBookingView
      initialData={initialData}
      allFlightsList={flightList}
    />
  );
}
