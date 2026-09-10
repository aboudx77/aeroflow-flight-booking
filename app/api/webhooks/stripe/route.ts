import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { dbPool } from '@/db';
import { bookings, passengers, processedEvents, seats } from '@/db/schema';
import { releaseSeat, getSeatLockKey } from '@/lib/seat-lock';
import { redis } from '@/lib/redis';
import { eq } from 'drizzle-orm';

/**
 * Generates a unique, high-entropy 6-character alphanumeric PNR code.
 * Excludes ambiguous characters (0, O, 1, I) to prevent passenger reading errors.
 */
function generatePnr(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let pnr = '';
  for (let i = 0; i < 6; i++) {
    pnr += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pnr;
}

interface PassengerMetadata {
  fullName: string;
  passportNumber: string;
  selectedSeatId: string;
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json(
      { error: 'Missing stripe-signature header' },
      { status: 400 }
    );
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error('❌ [Stripe Webhook] STRIPE_WEBHOOK_SECRET is not configured in environment.');
    return NextResponse.json(
      { error: 'Stripe webhook secret is not configured' },
      { status: 500 }
    );
  }

  let event: Stripe.Event;

  // 1. Verify the request really came from Stripe using the webhook signature
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown signature error';
    console.error(`❌ [Stripe Webhook] Signature verification failed: ${message}`);
    return NextResponse.json(
      { error: `Webhook signature verification failed: ${message}` },
      { status: 400 }
    );
  }

  // 2. Handle successful payment events (checkout.session.completed)
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;

    // Idempotency check: Check if this event was already processed before
    const existingEvent = await dbPool
      .select({ id: processedEvents.id })
      .from(processedEvents)
      .where(eq(processedEvents.id, event.id))
      .limit(1);

    if (existingEvent.length > 0) {
      console.log(`ℹ️ [Stripe Webhook] Event ${event.id} already processed. Skipping to avoid duplicate tickets.`);
      return NextResponse.json(
        { received: true, message: 'Event already processed' },
        { status: 200 }
      );
    }

    const metadata = session.metadata || {};
    const flightId = metadata.flightId;
    const userId = metadata.userId || session.client_reference_id;

    if (!flightId || !userId) {
      console.error(
        `❌ [Stripe Webhook] Missing required metadata (flightId or userId) in checkout session ${session.id}`
      );
      return NextResponse.json(
        { error: 'Missing flightId or userId in session metadata' },
        { status: 400 }
      );
    }

    // Determine total price from Stripe amount_total or metadata fallback
    const totalPrice = session.amount_total
      ? (session.amount_total / 100).toFixed(2)
      : (metadata.totalPrice || '0.00');

    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || session.id;

    // Parse passenger list: supports single passenger or JSON array of passengers in metadata
    let passengerList: PassengerMetadata[] = [];

    if (metadata.passengers) {
      try {
        passengerList = JSON.parse(metadata.passengers);
      } catch (e) {
        console.warn('⚠️ [Stripe Webhook] Failed to parse passengers JSON from metadata, falling back to flat fields.');
      }
    }

    if (passengerList.length === 0) {
      const selectedSeatId = metadata.selectedSeatId || metadata.seatId;
      const fullName =
        metadata.passengerName ||
        metadata.fullName ||
        session.customer_details?.name ||
        'Passenger';
      const passportNumber = metadata.passportNumber || 'NOT_PROVIDED';

      if (!selectedSeatId) {
        console.error(`❌ [Stripe Webhook] Missing seatId in session metadata for session ${session.id}`);
        return NextResponse.json(
          { error: 'Missing selectedSeatId in session metadata' },
          { status: 400 }
        );
      }

      passengerList.push({
        fullName,
        passportNumber,
        selectedSeatId,
      });
    }

    try {
      // Execute ticket creation inside a single ACID PostgreSQL transaction
      const { booking, pnr } = await dbPool.transaction(async (tx) => {
        // Step A: Save the event ID so it won't run again (strict idempotency lock)
        await tx.insert(processedEvents).values({
          id: event.id,
          processedAt: new Date(),
        });

        // Step B: Create the booking with a 6-character PNR code and status 'CONFIRMED'
        const pnrCode = generatePnr();
        const [createdBooking] = await tx
          .insert(bookings)
          .values({
            pnr: pnrCode,
            flightId,
            userId,
            totalPrice,
            status: 'CONFIRMED',
            stripePaymentIntentId: paymentIntentId,
          })
          .returning();

        // Step C: Save passenger details with their chosen seat & update seat status to 'BOOKED'
        for (const p of passengerList) {
          await tx.insert(passengers).values({
            bookingId: createdBooking.id,
            fullName: p.fullName,
            passportNumber: p.passportNumber,
            selectedSeatId: p.selectedSeatId,
          });

          // Mark the seat as BOOKED in the database
          await tx
            .update(seats)
            .set({ status: 'BOOKED' })
            .where(eq(seats.id, p.selectedSeatId));
        }

        return { booking: createdBooking, pnr: pnrCode };
      });

      // Step D: Delete the temporary seat lock from Redis after successful transaction commit
      for (const p of passengerList) {
        try {
          // Release seat using atomic owner-verified Lua script
          await releaseSeat(flightId, p.selectedSeatId, userId);
          // Fallback direct delete to ensure key is 100% removed from Redis
          await redis.del(getSeatLockKey(flightId, p.selectedSeatId));
        } catch (redisErr) {
          console.warn(
            `⚠️ [Stripe Webhook] Failed to delete Redis seat lock for seat ${p.selectedSeatId}:`,
            redisErr
          );
        }
      }

      console.log(
        `✅ [Stripe Webhook] Booking confirmed! PNR: ${pnr}, Booking ID: ${booking.id}, User: ${userId}`
      );

      return NextResponse.json({
        received: true,
        status: 'confirmed',
        pnr,
        bookingId: booking.id,
      });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Database transaction failed';
      console.error(`❌ [Stripe Webhook] Transaction failed for event ${event.id}:`, errorMsg);
      return NextResponse.json(
        { error: 'Failed to process booking transaction', details: errorMsg },
        { status: 500 }
      );
    }
  }

  // Acknowledge receipt of other Stripe event types without error
  return NextResponse.json({ received: true, type: event.type }, { status: 200 });
}
