import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export default clerkMiddleware(async (_auth, req) => {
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
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
