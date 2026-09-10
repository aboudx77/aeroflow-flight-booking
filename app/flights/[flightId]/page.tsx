import { notFound } from 'next/navigation';
import { getFlightCabinDataAction } from '@/app/actions/seat-actions';
import { FlightSeatBookingView } from '@/components/seat-map/FlightSeatBookingView';
import { db } from '@/db';
import { flights, airports } from '@/db/schema';

export const dynamic = 'force-dynamic';

export default async function FlightSeatPage({
  params,
}: {
  params: Promise<{ flightId: string }>;
}) {
  const { flightId } = await params;

  const allFlights = await db.select().from(flights);
  const allAirports = await db.select().from(airports);
  const airportMap = new Map(allAirports.map((a) => [a.id, a]));

  const flightList = allFlights.map((f) => {
    const orig = airportMap.get(f.originId)?.code || 'DXB';
    const dest = airportMap.get(f.destinationId)?.code || 'NCE';
    return {
      id: f.id,
      flightNumber: f.flightNumber,
      route: `${orig} → ${dest}`,
    };
  });

  const initialData = await getFlightCabinDataAction(flightId);

  if (!initialData) {
    notFound();
  }

  return (
    <FlightSeatBookingView
      initialData={initialData}
      allFlightsList={flightList}
    />
  );
}
