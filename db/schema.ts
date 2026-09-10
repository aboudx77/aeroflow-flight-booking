import { relations, sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  vector,
} from 'drizzle-orm/pg-core';

// ==========================================
// Enums
// ==========================================

export const seatClassEnum = pgEnum('seat_class', ['ECONOMY', 'BUSINESS']);

export const seatStatusEnum = pgEnum('seat_status', [
  'AVAILABLE',
  'LOCKED',
  'BOOKED',
]);

export const bookingStatusEnum = pgEnum('booking_status', [
  'PENDING',
  'CONFIRMED',
  'CANCELLED',
]);

// ==========================================
// Interface Types
// ==========================================

export interface SeatConfigurationCabin {
  cabinClass: 'ECONOMY' | 'BUSINESS';
  rows: number;
  layout: string; // e.g. "3-3-3" or "2-4-2"
  seatLetters: string[];
}

export interface SeatConfiguration {
  cabins: SeatConfigurationCabin[];
  exitRows?: number[];
  wings?: { startRow: number; endRow: number };
}

// ==========================================
// 1. Airports Table
// ==========================================

export const airports = pgTable(
  'airports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 3 }).notNull().unique(), // IATA 3-letter airport code (e.g. 'JFK', 'LHR')
    name: varchar('name', { length: 255 }).notNull(),
    city: varchar('city', { length: 100 }).notNull(),
    country: varchar('country', { length: 100 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('airports_city_country_idx').on(table.city, table.country),
  ]
);

// ==========================================
// 2. Aircraft Layouts Table
// ==========================================

export const aircraftLayouts = pgTable('aircraft_layouts', {
  id: uuid('id').defaultRandom().primaryKey(),
  aircraftModel: varchar('aircraft_model', { length: 100 }).notNull(), // e.g. 'Boeing 787-9 Dreamliner'
  totalSeats: integer('total_seats').notNull(),
  seatConfiguration: jsonb('seat_configuration')
    .$type<SeatConfiguration>()
    .notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// ==========================================
// 3. Flights Table
// ==========================================

export const flights = pgTable(
  'flights',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    flightNumber: varchar('flight_number', { length: 20 }).notNull(), // e.g. 'AF-101'
    originId: uuid('origin_id')
      .notNull()
      .references(() => airports.id, { onDelete: 'restrict' }),
    destinationId: uuid('destination_id')
      .notNull()
      .references(() => airports.id, { onDelete: 'restrict' }),
    aircraftLayoutId: uuid('aircraft_layout_id').references(
      () => aircraftLayouts.id,
      { onDelete: 'set null' }
    ),
    departureTime: timestamp('departure_time', { withTimezone: true }).notNull(),
    arrivalTime: timestamp('arrival_time', { withTimezone: true }).notNull(),
    basePrice: numeric('base_price', { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('flights_origin_id_idx').on(table.originId),
    index('flights_destination_id_idx').on(table.destinationId),
    index('flights_departure_time_idx').on(table.departureTime),
    index('flights_search_idx').on(
      table.originId,
      table.destinationId,
      table.departureTime
    ),
  ]
);

// ==========================================
// 4. Seats Table
// ==========================================

export const seats = pgTable(
  'seats',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    flightId: uuid('flight_id')
      .notNull()
      .references(() => flights.id, { onDelete: 'cascade' }),
    seatNumber: varchar('seat_number', { length: 10 }).notNull(), // e.g. '12A', '1K'
    class: seatClassEnum('class').notNull().default('ECONOMY'),
    baggageAllowanceKg: integer('baggage_allowance_kg').notNull().default(20),
    extraBaggagePricePerKg: numeric('extra_baggage_price_per_kg', {
      precision: 10,
      scale: 2,
    })
      .notNull()
      .default('0.00'),
    status: seatStatusEnum('status').notNull().default('AVAILABLE'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('seats_flight_seat_number_unique').on(
      table.flightId,
      table.seatNumber
    ),
    index('seats_flight_status_idx').on(table.flightId, table.status),
  ]
);

// ==========================================
// 5. Bookings Table
// ==========================================

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pnr: varchar('pnr', { length: 10 }).notNull().unique(), // Unique Passenger Name Record (e.g. 'AF89XK')
    flightId: uuid('flight_id')
      .notNull()
      .references(() => flights.id, { onDelete: 'restrict' }),
    userId: varchar('user_id', { length: 256 }).notNull(), // Clerk User ID (e.g. 'user_2...')
    totalPrice: numeric('total_price', { precision: 10, scale: 2 }).notNull(),
    status: bookingStatusEnum('status').notNull().default('PENDING'),
    stripePaymentIntentId: varchar('stripe_payment_intent_id', {
      length: 256,
    }).unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('bookings_user_id_idx').on(table.userId),
    index('bookings_flight_id_idx').on(table.flightId),
    index('bookings_status_idx').on(table.status),
    index('bookings_stripe_pi_idx').on(table.stripePaymentIntentId),
  ]
);

// ==========================================
// 6. Passengers Table
// ==========================================

export const passengers = pgTable(
  'passengers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    fullName: varchar('full_name', { length: 255 }).notNull(),
    passportNumber: varchar('passport_number', { length: 50 }).notNull(),
    selectedSeatId: uuid('selected_seat_id')
      .notNull()
      .references(() => seats.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('passengers_booking_id_idx').on(table.bookingId),
    index('passengers_selected_seat_id_idx').on(table.selectedSeatId),
  ]
);

// ==========================================
// 7. Destination Guides (pgvector)
// ==========================================

export const destinationGuides = pgTable(
  'destination_guides',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    city: varchar('city', { length: 100 }).notNull(),
    country: varchar('country', { length: 100 }).notNull(),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: 1536 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('destination_guides_city_country_idx').on(table.city, table.country),
    // HNSW index with cosine distance operator for OpenAI 1536-dim embeddings
    index('destination_guides_embedding_hnsw_idx').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops')
    ),
  ]
);

