import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { queryAiConcierge } from '@/lib/ai/concierge';
import { queryDemoAiConcierge } from '@/lib/ai/demo-concierge';
import type { ConciergeQueryRequest } from '@/lib/ai/types';
import { isDatabaseConfigured, isDemoMode } from '@/lib/runtime-mode';

const conciergeBodySchema = z.object({
  prompt: z
    .string({
      message:
        'Prompt is required. Example: "Warm coastal getaway with 35kg baggage"',
    })
    .trim()
    .min(
      1,
      'Prompt is required. Example: "Warm coastal getaway with 35kg baggage"'
    )
    .max(500, 'Prompt must be 500 characters or fewer.'),
  maxBudget: z.coerce.number().positive().max(100000).optional(),
  minBaggageKg: z.coerce.number().min(0).max(100).optional(),
  preferredClass: z.enum(['ECONOMY', 'BUSINESS']).optional(),
  targetDate: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const parsed = conciergeBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          'Prompt is required. Example: "Warm coastal getaway with 35kg baggage"',
      },
      { status: 400 }
    );
  }

  const normalizedRequest: ConciergeQueryRequest = {
    prompt: parsed.data.prompt,
    maxBudget: parsed.data.maxBudget,
    minBaggageKg: parsed.data.minBaggageKg,
    preferredClass: parsed.data.preferredClass,
    targetDate: parsed.data.targetDate,
    limit: parsed.data.limit ?? 5,
  };

  if (isDemoMode() || !isDatabaseConfigured()) {
    const demoResult = queryDemoAiConcierge(normalizedRequest);
    return NextResponse.json(demoResult, { status: 200 });
  }

  try {
    const result = await queryAiConcierge(normalizedRequest);
    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    // Log raw technical error strictly on the server; never expose SQL or vector payloads to the client.
    console.error('❌ [AI Concierge API Error]:', err);

    // Graceful demo-first fallback when live database/pgvector is unreachable
    try {
      const demoResult = queryDemoAiConcierge(normalizedRequest);
      return NextResponse.json(demoResult, { status: 200 });
    } catch {
      return NextResponse.json(
        {
          error:
            'Unable to process AI Route Advisor request right now. Please try again shortly.',
        },
        { status: 500 }
      );
    }
  }
}
