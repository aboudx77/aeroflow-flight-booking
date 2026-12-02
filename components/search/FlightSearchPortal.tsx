'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { addDays, format, parseISO, startOfDay } from 'date-fns';
import {
  Plane,
  Calendar as CalendarIcon,
  ArrowRight,
  ArrowLeftRight,
  Search,
  Loader2,
  Star,
  Users,
  X,
  AlertCircle,
  ArrowUpDown,
  Compass,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import type { ConciergeQueryResponse } from '@/lib/ai/types';

export interface FlightCardData {
  id: string;
  flightNumber: string;
  departureTime: string;
  arrivalTime: string;
  basePrice: string;
  aircraftModel: string;
  origin: {
    id: string;
    code: string;
    name: string;
    city: string;
    country: string;
  };
  destination: {
    id: string;
    code: string;
    name: string;
    city: string;
    country: string;
  };
  totalSeats: number;
  availableSeats: number;
  businessAvailable: number;
  economyAvailable: number;
}

export interface AirportOption {
  id: string;
  code: string;
  city: string;
  name: string;
  country: string;
}

interface FlightSearchPortalProps {
  initialFlights: FlightCardData[];
  airportsList: AirportOption[];
}

type SortOption = 'price_asc' | 'duration_asc' | 'departure_asc';
type SpotFilter = 'popular' | 'near' | 'offers';

interface SpotItem {
  id: string;
  title: string;
  location: string;
  code: string;
  image: string;
  badge: string;
  price: number;
  rating: number;
  categories: SpotFilter[];
}

const TRAVELERS_SPOTS: SpotItem[] = [
  {
    id: 'spot-dubai',
    title: 'Dubai Marina & Burj',
    location: 'Dubai, DXB',
    code: 'DXB',
    image: '/dest-dubai.jpg',
    badge: '20% OFF',
    price: 420,
    rating: 4.9,
    categories: ['popular', 'near', 'offers'],
  },
  {
    id: 'spot-london',
    title: 'Westminster & Thames',
    location: 'London, LHR',
    code: 'LHR',
    image: '/dest-london.jpg',
    badge: '15% OFF',
    price: 455,
    rating: 4.9,
    categories: ['popular'],
  },
  {
    id: 'spot-newyork',
    title: 'Statue of Liberty',
    location: 'New York, JFK',
    code: 'JFK',
    image: '/dest-newyork.jpg',
    badge: '25% OFF',
    price: 890,
    rating: 4.9,
    categories: ['popular', 'offers'],
  },
  {
    id: 'spot-istanbul',
    title: 'Bosphorus & Old City',
    location: 'Istanbul, IST',
    code: 'IST',
    image: '/dest-istanbul.jpg',
    badge: '30% OFF',
    price: 380,
    rating: 4.8,
    categories: ['popular', 'near', 'offers'],
  },
];

export const FlightSearchPortal: React.FC<FlightSearchPortalProps> = ({
  initialFlights,
  airportsList,
}) => {
  const today = useMemo(() => startOfDay(new Date()), []);
  const defaultFutureDate = useMemo(
    () => format(addDays(today, 3), 'yyyy-MM-dd'),
    [today]
  );

  // Search & Filter State
  const [originCode, setOriginCode] = useState<string>('ALL');
  const [destinationCode, setDestinationCode] = useState<string>('ALL');
  const [departureDate, setDepartureDate] = useState<string>(defaultFutureDate);
  const [datePickerOpen, setDatePickerOpen] = useState<boolean>(false);
  const [cabinClass, setCabinClass] = useState<string>('ALL');
  const [passengerCount, setPassengerCount] = useState<number>(1);
  const [sortBy, setSortBy] = useState<SortOption>('price_asc');
  const [routeError, setRouteError] = useState<string | null>(null);
  const [swapRotation, setSwapRotation] = useState<number>(0);

  // Travelers Spot Filter
  const [activeSpotFilter, setActiveSpotFilter] = useState<SpotFilter>('popular');

  // Subtle transition on filter/sort updates
  const [isUpdatingResults, startResultsTransition] = useTransition();

  // AI Concierge State
  const [aiSearchOpen, setAiSearchOpen] = useState<boolean>(false);
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [isAiLoading, startAiTransition] = useTransition();
  const [aiResponse, setAiResponse] = useState<ConciergeQueryResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleOriginChange = (nextOrigin: string) => {
    setRouteError(null);
    if (nextOrigin !== 'ALL' && nextOrigin === destinationCode) {
      setRouteError(
        `Origin and destination cannot both be ${nextOrigin}. Please select two different airports.`
      );
      return;
    }
    startResultsTransition(() => {
      setOriginCode(nextOrigin);
    });
  };

  const handleDestinationChange = (nextDest: string) => {
    setRouteError(null);
    if (nextDest !== 'ALL' && nextDest === originCode) {
      setRouteError(
        `Origin and destination cannot both be ${nextDest}. Please select two different airports.`
      );
      return;
    }
    startResultsTransition(() => {
      setDestinationCode(nextDest);
    });
  };

  const handleSwapAirports = () => {
    setRouteError(null);
    setSwapRotation((prev) => prev + 180);
    startResultsTransition(() => {
      const prevOrigin = originCode;
      setOriginCode(destinationCode);
      setDestinationCode(prevOrigin);
    });
  };

  // AI Query Execution
  const handleAiSearch = (customPrompt?: string) => {
    const query = (customPrompt ?? aiPrompt).trim();
    if (!query) return;

    setAiError(null);
    startAiTransition(async () => {
      try {
        const res = await fetch('/api/concierge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: query }),
        });

        if (!res.ok) {
          let errMsg = 'Unable to query AI Advisor right now. Please try again.';
          try {
            const errData = await res.json();
            if (errData?.error) errMsg = errData.error;
          } catch {
            // Keep default safe message
          }
          throw new Error(errMsg);
        }

        const data: ConciergeQueryResponse = await res.json();
        setAiResponse(data);
        setAiSearchOpen(true);

        if (data.suggestedFilters?.destinationCity) {
          const matchedAirport = airportsList.find(
            (a) =>
              a.city.toLowerCase() ===
              data.suggestedFilters.destinationCity.toLowerCase()
          );
          if (matchedAirport && matchedAirport.code !== originCode) {
            setDestinationCode(matchedAirport.code);
          }
        }
      } catch (err: unknown) {
        setAiError(
          err instanceof Error
            ? err.message
            : 'Unable to reach AI Advisor. Please verify your connection and retry.'
        );
      }
    });
  };

  // Filter & Sort Flights
  const filteredFlights = useMemo(() => {
    const matching = initialFlights.filter((flight) => {
      if (originCode !== 'ALL' && flight.origin.code !== originCode) return false;
      if (destinationCode !== 'ALL' && flight.destination.code !== destinationCode) {
        return false;
      }
      if (
        originCode !== 'ALL' &&
        destinationCode !== 'ALL' &&
        originCode === destinationCode
      ) {
        return false;
      }
      if (departureDate) {
        const flightDate = format(parseISO(flight.departureTime), 'yyyy-MM-dd');
        if (flightDate !== departureDate) return false;
      }
      if (cabinClass === 'BUSINESS' && flight.businessAvailable < passengerCount) {
        return false;
      }
      if (cabinClass === 'ECONOMY' && flight.economyAvailable < passengerCount) {
        return false;
      }
      if (cabinClass === 'ALL' && flight.availableSeats < passengerCount) {
        return false;
      }
      return true;
    });

    return [...matching].sort((a, b) => {
      if (sortBy === 'price_asc') {
        return parseFloat(a.basePrice) - parseFloat(b.basePrice);
      }
      if (sortBy === 'duration_asc') {
        const durA =
          new Date(a.arrivalTime).getTime() - new Date(a.departureTime).getTime();
        const durB =
          new Date(b.arrivalTime).getTime() - new Date(b.departureTime).getTime();
        return durA - durB;
      }
      return (
        new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime()
      );
    });
  }, [
    initialFlights,
    originCode,
    destinationCode,
    departureDate,
    cabinClass,
    passengerCount,
    sortBy,
  ]);

  const visibleSpots = useMemo(
    () =>
      TRAVELERS_SPOTS.filter((spot) =>
        spot.categories.includes(activeSpotFilter)
      ),
    [activeSpotFilter]
  );

  const resetAllFilters = () => {
    setRouteError(null);
    startResultsTransition(() => {
      setOriginCode('ALL');
      setDestinationCode('ALL');
      setDepartureDate('');
      setCabinClass('ALL');
      setPassengerCount(1);
    });
  };

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#0F1A2E]">
      {/* 1. Full-Viewport Aviation Editorial Hero */}
      <section className="relative min-h-[640px] md:min-h-[85vh] flex flex-col justify-between overflow-hidden bg-[#0F1A2E]">
        {/* High-res Aircraft Background */}
        <div className="absolute inset-0 z-0">
          <Image
            src="/hero-aeroflow.jpg"
            alt="AeroFlow widebody aircraft flying above cloud layer at daybreak"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          {/* Directional Navy Scrim for High-Contrast Readability */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0F1A2E]/90 via-[#0F1A2E]/55 to-[#0F1A2E]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0F1A2E]/85 via-transparent to-[#0F1A2E]/35"
          />
        </div>

        {/* Hero Copy */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-8">
          <div className="max-w-2xl space-y-5">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.03em] text-white leading-[1.06] text-balance">
              Direct carrier booking, engineered for clarity.
            </h1>
            <p className="text-base sm:text-lg text-[#D8E0EE] max-w-xl leading-relaxed">
              Reserve exact cabin seats with real-time 10-minute Redis locking and transparent checked baggage rates.
            </p>
          </div>
        </div>

        {/* 2. Floating Search Console */}
        <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
          <div className="rounded-2xl bg-white border border-[#0F1A2E]/12 p-4 sm:p-6 shadow-[0_20px_50px_-16px_rgba(15,26,46,0.45)] space-y-4">
            {/* Top Bar: Mode Title & AI Advisor Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0F1A2E]/10 pb-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F1A2E]">
                <Plane className="w-4 h-4 text-[#E84D22] -rotate-45" />
                <span>Direct Flight Search</span>
              </div>

              <button
                type="button"
                aria-expanded={aiSearchOpen}
                onClick={() => setAiSearchOpen((prev) => !prev)}
                className={`inline-flex items-center justify-center min-h-[40px] gap-2 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  aiSearchOpen
                    ? 'bg-[#0F1A2E] text-white border-[#0F1A2E]'
                    : 'bg-[#F4F3EF] text-[#0F1A2E] border-[#0F1A2E]/15 hover:border-[#0F1A2E]/40'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-[#E84D22]" />
                <span>AI Route Advisor</span>
              </button>
            </div>

            {/* Inline Route Validation Error */}
            {routeError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-xl bg-[#E84D22]/10 border border-[#E84D22]/30 px-3.5 py-2.5 text-xs font-medium text-[#0F1A2E]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#E84D22] shrink-0" />
                  <span>{routeError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRouteError(null)}
                  aria-label="Dismiss route warning"
                  className="min-w-[40px] min-h-[40px] p-2 rounded-md hover:bg-[#0F1A2E]/10 flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Main Search Grid */}
            <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-3 items-stretch">
              {/* Origin -> Destination */}
              <div className="min-w-0 md:col-span-3 lg:col-span-4 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5565]">
                    Route (Origin to Destination)
                  </span>
                  <button
                    type="button"
                    onClick={handleSwapAirports}
                    title="Swap origin and destination"
                    aria-label="Swap origin and destination airports"
                    className="min-w-[40px] min-h-[40px] w-10 h-10 -my-2 -mr-1.5 rounded-lg hover:bg-white text-[#0F1A2E] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowLeftRight
                      className="w-3.5 h-3.5 text-[#E84D22]"
                      style={{
                        transform: `rotate(${swapRotation}deg)`,
                        transition: 'transform 220ms cubic-bezier(0.32, 0.72, 0, 1)',
                      }}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 items-center">
                  <div>
                    <label htmlFor="origin-select" className="sr-only">
                      Origin airport
                    </label>
                    <Select value={originCode} onValueChange={handleOriginChange}>
                      <SelectTrigger id="origin-select" className="min-h-[40px] h-10 px-2 text-xs sm:text-sm whitespace-nowrap min-w-0">
                        <SelectValue placeholder="From: All" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">From: All hubs</SelectItem>
                        {airportsList.map((a) => (
                          <SelectItem key={a.id} value={a.code}>
                            {a.city} ({a.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="border-l border-[#0F1A2E]/12 pl-2">
                    <label htmlFor="destination-select" className="sr-only">
                      Destination airport
                    </label>
                    <Select
                      value={destinationCode}
                      onValueChange={handleDestinationChange}
                    >
                      <SelectTrigger
                        id="destination-select"
                        className="min-h-[40px] h-10 px-2 text-xs sm:text-sm whitespace-nowrap min-w-0"
                      >
                        <SelectValue placeholder="To: All" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">To: All hubs</SelectItem>
                        {airportsList.map((a) => (
                          <SelectItem key={a.id} value={a.code}>
                            {a.city} ({a.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Departure Date */}
              <div className="min-w-0 md:col-span-3 lg:col-span-2 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5565]">
                    Departure Date
                  </span>
                  {departureDate && (
                    <button
                      type="button"
                      onClick={() =>
                        startResultsTransition(() => setDepartureDate(''))
                      }
                      className="min-h-[40px] px-2 -my-2 inline-flex items-center justify-center rounded-lg text-[11px] font-medium text-[#4B5565] hover:text-[#0F1A2E] hover:bg-white/60 underline underline-offset-2 cursor-pointer"
                    >
                      Any date
                    </button>
                  )}
                </div>

                <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label="Choose departure date"
                      className="flex items-center justify-between w-full min-h-[40px] h-10 px-2 text-sm font-mono tabular-nums font-medium text-[#0F1A2E] rounded-lg hover:bg-[#0F1A2E]/[0.04] transition-colors text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 truncate" suppressHydrationWarning>
                        <CalendarIcon className="w-4 h-4 text-[#4B5565] shrink-0" />
                        <span>
                          {departureDate
                            ? format(parseISO(departureDate), 'dd MMM yyyy')
                            : 'All upcoming dates'}
                        </span>
                      </span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="p-2">
                    <Calendar
                      mode="single"
                      selected={departureDate ? parseISO(departureDate) : undefined}
                      disabled={{ before: today }}
                      onSelect={(date) => {
                        if (date) {
                          startResultsTransition(() => {
                            setDepartureDate(format(date, 'yyyy-MM-dd'));
                          });
                          setDatePickerOpen(false);
                        }
                      }}
                      autoFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Cabin Class */}
              <div className="min-w-0 md:col-span-2 lg:col-span-2 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 p-3 flex flex-col justify-between">
                <label
                  htmlFor="cabin-select"
                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5565] mb-1 block"
                >
                  Cabin
                </label>
                <Select
                  value={cabinClass}
                  onValueChange={(val) =>
                    startResultsTransition(() => setCabinClass(val))
                  }
                >
                  <SelectTrigger id="cabin-select" className="min-h-[40px] h-10 px-2 text-sm whitespace-nowrap min-w-0">
                    <SelectValue placeholder="All Cabins" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Cabins</SelectItem>
                    <SelectItem value="BUSINESS">Business Suites</SelectItem>
                    <SelectItem value="ECONOMY">Main Economy</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Passengers */}
              <div className="min-w-0 md:col-span-2 lg:col-span-2 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 p-3 flex flex-col justify-between">
                <label
                  htmlFor="passengers-select"
                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4B5565] mb-1 block"
                >
                  Pax
                </label>
                <Select
                  value={passengerCount.toString()}
                  onValueChange={(val) =>
                    startResultsTransition(() =>
                      setPassengerCount(parseInt(val, 10))
                    )
                  }
                >
                  <SelectTrigger id="passengers-select" className="min-h-[40px] h-10 px-2 text-sm font-mono tabular-nums whitespace-nowrap min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap">
                      <Users className="w-3.5 h-3.5 text-[#4B5565] shrink-0" />
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 Passenger</SelectItem>
                    <SelectItem value="2">2 Passengers</SelectItem>
                    <SelectItem value="3">3 Passengers</SelectItem>
                    <SelectItem value="4">4 Passengers</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Primary Search CTA (10% Signal Orange Accent) */}
              <div className="min-w-0 md:col-span-2 lg:col-span-2 flex items-stretch">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('flights-results-section');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full h-full min-h-[44px] ae-btn-primary rounded-xl! px-4 py-3 text-sm font-semibold gap-2 whitespace-nowrap"
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span className="font-mono tabular-nums">
                    Search ({filteredFlights.length})
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Expandable AI Route Advisor Drawer */}
      {aiSearchOpen && (
        <section
          aria-label="AI Route Advisor"
          className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 ae-animate-in"
        >
          <div className="ae-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#0F1A2E]/10 pb-3.5">
              <div>
                <h2 className="text-lg font-bold text-[#0F1A2E]">
                  AI Route Advisor
                </h2>
                <p className="text-xs text-[#4B5565] mt-0.5">
                  Describe your destination style, budget, or checked baggage needs in English or Arabic.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close AI Advisor"
                onClick={() => setAiSearchOpen(false)}
                className="min-w-[40px] min-h-[40px] p-2 rounded-lg text-[#4B5565] hover:text-[#0F1A2E] hover:bg-[#F4F3EF] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAiSearch();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <label htmlFor="ai-advisor-input" className="sr-only">
                Travel preference prompt
              </label>
              <input
                id="ai-advisor-input"
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Warm coastal destination with 35kg baggage under $450"
                className="flex-1 bg-[#F4F3EF] border border-[#0F1A2E]/15 rounded-xl px-4 py-2.5 text-sm text-[#0F1A2E] placeholder-[#4B5565] focus:outline-none focus:border-[#0F1A2E]"
              />
              <button
                type="submit"
                disabled={isAiLoading || !aiPrompt.trim()}
                className="ae-btn-primary px-6 py-2.5 text-sm shrink-0"
              >
                {isAiLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Matching...
                  </span>
                ) : (
                  'Find routes'
                )}
              </button>
            </form>

            {/* Visible AI Error Banner */}
            {aiError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-[#E84D22]/10 border border-[#E84D22]/30 p-3.5 text-xs text-[#0F1A2E]"
              >
                <AlertCircle className="w-4 h-4 text-[#E84D22] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">AI Advisor request could not be completed</p>
                  <p className="text-[#4B5565] mt-0.5">{aiError}</p>
                </div>
              </div>
            )}

            {aiResponse && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {aiResponse.matchedDestinations.slice(0, 3).map((d) => (
                  <div
                    key={d.id}
                    className="p-4 rounded-xl bg-[#F4F3EF] border border-[#0F1A2E]/10 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-base text-[#0F1A2E]">
                          {d.city}, {d.country}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-[#0F1A2E] bg-white px-2 py-0.5 rounded-md border border-[#0F1A2E]/10">
                          {Math.round(d.similarityScore * 100)}% match
                        </span>
                      </div>
                      <p className="text-xs text-[#4B5565] line-clamp-3 leading-relaxed">
                        {d.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const airport = airportsList.find(
                          (a) => a.city.toLowerCase() === d.city.toLowerCase()
                        );
                        if (airport && airport.code !== originCode) {
                          setDestinationCode(airport.code);
                          setDepartureDate('');
                          setAiSearchOpen(false);
                        }
                      }}
                      className="text-xs font-semibold text-[#E84D22] hover:underline text-left cursor-pointer"
                    >
                      Apply destination filter →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Travelers Spot Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F1A2E]">
              Featured Destinations
            </h2>
            <p className="text-sm text-[#4B5565] mt-1">
              Direct AeroFlow routes with verified cabin inventory.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Destination highlights filter"
            className="inline-flex items-center gap-1.5 bg-white border border-[#0F1A2E]/12 rounded-full p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'popular', label: 'Popular' },
                { id: 'near', label: 'Regional Hubs' },
                { id: 'offers', label: 'Special Offers' },
              ] as const
            ).map((tab) => {
              const isActive = activeSpotFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSpotFilter(tab.id)}
                  className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F1A2E] ${
                    isActive
                      ? 'bg-[#0F1A2E] text-white'
                      : 'text-[#4B5565] hover:text-[#0F1A2E]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleSpots.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => {
                setRouteError(null);
                startResultsTransition(() => {
                  if (originCode === spot.code) {
                    setOriginCode('ALL');
                  }
                  setDestinationCode(spot.code);
                  setDepartureDate('');
                });
                const el = document.getElementById('flights-results-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group text-left overflow-hidden rounded-xl bg-white border border-[#0F1A2E]/12 hover:border-[#0F1A2E]/35 transition-colors shadow-[0_2px_10px_-6px_rgba(15,26,46,0.12)] flex flex-col cursor-pointer"
            >
              <div className="relative h-48 w-full overflow-hidden bg-[#0F1A2E]">
                <Image
                  src={spot.image}
                  alt={spot.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#E84D22] text-white font-mono text-[11px] font-semibold">
                  {spot.badge}
                </span>
              </div>

              <div className="p-4 space-y-2 w-full">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-base text-[#0F1A2E] group-hover:text-[#E84D22] transition-colors truncate">
                    {spot.title}
                  </h3>
                  <div className="flex items-center gap-1 text-xs font-mono tabular-nums text-[#0F1A2E] shrink-0">
                    <Star className="w-3.5 h-3.5 text-[#E84D22] fill-current" />
                    <span>{spot.rating}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#4B5565] font-mono">{spot.location}</span>
                  <div className="font-mono tabular-nums">
                    <span className="text-[#4B5565] mr-1">From</span>
                    <span className="text-sm font-bold text-[#0F1A2E]">
                      ${spot.price}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Available Direct Flights List */}
      <section
        id="flights-results-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-20 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1A2E]/12 pb-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F1A2E]">
              Available Direct Flights
            </h2>
            <p className="text-sm text-[#4B5565] mt-1">
              Select a flight to view live cabin availability for{' '}
              <span className="font-mono tabular-nums font-semibold text-[#0F1A2E]">
                {passengerCount}
              </span>{' '}
              {passengerCount === 1 ? 'passenger' : 'passengers'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono tabular-nums text-xs font-medium text-[#4B5565]">
              {filteredFlights.length}{' '}
              {filteredFlights.length === 1 ? 'flight' : 'flights'} found
            </span>

            <div className="flex items-center gap-1.5 bg-white border border-[#0F1A2E]/15 rounded-lg px-2.5 py-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#4B5565]" />
              <label htmlFor="sort-flights" className="sr-only">
                Sort flights
              </label>
              <Select
                value={sortBy}
                onValueChange={(val) =>
                  startResultsTransition(() => setSortBy(val as SortOption))
                }
              >
                <SelectTrigger
                  id="sort-flights"
                  className="min-h-[40px] h-10 px-1 py-0 text-xs font-semibold border-none hover:bg-transparent"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="price_asc">Lowest fare</SelectItem>
                  <SelectItem value="duration_asc">Shortest duration</SelectItem>
                  <SelectItem value="departure_asc">Earliest departure</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div
          className={`transition-opacity duration-150 ${
            isUpdatingResults ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {filteredFlights.length === 0 ? (
            <div className="ae-card py-14 px-6 text-center space-y-3">
              <Plane className="w-8 h-8 mx-auto text-[#4B5565] -rotate-45" />
              <h3 className="text-lg font-bold text-[#0F1A2E]">
                No flights match your selected criteria
              </h3>
              <p className="text-sm text-[#4B5565] max-w-md mx-auto">
                {departureDate
                  ? `No scheduled departures were found on ${format(parseISO(departureDate), 'dd MMM yyyy')} for this route and passenger count.`
                  : 'Try broadening your airport, cabin class, or passenger filters to view available departures.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {departureDate && (
                  <button
                    type="button"
                    onClick={() =>
                      startResultsTransition(() => setDepartureDate(''))
                    }
                    className="ae-btn-primary text-xs px-5 py-2.5"
                  >
                    Show all upcoming dates
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="ae-btn-secondary text-xs px-5 py-2.5"
                >
                  Reset all filters
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFlights.map((flight) => {
                const dep = new Date(flight.departureTime);
                const arr = new Date(flight.arrivalTime);
                const durationHrs = Math.floor(
                  (arr.getTime() - dep.getTime()) / 3600000
                );
                const durationMins = Math.floor(
                  ((arr.getTime() - dep.getTime()) % 3600000) / 60000
                );
                const perPaxPrice = parseFloat(flight.basePrice);
                const estTotal = perPaxPrice * passengerCount;

                return (
                  <article
                    key={flight.id}
                    className="ae-card p-5 sm:p-6 hover:border-[#0F1A2E]/30 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-6 ae-animate-in"
                  >
                    {/* Left: Flight Schedule & Route */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-10">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-[#0F1A2E] px-2.5 py-0.5 rounded-md bg-[#F4F3EF] border border-[#0F1A2E]/10">
                            {flight.flightNumber}
                          </span>
                          <span className="text-xs font-medium text-[#4B5565]">
                            {flight.aircraftModel}
                          </span>
                        </div>

                        <div className="flex items-center gap-4 sm:gap-6 mt-3">
                          <div>
                            <div className="font-mono text-2xl font-bold text-[#0F1A2E] tabular-nums">
                              {flight.origin.code}
                            </div>
                            <div className="text-xs text-[#4B5565]">
                              {flight.origin.city}
                            </div>
                            <div className="font-mono tabular-nums text-xs font-medium text-[#0F1A2E] mt-0.5">
                              {dep.toLocaleTimeString('en-US', {
                                hour: '2-digit',
                                minute: '2-digit',
                                timeZone: 'UTC',
                              })}
                            </div>
                          </div>

                          <div className="flex flex-col items-center px-2">
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-[#0F1A2E]">
                              {durationHrs}h {durationMins}m
                            </span>
                            <div className="w-16 sm:w-24 h-px bg-[#0F1A2E]/20 relative my-1.5">
                              <Plane className="w-3.5 h-3.5 text-[#E84D22] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 bg-white px-0.5" />
                            </div>
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#4B5565]">
                              Nonstop
                            </span>
                          </div>

                          <div>
                            <div className="font-mono text-2xl font-bold text-[#0F1A2E] tabular-nums">
                              {flight.destination.code}
                            </div>
                            <div className="text-xs text-[#4B5565]">
                              {flight.destination.city}
                            </div>
                            <div className="font-mono tabular-nums text-xs font-medium text-[#0F1A2E] mt-0.5">
                              {arr.toLocaleTimeString('en-US', {
                                hour: '2-digit',
                                minute: '2-digit',
                                timeZone: 'UTC',
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="sm:border-l border-[#0F1A2E]/10 sm:pl-6 space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-mono font-medium text-[#0F1A2E]">
                          <CalendarIcon className="w-3.5 h-3.5 text-[#4B5565]" />
                          <span>
                            {dep.toLocaleDateString('en-US', {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                              timeZone: 'UTC',
                            })}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-[#F4F3EF] text-[#0F1A2E] border border-[#0F1A2E]/10">
                            {flight.businessAvailable} Business open
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#F4F3EF] text-[#0F1A2E] border border-[#0F1A2E]/10">
                            {flight.economyAvailable} Economy open
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Fare & Select CTA */}
                    <div className="flex items-center justify-between lg:justify-end gap-6 border-t lg:border-t-0 border-[#0F1A2E]/10 pt-4 lg:pt-0">
                      <div className="text-left lg:text-right">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#4B5565] block">
                          {passengerCount > 1
                            ? `${passengerCount} Passengers Est.`
                            : 'Fare Per Passenger'}
                        </span>
                        <span className="font-mono tabular-nums text-2xl font-bold text-[#0F1A2E]">
                          ${estTotal.toFixed(2)}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-[#4B5565] block">
                          {passengerCount > 1
                            ? `$${perPaxPrice.toFixed(2)} × ${passengerCount}`
                            : 'Cabin bag & checked allowance included'}
                        </span>
                      </div>

                      <Link
                        href={`/flights/${flight.id}?passengers=${passengerCount}`}
                        className="ae-btn-primary py-3 px-6 text-xs sm:text-sm font-semibold gap-2 group shrink-0"
                      >
                        <span>Select Seats</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
