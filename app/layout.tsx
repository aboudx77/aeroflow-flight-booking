import { ClerkProvider, Show, SignInButton, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import { Plane } from "lucide-react";
import { isClerkConfigured } from "@/lib/runtime-mode";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

function resolveMetadataBase(): URL {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return new URL(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.VERCEL_URL) {
    return new URL(`https://${process.env.VERCEL_URL}`);
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "AeroFlow | Direct-Carrier Flight Booking",
  description:
    "Direct-carrier flight engine with AI semantic destination advisor, atomic Redis seat locking, and transparent baggage pricing.",
  openGraph: {
    title: "AeroFlow | Direct-Carrier Flight Booking",
    description:
      "Direct-carrier flight engine with AI semantic destination advisor, atomic Redis seat locking, and transparent baggage pricing.",
    type: "website",
    siteName: "AeroFlow",
    images: [
      {
        url: "/hero-aeroflow.jpg",
        width: 1440,
        height: 804,
        alt: "AeroFlow widebody aircraft above clouds at daybreak",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AeroFlow | Direct-Carrier Flight Booking",
    description:
      "Reserve exact cabin seats with real-time 10-minute Redis locking and transparent checked baggage rates.",
    images: ["/hero-aeroflow.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkEnabled = isClerkConfigured();
  const clerkPublishableKey = clerkEnabled
    ? process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
    : undefined;

  const shell = (
    <div className="min-h-screen flex flex-col bg-[#F4F3EF] text-[#0F1A2E]">
      <header className="sticky top-0 z-50 h-16 border-b border-[#0F1A2E]/10 bg-[#F4F3EF]/95 backdrop-blur-md print:hidden">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-3 shrink-0 group focus-visible:outline-2 focus-visible:outline-[#0F1A2E] rounded-lg py-1 min-h-[40px]"
          >
            <div className="relative w-9 h-9 rounded-lg bg-[#0F1A2E] text-white flex items-center justify-center shadow-xs transition-transform duration-150 group-hover:scale-[1.03]">
              <Plane className="w-4 h-4 -rotate-45" />
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-[#E84D22] absolute -top-0.5 -right-0.5 ring-2 ring-[#F4F3EF]"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-[#0F1A2E] leading-none">
                AeroFlow
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#4B5565] mt-1 leading-none">
                Direct Carrier
              </span>
            </div>
          </Link>

          {/* Navigation & Auth */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-3 sm:gap-5 shrink-0"
          >
            <Link
              href="/#flights-results-section"
              className="inline-flex items-center min-h-[40px] text-sm font-medium text-[#0F1A2E]/80 hover:text-[#0F1A2E] px-3 py-1.5 rounded-lg hover:bg-[#0F1A2E]/5 transition-colors"
            >
              Flights
            </Link>

            {clerkPublishableKey && (
              <>
                <Show when="signed-out">
                  <SignInButton mode="modal">
                    <button
                      type="button"
                      className="ae-btn-secondary min-h-[40px] py-2 px-4 text-xs font-semibold"
                    >
                      Sign in
                    </button>
                  </SignInButton>
                </Show>
                <Show when="signed-in">
                  <UserButton />
                </Show>
              </>
            )}
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>
    </div>
  );

  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F4F3EF] text-[#0F1A2E] selection:bg-[#E84D22]/15">
        {clerkPublishableKey ? (
          <ClerkProvider publishableKey={clerkPublishableKey}>
            {shell}
          </ClerkProvider>
        ) : (
          shell
        )}
      </body>
    </html>
  );
}
