export interface ConciergeQueryRequest {
  prompt: string;
  maxBudget?: number;
  minBaggageKg?: number;
  preferredClass?: 'ECONOMY' | 'BUSINESS';
  targetDate?: string;
  limit?: number;
}

export interface ExtractedCriteria {
  semanticQuery: string;
  isBeach: boolean;
  isFamily: boolean;
  requiresExtraBaggage: boolean;
  minBaggageKg: number;
  maxBudget?: number;
  preferredClass?: 'ECONOMY' | 'BUSINESS';
  targetDate?: string;
}

export interface MatchedDestination {
  id: string;
  city: string;
  country: string;
  content: string;
  similarityScore: number;
}

export interface FlightBaggageDetails {
  includedAllowanceKg: number;
  extraBaggagePricePerKg: string;
  hasExtraAllowanceOption: boolean;
}

export interface RecommendedFlight {
  flightId: string;
  flightNumber: string;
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
  departureTime: string;
  arrivalTime: string;
  basePrice: string;
  matchedCity: string;
  availableSeatsCount: number;
  baggageDetails: FlightBaggageDetails;
  availableClasses: ('ECONOMY' | 'BUSINESS')[];
  lowestPriceForClass: {
    economy?: string;
    business?: string;
  };
}

export interface SuggestedFilters {
  destinationCity: string;
  destinationAirportCode?: string;
  cabinClass: 'ECONOMY' | 'BUSINESS';
  minBaggageKg: number;
  maxBudget?: number;
  targetDepartureDate?: string;
}

export interface ConciergeQueryResponse {
  prompt: string;
  aiExplanation: string;
  matchedDestinations: MatchedDestination[];
  recommendedFlights: RecommendedFlight[];
  suggestedFilters: SuggestedFilters;
}
