import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

export default function middleware(req: NextRequest, ev: any) {
  const hasClerkKeys =
    Boolean(process.env.CLERK_SECRET_KEY) &&
    Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  if (hasClerkKeys) {
    return clerkMiddleware(async (_auth, request) => {
      const res = NextResponse.next();
      if (!request.cookies.get('aeroflow_passenger_id')) {
        const newGuestId = `passenger_${crypto.randomUUID().slice(0, 12)}`;
        res.cookies.set('aeroflow_passenger_id', newGuestId, {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
        });
      }
      return res;
    })(req, ev);
  }

  // Graceful fallback for initial deployments before environment variables are added
  const res = NextResponse.next();
  if (!req.cookies.get('aeroflow_passenger_id')) {
    const newGuestId = `passenger_${crypto.randomUUID().slice(0, 12)}`;
    res.cookies.set('aeroflow_passenger_id', newGuestId, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
