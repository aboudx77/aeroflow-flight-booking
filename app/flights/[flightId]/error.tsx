'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, ArrowLeft } from 'lucide-react';

export default function FlightSeatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F4F3EF] text-[#0F1A2E] flex items-center justify-center p-6">
      <div className="ae-card max-w-lg w-full p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-[#E84D22]/12 text-[#E84D22] flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F1A2E]">
            Unable to load flight cabin
          </h1>
          <p className="text-sm text-[#4B5565] leading-relaxed">
            {error.message
              ? 'We could not retrieve live seat availability for this departure right now.'
              : 'An unexpected error occurred while loading the cabin seat map.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="ae-btn-primary gap-2 text-sm px-5 py-2.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try again</span>
          </button>

          <Link
            href="/"
            className="ae-btn-secondary gap-2 text-sm px-5 py-2.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to flights</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
