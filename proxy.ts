import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { isClerkConfigured } from '@/lib/runtime-mode';

const GUEST_COOKIE_NAME = 'aeroflow_passenger_id';

function ensureGuestCookie(req: NextRequest, res: NextResponse): NextResponse {
  if (!req.cookies.get(GUEST_COOKIE_NAME)) {
    const newGuestId = `passenger_${crypto.randomUUID().slice(0, 12)}`;
    res.cookies.set(GUEST_COOKIE_NAME, newGuestId, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return res;
}

export default function middleware(req: NextRequest, ev: NextFetchEvent) {
  if (!isClerkConfigured()) {
    return ensureGuestCookie(req, NextResponse.next());
  }

  return clerkMiddleware(async (_auth, request) => {
    return ensureGuestCookie(request, NextResponse.next());
  })(req, ev);
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
