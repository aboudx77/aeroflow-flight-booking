import { NextRequest, NextResponse } from 'next/server';
import { queryAiConcierge } from '@/lib/ai/concierge';
import type { ConciergeQueryRequest } from '@/lib/ai/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ConciergeQueryRequest;

    if (!body || !body.prompt || typeof body.prompt !== 'string' || body.prompt.trim() === '') {
      return NextResponse.json(
        { error: 'Prompt is required. Example: "أريد رحلة شاطئية عائلية مع وزن زائد للأمتعة"' },
        { status: 400 }
      );
    }

    const result = await queryAiConcierge({
      prompt: body.prompt.trim(),
      maxBudget: body.maxBudget ? Number(body.maxBudget) : undefined,
      minBaggageKg: body.minBaggageKg ? Number(body.minBaggageKg) : undefined,
      preferredClass: body.preferredClass,
      targetDate: body.targetDate,
      limit: body.limit ? Number(body.limit) : 5,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    console.error('❌ [AI Concierge API Error]:', err);
    return NextResponse.json(
      { error: 'Failed to process AI Concierge request', details: message },
      { status: 500 }
    );
  }
}
