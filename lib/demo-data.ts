import { addDays, startOfDay } from 'date-fns';
import type { AirportOption, FlightCardData } from '@/components/search/FlightSearchPortal';

export interface DemoAircraftLayoutConfig {
  id: string;
  aircraftModel: string;
  totalSeats: number;
  cabins: Array<{
    cabinClass: 'BUSINESS' | 'ECONOMY';
    rows: number;
    startRow: number;
    endRow: number;
    layout: string;
    seatLetters: string[];
  }>;
  exitRows: number[];
  wingRows: { startRow: number; endRow: number };
}

export interface DemoFlightDefinition {
  id: string;
  flightNumber: string;
  originCode: string;
  destinationCode: string;
  layoutId: string;
  daysFromToday: number;
  departureHourUtc: number;
  durationHours: number;
  basePrice: string;
}

export interface DemoSeatTemplate {
  id: string;
  flightId: string;
  seatNumber: string;
  class: 'BUSINESS' | 'ECONOMY';
  baggageAllowanceKg: number;
  extraBaggagePricePerKg: string;
  initiallyBooked: boolean;
  initiallyHeldByOther: boolean;
  row: number;
  letter: string;
}

export const DEMO_AIRPORTS: AirportOption[] = [
  {
    id: 'demo-apt-dxb',
    code: 'DXB',
    name: 'Dubai International Airport',
    city: 'Dubai',
    country: 'United Arab Emirates',
  },
  {
    id: 'demo-apt-ist',
    code: 'IST',
    name: 'Istanbul Airport',
    city: 'Istanbul',
    country: 'Turkey',
  },
  {
    id: 'demo-apt-lhr',
    code: 'LHR',
    name: 'London Heathrow Airport',
    city: 'London',
    country: 'United Kingdom',
  },
  {
    id: 'demo-apt-jfk',
    code: 'JFK',
    name: 'John F. Kennedy International',
    city: 'New York',
    country: 'United States',
  },
  {
    id: 'demo-apt-cdg',
    code: 'CDG',
    name: 'Paris Charles de Gaulle Airport',
    city: 'Paris',
    country: 'France',
  },
  {
    id: 'demo-apt-doh',
    code: 'DOH',
    name: 'Hamad International Airport',
    city: 'Doha',
    country: 'Qatar',
  },
  {
    id: 'demo-apt-nce',
    code: 'NCE',
    name: "Nice Côte d'Azur Airport",
    city: 'Nice',
    country: 'France',
  },
  {
    id: 'demo-apt-hnd',
    code: 'HND',
    name: 'Tokyo Haneda International',
    city: 'Tokyo',
    country: 'Japan',
  },
];

export const DEMO_AIRCRAFT_LAYOUTS: DemoAircraftLayoutConfig[] = [
  {
    id: 'layout-b787-9',
    aircraftModel: 'Boeing 787-9 Dreamliner',
    totalSeats: 97,
    cabins: [
      {
        cabinClass: 'BUSINESS',
        rows: 4,
        startRow: 1,
        endRow: 4,
        layout: '1-2-1',
        seatLetters: ['A', 'E', 'F', 'K'],
      },
      {
        cabinClass: 'ECONOMY',
        rows: 9,
        startRow: 10,
        endRow: 18,
        layout: '3-3-3',
        seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'],
      },
    ],
    exitRows: [15],
    wingRows: { startRow: 12, endRow: 16 },
  },
  {
    id: 'layout-a350-900',
    aircraftModel: 'Airbus A350-900',
    totalSeats: 97,
    cabins: [
      {
        cabinClass: 'BUSINESS',
        rows: 4,
        startRow: 1,
        endRow: 4,
        layout: '1-2-1',
        seatLetters: ['A', 'E', 'F', 'K'],
      },
      {
        cabinClass: 'ECONOMY',
        rows: 9,
        startRow: 10,
        endRow: 18,
        layout: '3-3-3',
        seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'],
      },
    ],
    exitRows: [14],
    wingRows: { startRow: 11, endRow: 16 },
  },
  {
    id: 'layout-b777-300er',
    aircraftModel: 'Boeing 777-300ER',
    totalSeats: 97,
    cabins: [
      {
        cabinClass: 'BUSINESS',
        rows: 4,
        startRow: 1,
        endRow: 4,
        layout: '1-2-1',
        seatLetters: ['A', 'E', 'F', 'K'],
      },
      {
        cabinClass: 'ECONOMY',
        rows: 9,
        startRow: 10,
        endRow: 18,
        layout: '3-3-3',
        seatLetters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K'],
      },
    ],
    exitRows: [15],
    wingRows: { startRow: 12, endRow: 17 },
  },
];

