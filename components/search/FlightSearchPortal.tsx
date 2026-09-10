'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { format, parseISO } from 'date-fns';
import {
  Plane,
  Calendar as CalendarIcon,
  Clock,
  ArrowRight,
  ArrowLeftRight,
  Sparkles,
  Search,
  Filter,
  Luggage,
  ShieldCheck,
  Radio,
  Loader2,
  Heart,
  Star,
  Users,
  Building2,
  X,
  Tag,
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

export const FlightSearchPortal: React.FC<FlightSearchPortalProps> = ({
  initialFlights,
  airportsList,
}) => {
  // Main Search Filters matching screenshot
  const [activeTab, setActiveTab] = useState<'flight' | 'hotel'>('flight');
  const [originCode, setOriginCode] = useState<string>('ALL');
  const [destinationCode, setDestinationCode] = useState<string>('ALL');
  const [departureDate, setDepartureDate] = useState<string>('2026-09-10');
  const [datePickerOpen, setDatePickerOpen] = useState<boolean>(false);
  const [cabinClass, setCabinClass] = useState<string>('ALL');
  const [passengerCount, setPassengerCount] = useState<number>(1);
  const [activeSpotFilter, setActiveSpotFilter] = useState<'popular' | 'near' | 'offers'>('popular');

  // AI Concierge State
  const [aiSearchOpen, setAiSearchOpen] = useState<boolean>(false);
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [isAiLoading, startAiTransition] = useTransition();
  const [aiResponse, setAiResponse] = useState<ConciergeQueryResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Travelers Spot Destinations from Screenshot
  const travelersSpots = [
    {
      id: 'spot-dubai',
      title: 'Dubai Marina & Burj',
      location: 'Dubai, DXB',
      code: 'DXB',
      image: '/dest-dubai.jpg',
      badge: '20% OFF',
      price: 420,
      rating: 4.9,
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
    },
    {
      id: 'spot-istanbul',
      title: 'Bosphorus & Old City',
      location: 'Istanbul, IST',
      code: 'AYT', // nearest Turkish destination in fleet
      image: '/dest-istanbul.jpg',
      badge: '30% OFF',
      price: 380,
      rating: 4.8,
    },
  ];

  // AI Query Execution
  const handleAiSearch = (customPrompt?: string) => {
    const query = customPrompt || aiPrompt;
    if (!query.trim()) return;

    setAiError(null);
    startAiTransition(async () => {
      try {
        const res = await fetch('/api/concierge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: query.trim() }),
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Failed to query AI Concierge');
        }

        const data: ConciergeQueryResponse = await res.json();
        setAiResponse(data);
        setAiSearchOpen(true);

        if (data.suggestedFilters?.destinationCity) {
          const matchedAirport = airportsList.find(
            (a) => a.city.toLowerCase() === data.suggestedFilters.destinationCity.toLowerCase()
          );
          if (matchedAirport) {
            setDestinationCode(matchedAirport.code);
          }
        }
      } catch (err: unknown) {
        setAiError(err instanceof Error ? err.message : 'AI Query Failed');
      }
    });
  };

  // Swap Origin and Destination
  const handleSwapAirports = () => {
    const temp = originCode;
    setOriginCode(destinationCode);
    setDestinationCode(temp);
  };

  // Filter Flights
  const filteredFlights = initialFlights.filter((flight) => {
    if (originCode !== 'ALL' && flight.origin.code !== originCode) return false;
    if (destinationCode !== 'ALL' && flight.destination.code !== destinationCode) return false;
    if (cabinClass === 'BUSINESS' && flight.businessAvailable <= 0) return false;
    if (cabinClass === 'ECONOMY' && flight.economyAvailable <= 0) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#15110e] text-[#ece6dc] selection:bg-[#d97a2c]/30">
      {/* 1. Hero Section (Exact Match to Screenshot) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4">
        <div className="relative overflow-hidden rounded-3xl border border-[rgba(236,230,220,0.10)] min-h-[420px] sm:min-h-[460px] flex flex-col justify-between p-6 sm:p-10 shadow-2xl">
          {/* Background Image: Airplane flying above golden clouds */}
          <div className="absolute inset-0 z-0">
            <Image
              src="/hero-aircraft.jpg"
              alt="AeroFlow Boeing 787 Fleet soaring in clouds"
              fill
              className="object-cover object-center"
              priority
            />
            {/* Dark Cinematic Vignette */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#15110e] via-[#15110e]/60 to-black/40" />
          </div>

          {/* Hero Top Content */}
          <div className="relative z-10 text-center max-w-2xl mx-auto space-y-3 pt-4">
            {/* Pill Badge matching screenshot */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1c1815]/90 border border-[rgba(236,230,220,0.14)] text-[11px] font-mono uppercase tracking-widest text-[#ece6dc] shadow-md backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-[#d97a2c]" />
              <span>DIRECT-CARRIER BOOKING ENGINE</span>
            </div>

            {/* Headline matching screenshot */}
            <h1 className="font-display-italic text-4xl sm:text-6xl text-[#ece6dc] tracking-tight leading-[1.05]">
              Your Trip Starts Here
            </h1>

            {/* Subtitle matching screenshot */}
            <p className="text-xs sm:text-sm text-[#ece6dc]/90 max-w-xl mx-auto leading-relaxed">
              Your all-in-one dashboard for booking, selecting cabin seats, and managing checked luggage with real-time Redis concurrency.
            </p>
          </div>

          {/* 2. Floating Search Console (Exact match to screenshot) */}
          <div className="relative z-20 mt-8 rounded-2xl bg-[#1c1815]/95 border border-[rgba(236,230,220,0.12)] p-4 sm:p-5 shadow-[rgba(0,0,0,0.6)_0_1px_0_inset,rgba(0,0,0,0.7)_0_16px_40px_-16px] backdrop-blur-xl space-y-4">
            {/* Top Tabs: Flight / Hotel Partners */}
            <div className="flex items-center gap-4 text-xs font-medium border-b border-[rgba(236,230,220,0.08)] pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('flight')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full transition-all ${
                  activeTab === 'flight'
                    ? 'bg-[#ece6dc] text-[#15110e] font-bold shadow-sm'
                    : 'text-[#8a8278] hover:text-[#ece6dc]'
                }`}
              >
                <Plane className="w-3.5 h-3.5 transform -rotate-45" />
                <span>Flight</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('hotel')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full transition-all ${
                  activeTab === 'hotel'
                    ? 'bg-[#ece6dc] text-[#15110e] font-bold shadow-sm'
                    : 'text-[#8a8278] hover:text-[#ece6dc]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Hotel Partners</span>
              </button>

              {/* AI Concierge quick trigger in tabs */}
              <button
                type="button"
                onClick={() => setAiSearchOpen(!aiSearchOpen)}
                className="ml-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#262220] border border-[#d97a2c]/40 text-xs font-mono text-[#d97a2c] hover:bg-[#d97a2c]/10 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask AI Advisor</span>
              </button>
            </div>

            {/* Main Search Inputs Grid (Route, Departure Date, Class, Passengers, Search Button) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Module 1: ROUTE (ORIGIN → DEST) */}
              <div className="md:col-span-4 rounded-xl bg-[#15110e]/90 border border-[rgba(236,230,220,0.08)] p-2.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8a8278]">
                  <span>ROUTE (ORIGIN → DEST)</span>
                  <button
                    type="button"
                    onClick={handleSwapAirports}
                    title="Swap Origin and Destination"
                    className="hover:text-[#ece6dc] transition-colors p-0.5 rounded hover:bg-[#262220]"
                  >
                    <ArrowLeftRight className="w-3 h-3 text-[#d97a2c]" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Origin Select */}
                  <Select value={originCode} onValueChange={setOriginCode}>
                    <SelectTrigger className="h-7 px-1.5 py-0 text-xs border-none bg-transparent hover:bg-[rgba(236,230,220,0.04)] focus:ring-0 focus:outline-none">
                      <SelectValue placeholder="From: All" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">From: All</SelectItem>
                      {airportsList.map((a) => (
                        <SelectItem key={a.id} value={a.code}>
                          {a.city} ({a.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Destination Select */}
                  <div className="border-l border-[rgba(236,230,220,0.08)] pl-2">
                    <Select value={destinationCode} onValueChange={setDestinationCode}>
                      <SelectTrigger className="h-7 px-1.5 py-0 text-xs border-none bg-transparent hover:bg-[rgba(236,230,220,0.04)] focus:ring-0 focus:outline-none">
                        <SelectValue placeholder="To: All" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">To: All</SelectItem>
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

              {/* Module 2: DEPARTURE DATE */}
              <div className="md:col-span-2 rounded-xl bg-[#15110e]/90 border border-[rgba(236,230,220,0.08)] p-2.5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#8a8278] block">
                  DEPARTURE DATE
                </span>
                <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center justify-between w-full h-7 px-1.5 py-0 text-xs font-mono text-[#ece6dc] hover:text-[#d97a2c] transition-colors rounded hover:bg-[rgba(236,230,220,0.04)] text-left focus:outline-none cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <CalendarIcon className="w-3.5 h-3.5 text-[#8a8278] shrink-0" />
                        <span>
                          {departureDate
                            ? format(parseISO(departureDate), 'dd/MM/yyyy')
                            : 'Select date'}
                        </span>
                      </div>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-auto p-0 border-[rgba(236,230,220,0.12)] bg-[#1c1815] shadow-2xl"
                    align="start"
                  >
                    <Calendar
                      mode="single"
                      selected={departureDate ? parseISO(departureDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          setDepartureDate(format(date, 'yyyy-MM-dd'));
                          setDatePickerOpen(false);
                        }
                      }}
                      autoFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Module 3: CABIN CLASS */}
              <div className="md:col-span-2 rounded-xl bg-[#15110e]/90 border border-[rgba(236,230,220,0.08)] p-2.5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#8a8278] block">
                  CABIN CLASS
                </span>
                <Select value={cabinClass} onValueChange={setCabinClass}>
                  <SelectTrigger className="h-7 px-1.5 py-0 text-xs border-none bg-transparent hover:bg-[rgba(236,230,220,0.04)] focus:ring-0 focus:outline-none">
                    <SelectValue placeholder="All Classes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Classes (2-2 & 3-3)</SelectItem>
                    <SelectItem value="BUSINESS">Business Suites (1-2-1)</SelectItem>
                    <SelectItem value="ECONOMY">Economy Main (3-3-3)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Module 4: PASSENGERS */}
              <div className="md:col-span-2 rounded-xl bg-[#15110e]/90 border border-[rgba(236,230,220,0.08)] p-2.5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#8a8278] block">
                  PASSENGERS
                </span>
                <Select
                  value={passengerCount.toString()}
                  onValueChange={(val) => setPassengerCount(parseInt(val, 10))}
                >
                  <SelectTrigger className="h-7 px-1.5 py-0 text-xs border-none bg-transparent hover:bg-[rgba(236,230,220,0.04)] focus:ring-0 focus:outline-none">
                    <div className="flex items-center gap-1.5 truncate">
                      <Users className="w-3.5 h-3.5 text-[#8a8278] shrink-0" />
                      <SelectValue placeholder="1 Passenger" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 Passenger</SelectItem>
                    <SelectItem value="2">2 Passengers</SelectItem>
                    <SelectItem value="3">3 Passengers</SelectItem>
                    <SelectItem value="4">4+ Family Group</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Module 5: SEARCH BUTTON (Exact Match to Screenshot) */}
              <div className="md:col-span-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('flights-results-section');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full vn-btn-primary py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 shadow-lg"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search ({filteredFlights.length})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. AI Travel Advisor Drawer / Expandable Search */}
      {aiSearchOpen && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-4 animate-in fade-in duration-300">
          <div className="rounded-2xl bg-[#1c1815] border border-[#d97a2c]/30 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[rgba(236,230,220,0.08)] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[rgba(217,122,44,0.14)] text-[#d97a2c] flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display-italic text-2xl text-[#ece6dc]">
                    AI Travel Concierge
                  </h3>
                  <p className="text-xs text-[#8a8278]">
                    Powered by OpenAI & PostgreSQL pgvector semantic cosine similarity
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAiSearchOpen(false)}
                className="p-1 rounded-full text-[#8a8278] hover:text-[#ece6dc]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* AI Natural Query Input */}
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAiSearch();
                }}
                placeholder="Ask in English or Arabic (e.g. 'Warm beach holiday with 35kg luggage under $400' or 'عطلة عائلية دافئة مع حقائب كثيرة')..."
                className="w-full bg-[#15110e] border border-[rgba(236,230,220,0.12)] rounded-full px-4 py-2.5 text-xs text-[#ece6dc] focus:outline-none focus:border-[#d97a2c]"
              />
              <button
                type="button"
                onClick={() => handleAiSearch()}
                disabled={isAiLoading || !aiPrompt.trim()}
                className="vn-btn-primary px-5 py-2.5 text-xs shrink-0 disabled:opacity-45"
              >
                {isAiLoading ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Searching...
                  </span>
                ) : (
                  'Query AI'
                )}
              </button>
            </div>

            {/* AI Response Output */}
            {aiResponse && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {aiResponse.matchedDestinations.slice(0, 3).map((d) => (
                    <div
                      key={d.id}
                      className="p-3.5 rounded-[10px] bg-[#15110e] border border-[rgba(236,230,220,0.08)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display-italic text-lg text-[#ece6dc]">
                          {d.city}, {d.country}
                        </span>
                        <span className="font-mono text-[10px] text-[#d97a2c] bg-[rgba(217,122,44,0.14)] px-2 py-0.5 rounded-full">
                          {Math.round(d.similarityScore * 100)}% Match
                        </span>
                      </div>
                      <p className="text-xs text-[#8a8278] line-clamp-3 leading-relaxed">
                        {d.content}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const airport = airportsList.find(
                            (a) => a.city.toLowerCase() === d.city.toLowerCase()
                          );
                          if (airport) {
                            setDestinationCode(airport.code);
                            setAiSearchOpen(false);
                          }
                        }}
                        className="text-xs font-mono text-[#d97a2c] hover:underline block pt-1"
                      >
                        View Direct Flights →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Travelers Spot Section (Exact Match to Screenshot) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display-italic text-3xl sm:text-4xl text-[#ece6dc] tracking-tight">
              Travelers Spot
            </h2>
            <p className="text-xs text-[#8a8278] mt-1">
              Handpicked global destinations operated directly by AeroFlow.
            </p>
          </div>

          {/* Filter Pills from Screenshot: Popular (active), Near Me, Special Offers */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSpotFilter('popular')}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all ${
                activeSpotFilter === 'popular'
                  ? 'bg-[#ece6dc] text-[#15110e] font-bold shadow-sm'
                  : 'bg-[#262220] text-[#8a8278] border border-[rgba(236,230,220,0.08)] hover:text-[#ece6dc]'
              }`}
            >
              Popular
            </button>
            <button
              type="button"
              onClick={() => setActiveSpotFilter('near')}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all ${
                activeSpotFilter === 'near'
                  ? 'bg-[#ece6dc] text-[#15110e] font-bold shadow-sm'
                  : 'bg-[#262220] text-[#8a8278] border border-[rgba(236,230,220,0.08)] hover:text-[#ece6dc]'
              }`}
            >
              Near Me
            </button>
            <button
              type="button"
              onClick={() => setActiveSpotFilter('offers')}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all ${
                activeSpotFilter === 'offers'
                  ? 'bg-[#ece6dc] text-[#15110e] font-bold shadow-sm'
                  : 'bg-[#262220] text-[#8a8278] border border-[rgba(236,230,220,0.08)] hover:text-[#ece6dc]'
              }`}
            >
              Special Offers
            </button>
          </div>
        </div>

        {/* 4 Cards Grid Matching Screenshot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {travelersSpots.map((spot) => (
            <div
              key={spot.id}
              onClick={() => {
                const airport = airportsList.find((a) => a.code === spot.code);
                if (airport) {
                  setDestinationCode(airport.code);
                  const el = document.getElementById('flights-results-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="group relative overflow-hidden rounded-2xl bg-[#1c1815] border border-[rgba(236,230,220,0.08)] hover:border-[rgba(236,230,220,0.20)] transition-all cursor-pointer shadow-xl flex flex-col justify-between"
            >
              {/* Card Image with Badges */}
              <div className="relative h-48 sm:h-52 w-full overflow-hidden">
                <Image
                  src={spot.image}
                  alt={spot.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1c1815] via-transparent to-black/30" />

                {/* Discount Tag Badge matching screenshot */}
                <div className="absolute top-3 left-3 px-2 py-0.5 rounded-[4px] bg-[#d97a2c] text-[#15110e] text-[10px] font-mono font-bold flex items-center gap-1 shadow-md">
                  <Tag className="w-2.5 h-2.5" />
                  <span>{spot.badge}</span>
                </div>

                {/* Heart wishlist button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  className="absolute top-3 right-3 w-7 h-7 rounded-full bg-[#15110e]/70 text-[#ece6dc] hover:text-[#d97a2c] flex items-center justify-center transition-colors backdrop-blur-sm"
                >
                  <Heart className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Card Information */}
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base text-[#ece6dc] group-hover:text-[#d97a2c] transition-colors truncate">
                    {spot.title}
                  </h3>
                  <div className="flex items-center gap-1 text-[11px] font-mono text-[#d97a2c]">
                    <Star className="w-3 h-3 fill-current" />
                    <span>{spot.rating}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8a8278] text-[11px]">{spot.location}</span>
                  <div className="text-right">
                    <span className="text-[10px] text-[#8a8278] mr-1">From</span>
                    <span className="font-mono text-sm font-bold text-[#d97a2c]">
                      ${spot.price}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Available Direct Flights List */}
      <section
        id="flights-results-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 space-y-4 pt-4"
      >
        <div className="flex items-baseline justify-between border-b border-[rgba(236,230,220,0.08)] pb-3">
          <div>
            <h3 className="font-display-italic text-2xl sm:text-3xl text-[#ece6dc]">
              Available Direct Flights
            </h3>
            <p className="text-xs text-[#8a8278] mt-0.5">
              Select a flight to view interactive cabin map, hold seats with Redis 10m TTL, and add luggage.
            </p>
          </div>
          <span className="font-mono text-xs text-[#8a8278]">
            {filteredFlights.length} Flights Found
          </span>
        </div>

        {filteredFlights.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-[#1c1815] border border-[rgba(236,230,220,0.08)] space-y-3">
            <Plane className="w-8 h-8 mx-auto text-[#8a8278] transform -rotate-45" />
            <p className="font-display-italic text-xl text-[#ece6dc]">
              No flights match your exact route criteria
            </p>
            <p className="text-xs text-[#8a8278]">
              Try resetting your origin or destination dropdowns to view all routes.
            </p>
            <button
              type="button"
              onClick={() => {
                setOriginCode('ALL');
                setDestinationCode('ALL');
              }}
              className="vn-btn-secondary text-xs px-4 py-2 mt-2"
            >
              Show All Flights
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFlights.map((flight) => {
              const dep = new Date(flight.departureTime);
              const arr = new Date(flight.arrivalTime);
              const durationHrs = Math.floor((arr.getTime() - dep.getTime()) / 3600000);
              const durationMins = Math.floor(
                ((arr.getTime() - dep.getTime()) % 3600000) / 60000
              );

              return (
                <div
                  key={flight.id}
                  className="rounded-2xl bg-[#1c1815] border border-[rgba(236,230,220,0.08)] p-5 sm:p-6 shadow-xl hover:border-[rgba(236,230,220,0.20)] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  {/* Left: Flight Details */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-10">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#ece6dc] px-2.5 py-0.5 rounded-full bg-[#262220] border border-[rgba(236,230,220,0.10)]">
                          {flight.flightNumber}
                        </span>
                        <span className="font-display-italic text-sm text-[#8a8278]">
                          {flight.aircraftModel}
                        </span>
                      </div>

                      {/* Route Times */}
                      <div className="flex items-center gap-5 mt-3">
                        <div>
                          <div className="font-mono text-2xl font-bold text-[#ece6dc]">
                            {flight.origin.code}
                          </div>
                          <div className="font-display-italic text-xs text-[#8a8278]">
                            {flight.origin.city}
                          </div>
                          <div className="font-mono text-[11px] text-[#8a8278] mt-0.5">
                            {dep.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>

                        <div className="flex flex-col items-center px-2">
                          <span className="text-[10px] font-mono text-[#d97a2c]">
                            {durationHrs}h {durationMins}m
                          </span>
                          <div className="w-16 sm:w-24 h-[1px] bg-[rgba(236,230,220,0.14)] relative my-1">
                            <Plane className="w-3 h-3 text-[#8a8278] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transform rotate-90" />
                          </div>
                          <span className="text-[9px] font-mono text-[#8a8278]">NONSTOP</span>
                        </div>

                        <div>
                          <div className="font-mono text-2xl font-bold text-[#ece6dc]">
                            {flight.destination.code}
                          </div>
                          <div className="font-display-italic text-xs text-[#8a8278]">
                            {flight.destination.city}
                          </div>
                          <div className="font-mono text-[11px] text-[#8a8278] mt-0.5">
                            {arr.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Cabin Details & Date */}
                    <div className="sm:border-l border-[rgba(236,230,220,0.08)] sm:pl-6 space-y-1 text-xs text-[#8a8278]">
                      <div className="flex items-center gap-1.5 font-mono text-[#ece6dc]">
                        <CalendarIcon className="w-3.5 h-3.5 text-[#8a8278]" />
                        <span>
                          {dep.toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-1 font-mono text-[11px]">
                        <span className="px-2 py-0.5 rounded-[4px] bg-[#262220] text-[#ece6dc]">
                          {flight.businessAvailable} Suites Free
                        </span>
                        <span className="px-2 py-0.5 rounded-[4px] bg-[#262220] text-[#ece6dc]">
                          {flight.economyAvailable} Economy Free
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Fare & CTA Button */}
                  <div className="flex items-center justify-between lg:justify-end gap-6 border-t lg:border-t-0 border-[rgba(236,230,220,0.08)] pt-4 lg:pt-0">
                    <div className="text-left lg:text-right">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#8a8278] block">
                        Fares From
                      </span>
                      <span className="font-mono text-2xl font-bold text-[#ece6dc]">
                        ${parseFloat(flight.basePrice).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-[#8a8278] block font-mono">
                        Included luggage free
                      </span>
                    </div>

                    <Link
                      href={`/flights/${flight.id}`}
                      className="vn-btn-primary py-3 px-6 text-xs font-semibold flex items-center gap-2 group"
                    >
                      <span>Select Seats & Luggage</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
