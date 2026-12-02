# AeroFlow — Direct-Carrier Flight Booking Engine

AeroFlow is a full-stack direct-carrier airline booking platform built with **Next.js App Router**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM**, **Upstash Redis**, **Stripe**, and **Zod**.

## Instant Start (Interactive Demo Mode)

AeroFlow runs **out of the box with zero external configuration**:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). When database, Redis, Stripe, or Clerk credentials are absent (or `AEROFLOW_DEMO_MODE=true` is set), AeroFlow automatically boots in **Interactive Demo Mode**:
- Dynamic future flight schedules (`+1` to `+5` days) across international hubs (`DXB`, `IST`, `LHR`, `JFK`, `CDG`, `DOH`, `NCE`, `HND`).
- In-memory atomic multi-seat reservations with a real 10-minute (`600s`) TTL countdown.
- Local semantic **AI Route Advisor** (`POST /api/concierge`) matching destinations, budgets, cabin class, and baggage preferences.
- Server-verified booking confirmations using **HMAC-SHA256** signed `HttpOnly` cookies (serverless-safe on Vercel, immune to URL query tampering).

## Automatic Switch to Production Mode

Provide valid credentials in `.env.local` (or Vercel Environment Variables) using [`.env.example`](.env.example) to activate full production infrastructure automatically:

| Service | Purpose |
| :--- | :--- |
| **Neon PostgreSQL (`pgvector`)** | Flights, aircraft cabin layouts, seats, bookings, passengers, and semantic destination search (`cosineDistance`) |
| **Upstash Redis** | Atomic `SET ... NX EX 600` two-phase seat locking & Lua ownership-verified release |
| **Stripe Checkout + Webhooks** | Idempotent payment verification (`processed_events`) & ACID booking transactions |
| **Clerk** | Optional user authentication (guest session cookies continue seamlessly when unauthenticated) |

```bash
# Database setup (Production Mode)
pnpm db:migrate
pnpm db:seed
```

## Architecture & Security Highlights

- **Server-Side Pricing & Zod Validation:** Client prices and URL query parameters (`total`, `pnr`, `passenger`) are never trusted; totals (`baseFare × seats + extraBaggage`) and itemized taxes are computed strictly on the server.
- **Atomic Double-Booking Guard:** Production transactions enforce `ne(seats.status, 'BOOKED')` with Redis ownership checks; failed Stripe sessions explicitly reject checkout without creating free bookings.
- **Aviation Editorial UI (`60/30/10`):** `#F4F3EF` paper canvas, `#0F1A2E` aviation navy structure, `#E84D22` signal-orange primary actions, `Inter` + `JetBrains Mono` (`tabular-nums`), and accessible forms/seat controls across Desktop (`1440px`) and Mobile (`375px`).

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
pnpm test:seat-lock
```