export const DEMO_FLIGHT_DEFINITIONS: DemoFlightDefinition[] = [
  // +3 days matches FlightSearchPortal's default departure date so cards show immediately
  {
    id: 'demo-af-201',
    flightNumber: 'AF-201',
    originCode: 'DXB',
    destinationCode: 'LHR',
    layoutId: 'layout-b787-9',
    daysFromToday: 3,
    departureHourUtc: 8,
    durationHours: 7.5,
    basePrice: '430.00',
  },
  {
    id: 'demo-af-202',
    flightNumber: 'AF-202',
    originCode: 'DXB',
    destinationCode: 'IST',
    layoutId: 'layout-a350-900',
    daysFromToday: 3,
    departureHourUtc: 11,
    durationHours: 4.5,
    basePrice: '345.00',
  },
  {
    id: 'demo-af-102',
    flightNumber: 'AF-102',
    originCode: 'LHR',
    destinationCode: 'JFK',
    layoutId: 'layout-b777-300er',
    daysFromToday: 3,
    departureHourUtc: 14,
    durationHours: 8,
    basePrice: '485.00',
  },
  {
    id: 'demo-af-304',
    flightNumber: 'AF-304',
    originCode: 'CDG',
    destinationCode: 'DXB',
    layoutId: 'layout-a350-900',
    daysFromToday: 3,
    departureHourUtc: 16,
    durationHours: 6.75,
    basePrice: '410.00',
  },
  {
    id: 'demo-af-501',
    flightNumber: 'AF-501',
    originCode: 'DOH',
    destinationCode: 'LHR',
    layoutId: 'layout-b787-9',
    daysFromToday: 1,
    departureHourUtc: 9,
    durationHours: 7,
    basePrice: '460.00',
  },
  {
    id: 'demo-af-602',
    flightNumber: 'AF-602',
    originCode: 'IST',
    destinationCode: 'CDG',
    layoutId: 'layout-a350-900',
    daysFromToday: 2,
    departureHourUtc: 12,
    durationHours: 3.5,
    basePrice: '265.00',
  },
  {
    id: 'demo-af-705',
    flightNumber: 'AF-705',
    originCode: 'JFK',
    destinationCode: 'LHR',
    layoutId: 'layout-b777-300er',
    daysFromToday: 4,
    departureHourUtc: 19,
    durationHours: 7,
    basePrice: '495.00',
  },
  {
    id: 'demo-af-808',
    flightNumber: 'AF-808',
    originCode: 'DXB',
    destinationCode: 'HND',
    layoutId: 'layout-b787-9',
    daysFromToday: 5,
    departureHourUtc: 2,
    durationHours: 9.5,
    basePrice: '640.00',
  },
  {
    id: 'demo-af-209',
    flightNumber: 'AF-209',
    originCode: 'DXB',
    destinationCode: 'NCE',
    layoutId: 'layout-b787-9',
    daysFromToday: 3,
    departureHourUtc: 10,
    durationHours: 6,
    basePrice: '380.00',
  },
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export function isDemoFlightId(flightId: string): boolean {
  return DEMO_FLIGHT_DEFINITIONS.some((f) => f.id === flightId);
}

export function getDemoLayoutById(layoutId: string): DemoAircraftLayoutConfig {
  return (
    DEMO_AIRCRAFT_LAYOUTS.find((l) => l.id === layoutId) ||
    DEMO_AIRCRAFT_LAYOUTS[0]
  );
}

export function generateDemoSeatsForFlight(flightId: string): DemoSeatTemplate[] {
  const def = DEMO_FLIGHT_DEFINITIONS.find((f) => f.id === flightId);
  const layout = getDemoLayoutById(def?.layoutId || 'layout-b787-9');

  const bookedSet = new Set(['1E', '2K', '3F', '10C', '11E', '12D', '14B', '15F', '16A', '17H']);
  const heldByOtherSet = new Set(['11B', '13E']);

  const seats: DemoSeatTemplate[] = [];

  for (const cabin of layout.cabins) {
    for (let row = cabin.startRow; row <= cabin.endRow; row++) {
      for (const letter of cabin.seatLetters) {
        const seatNumber = `${row}${letter}`;
        const isBusiness = cabin.cabinClass === 'BUSINESS';
        seats.push({
          id: `${flightId}-seat-${seatNumber}`,
          flightId,
          seatNumber,
          class: cabin.cabinClass,
          baggageAllowanceKg: isBusiness ? 40 : 25,
          extraBaggagePricePerKg: isBusiness ? '10.00' : '15.00',
          initiallyBooked: bookedSet.has(seatNumber),
          initiallyHeldByOther: heldByOtherSet.has(seatNumber),
          row,
          letter,
        });
      }
    }
  }

  return seats;
}

export function getDemoFlightTimes(def: DemoFlightDefinition): {
  departureTime: Date;
  arrivalTime: Date;
} {
  const baseDay = startOfDay(new Date());
  const depDate = addDays(baseDay, def.daysFromToday);
  depDate.setHours(def.departureHourUtc, 30, 0, 0);
  const arrDate = new Date(depDate.getTime() + def.durationHours * 3600000);
  return { departureTime: depDate, arrivalTime: arrDate };
}

export function getDemoFlightCards(): FlightCardData[] {
  const airportMap = new Map(DEMO_AIRPORTS.map((a) => [a.code, a]));

  return DEMO_FLIGHT_DEFINITIONS.map((def) => {
    const origin = airportMap.get(def.originCode) || DEMO_AIRPORTS[0];
    const destination = airportMap.get(def.destinationCode) || DEMO_AIRPORTS[1];
    const layout = getDemoLayoutById(def.layoutId);
    const { departureTime, arrivalTime } = getDemoFlightTimes(def);
    const seats = generateDemoSeatsForFlight(def.id);

    const availableSeats = seats.filter(
      (s) => !s.initiallyBooked && !s.initiallyHeldByOther
    ).length;
    const businessAvailable = seats.filter(
      (s) => s.class === 'BUSINESS' && !s.initiallyBooked && !s.initiallyHeldByOther
    ).length;
    const economyAvailable = seats.filter(
      (s) => s.class === 'ECONOMY' && !s.initiallyBooked && !s.initiallyHeldByOther
    ).length;

    return {
      id: def.id,
      flightNumber: def.flightNumber,
      departureTime: departureTime.toISOString(),
      arrivalTime: arrivalTime.toISOString(),
      basePrice: def.basePrice,
      aircraftModel: layout.aircraftModel,
      origin,
      destination,
      totalSeats: layout.totalSeats,
      availableSeats,
      businessAvailable,
      economyAvailable,
    };
  });
}
