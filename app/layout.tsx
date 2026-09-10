import { ClerkProvider, Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { Search, Bell, Mail, Radio } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AeroFlow | Carrier Engine & Flight Booking",
  description: "Direct-carrier flight engine with AI semantic destination advisor, two-phase Redis seat locking, and dynamic luggage selection.",
};

const clerkPublishableKey =
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  "pk_test_b25lLWd1bGwtMjkwMS5jbGVyay5hY2NvdW50cy5kZXYk";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital,wght@0,400;1,400&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#15110e] text-[#ece6dc] selection:bg-[#d97a2c]/30">
        <ClerkProvider publishableKey={clerkPublishableKey}>
          {/* Header matching user screenshot */}
          <header className="flex h-16 items-center justify-between border-b border-[rgba(236,230,220,0.08)] bg-[#15110e]/95 px-4 sm:px-6 backdrop-blur-md sticky top-0 z-50 gap-4">
            {/* Left: AeroFlow Carrier Engine Logo */}
            <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="w-8 h-8 rounded-full bg-[#ece6dc] text-[#15110e] flex items-center justify-center font-mono font-black text-xs shadow-sm">
                AF
              </div>
              <div className="flex flex-col">
                <span className="font-display text-lg tracking-wide text-[#ece6dc] leading-tight">
                  AeroFlow
                </span>
                <span className="font-mono text-[8px] uppercase tracking-widest text-[#8a8278] -mt-0.5">
                  CARRIER ENGINE
                </span>
              </div>
            </Link>

            {/* Center: Global Search Input matching screenshot */}
            <div className="hidden md:flex flex-1 max-w-md items-center">
              <div className="relative w-full">
                <Search className="w-3.5 h-3.5 text-[#8a8278] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search flight number, destination, or airport code..."
                  className="w-full rounded-full bg-[#1c1815] border border-[rgba(236,230,220,0.08)] pl-9 pr-4 py-1.5 text-xs text-[#ece6dc] placeholder-[#8a8278] focus:outline-none focus:border-[#d97a2c] font-sans transition-colors"
                />
              </div>
            </div>

            {/* Right: Notifications, Messages & Member Profile Pill */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                className="w-8 h-8 rounded-full bg-[#1c1815] border border-[rgba(236,230,220,0.08)] flex items-center justify-center text-[#8a8278] hover:text-[#ece6dc] transition-colors relative"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#d97a2c] absolute top-1.5 right-1.5" />
              </button>

              <button
                type="button"
                className="w-8 h-8 rounded-full bg-[#1c1815] border border-[rgba(236,230,220,0.08)] flex items-center justify-center text-[#8a8278] hover:text-[#ece6dc] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
              </button>

              {/* Profile Badge matching screenshot */}
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#1c1815] border border-[rgba(236,230,220,0.10)]">
                <div className="w-6 h-6 rounded-full bg-[#d97a2c] text-[#15110e] flex items-center justify-center font-mono font-bold text-[10px]">
                  AF
                </div>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-[11px] font-semibold text-[#ece6dc] leading-tight">
                    AeroFlow Member
                  </span>
                  <span className="text-[9px] text-[#8a8278] font-mono leading-none">
                    Carrier Direct
                  </span>
                </div>
              </div>

              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button className="vn-btn-ghost text-xs hidden lg:inline-flex">
                    Sign In
                  </button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <UserButton />
              </Show>
            </div>
          </header>

          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}