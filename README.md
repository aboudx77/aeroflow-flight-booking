# AeroFlow — Flight Booking Platform

A modern full-stack flight booking and airline reservation platform built with Next.js 16, Drizzle ORM, Neon PostgreSQL, Upstash Redis seat locking, Stripe payments, Clerk authentication, and an AI travel concierge.

---

## Tech Stack

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss)
![PostgreSQL](https://img.shields.io/badge/Neon_PostgreSQL-Drizzle_ORM-336791?style=flat-square&logo=postgresql)
![Redis](https://img.shields.io/badge/Upstash-Redis-DC382D?style=flat-square&logo=redis)
![Stripe](https://img.shields.io/badge/Stripe-Payments-635BFF?style=flat-square&logo=stripe)
![Clerk](https://img.shields.io/badge/Clerk-Auth-6C47FF?style=flat-square)

---

## Key Features

- **Flight Search & Booking Flow:** Search flights, select seats, and complete reservations with real-time availability.
- **Distributed Seat Locking:** Redis-backed seat locking via Upstash to prevent double-booking during checkout.
- **AI Travel Concierge:** Integrated OpenAI-powered assistant for flight recommendations and travel support.
- **Secure Payments & Auth:** End-to-end checkout with Stripe and user authentication via Clerk.
- **Type-Safe Database Layer:** Schema management, migrations, and seeding powered by Drizzle ORM + Neon Serverless PostgreSQL.

---

## Project Structure

```text
my-flight-app/
├── app/                # Next.js App Router pages and API routes
├── components/         # Reusable UI components
├── db/                 # Database connection, migrations, and seed scripts
├── drizzle/            # Drizzle ORM generated SQL migrations
├── lib/                # Core business logic, seat-lock, and AI concierge
├── public/             # Static assets
├── drizzle.config.ts   # Drizzle Kit configuration
├── next.config.ts      # Next.js configuration
└── package.json        # Dependencies and scripts
```

---

## Installation & Running Locally

1. **Clone the repository:**
   ```bash
   git clone https://github.com/aboudx77/aeroflow-flight-booking.git
   cd aeroflow-flight-booking
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Neon, Upstash Redis, Clerk, Stripe, and OpenAI credentials in `.env.local`.

4. **Push database schema & seed:**
   ```bash
   pnpm db:push
   pnpm db:seed
   ```

5. **Start the development server:**
   ```bash
   pnpm dev
   ```