// ==========================================
// 8. Processed Events (Stripe Webhook Idempotency)
// ==========================================

export const processedEvents = pgTable('processed_events', {
  id: varchar('id', { length: 256 }).primaryKey(), // Stripe event ID (e.g. 'evt_1Nq9...')
  processedAt: timestamp('processed_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ==========================================
// Relations
// ==========================================

export const airportsRelations = relations(airports, ({ many }) => ({
  originFlights: many(flights, { relationName: 'originFlights' }),
  destinationFlights: many(flights, { relationName: 'destinationFlights' }),
}));

export const aircraftLayoutsRelations = relations(aircraftLayouts, ({ many }) => ({
  flights: many(flights),
}));

export const flightsRelations = relations(flights, ({ one, many }) => ({
  origin: one(airports, {
    fields: [flights.originId],
    references: [airports.id],
    relationName: 'originFlights',
  }),
  destination: one(airports, {
    fields: [flights.destinationId],
    references: [airports.id],
    relationName: 'destinationFlights',
  }),
  aircraftLayout: one(aircraftLayouts, {
    fields: [flights.aircraftLayoutId],
    references: [aircraftLayouts.id],
  }),
  seats: many(seats),
  bookings: many(bookings),
}));

export const seatsRelations = relations(seats, ({ one, many }) => ({
  flight: one(flights, {
    fields: [seats.flightId],
    references: [flights.id],
  }),
  passengers: many(passengers),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  flight: one(flights, {
    fields: [bookings.flightId],
    references: [flights.id],
  }),
  passengers: many(passengers),
}));

export const passengersRelations = relations(passengers, ({ one }) => ({
  booking: one(bookings, {
    fields: [passengers.bookingId],
    references: [bookings.id],
  }),
  selectedSeat: one(seats, {
    fields: [passengers.selectedSeatId],
    references: [seats.id],
  }),
}));

// ==========================================
// Infer Types for App Usage
// ==========================================

export type Airport = typeof airports.$inferSelect;
export type NewAirport = typeof airports.$inferInsert;

export type AircraftLayout = typeof aircraftLayouts.$inferSelect;
export type NewAircraftLayout = typeof aircraftLayouts.$inferInsert;

export type Flight = typeof flights.$inferSelect;
export type NewFlight = typeof flights.$inferInsert;

export type Seat = typeof seats.$inferSelect;
export type NewSeat = typeof seats.$inferInsert;

export type Booking = typeof bookings.$inferSelect;
export type NewBooking = typeof bookings.$inferInsert;

export type Passenger = typeof passengers.$inferSelect;
export type NewPassenger = typeof passengers.$inferInsert;

export type DestinationGuide = typeof destinationGuides.$inferSelect;
export type NewDestinationGuide = typeof destinationGuides.$inferInsert;

export type ProcessedEvent = typeof processedEvents.$inferSelect;
export type NewProcessedEvent = typeof processedEvents.$inferInsert;

export type SeatClass = (typeof seatClassEnum.enumValues)[number];
export type SeatStatus = (typeof seatStatusEnum.enumValues)[number];
export type BookingStatus = (typeof bookingStatusEnum.enumValues)[number];
