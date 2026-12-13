export type RouteKey =
  | 'home'
  | 'explore'
  | 'destination-details'
  | 'hidden-gems'
  | 'budget-calculator'
  | 'mood-planner'
  | 'surprise-me'
  | 'my-trips'
  | 'trip-details'
  | 'bookings'
  | 'crowd-predictor'
  | 'weather-assistant'
  | 'emergency-buddy'
  | 'memories'
  | 'profile';

export type BookingCategory = 'bus' | 'train' | 'flight' | 'hotel' | 'activity' | 'my-bookings';

export type TravelMood =
  | 'Peaceful'
  | 'Adventure'
  | 'Romantic'
  | 'Fun'
  | 'Photography'
  | 'Food Exploration';

export type DestinationCategory =
  | 'Hidden waterfalls'
  | 'Nature spots'
  | 'Local food places'
  | 'Photography locations'
  | 'Historical attractions'
  | 'Peaceful destinations';

export type CrowdLevel = 'low' | 'medium' | 'high';

export type ArtworkVariant =
  | 'mist-hills'
  | 'coastal-temple'
  | 'tea-terraces'
  | 'forest-falls'
  | 'heritage-quarter'
  | 'boutique-suite'
  | 'sandbar-ocean'
  | 'chettinad-arches'
  | 'cloud-ridge'
  | 'hairpin-valley'
  | 'temple-gopuram'
  | 'boulder-ruins'
  | 'backwater-palms'
  | 'coffee-slopes';

export interface UserPreferences {
  travelStyle: TravelMood | '';
  homeCity: string;
  currency: string;
  notifications: {
    tripReminders: boolean;
    packingAlerts: boolean;
    safetyNotices: boolean;
  };
  privacy: {
    shareLocationInSOS: boolean;
    keepJournalLocalOnly: boolean;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  bio: string;
  avatar?: string;
  onboardingCompleted?: boolean;
  preferences: UserPreferences;
  favouriteDestinationIds: string[];
}

export interface ItineraryActivity {
  id: string;
  time: string;
  title: string;
  location: string;
  category: 'Sightseeing' | 'Food' | 'Transit' | 'Stay' | 'Activity' | 'Relax';
  estimatedCost: number;
  notes: string;
  completed?: boolean;
  linkedBookingId?: string;
}

export interface ItineraryDay {
  dayNumber: number;
  title: string;
  activities: ItineraryActivity[];
}

export interface TripBundleExpenses {
  foodBudget: number;
  otherExpenses: number;
  localTransport: number;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  startLocation: string;
  startDate: string;
  endDate: string;
  budget: number;
  travellers: number;
  mood?: TravelMood;
  notes?: string;
  status?: 'upcoming' | 'completed';
  itinerary: ItineraryDay[];
  bundleExpenses?: TripBundleExpenses;
  updatedAt: string;
}

export interface Destination {
  id: string;
  name: string;
  category: DestinationCategory;
  description: string;
  image?: string;
  artworkVariant: ArtworkVariant;
  estimatedCost: number; // estimated INR per person per day
  location: string;
  state: string;
  isHiddenGem: boolean;
  isPopular: boolean;
  moods: TravelMood[];
  bestMonths: string;
  idealDays: number;
  crowdLevel: CrowdLevel;
  crowdNote: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  highlights: string[];
  suggestedActivities: string[];
  nearbyQuietSpots: string[];
}

export interface Memory {
  id: string;
  title: string;
  description: string;
  image?: string;
  artworkVariant?: ArtworkVariant;
  date: string;
  destination: string;
  mood?: TravelMood;
  createdAt: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  notes?: string;
}

export interface PackingItem {
  id: string;
  name: string;
  category: 'Clothing' | 'Footwear' | 'Essentials' | 'Documents' | 'Health' | 'Weather Gear';
  isPacked: boolean;
  destination?: string;
}

export type SavedBookingType = 'bus' | 'train' | 'flight' | 'hotel' | 'activity';
export type ReservationStatus = 'upcoming' | 'completed' | 'cancelled';
export type PaymentStatus = 'demo-unpaid' | 'pending-external' | 'recorded-paid';

export interface Booking {
  id: string;
  type: SavedBookingType;
  recordKind: 'demo-draft' | 'manual-external';
  title: string;
  subtitle: string;
  provider: string;
  providerUrl: string;
  referenceCode: string;
  origin?: string;
  destination: string;
  travelDate: string;
  returnDate?: string;
  departureTime?: string;
  arrivalTime?: string;
  passengers: number;
  seatOrRoomInfo?: string;
  passengerName: string;
  passengerContact?: string;
  estimatedAmount: number;
  reservationStatus: ReservationStatus;
  paymentStatus: PaymentStatus;
  tripId?: string;
  notes?: string;
  createdAt: string;
}

export interface WeatherData {
  city: string;
  temperatureC: number;
  feelsLikeC: number;
  condition: string;
  description: string;
  humidity: number;
  windKmh: number;
  rainChance: number;
  rainNote: string;
  source: 'live' | 'sample' | 'offline-unavailable';
  notice: string;
  fetchedAt: string;
}

export interface OutfitSuggestion {
  summary: string;
  layers: string[];
  footwear: string[];
  accessories: string[];
  quickPackItems: Array<{ name: string; category: PackingItem['category'] }>;
}

export interface CrowdProfile {
  destinationId: string;
  currentDemoLevel: CrowdLevel;
  peakWindow: string;
  quietWindow: string;
  weekdayPattern: CrowdLevel;
  weekendPattern: CrowdLevel;
  hourlyScores: Array<{ label: string; level: CrowdLevel; fill: number }>;
  tip: string;
  nearbyAlternatives: Array<{ name: string; distanceKm: number; typicalLevel: CrowdLevel }>;
}

export interface BusOption {
  id: string;
  operator: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  duration: string;
  boardingPoint: string;
  droppingPoint: string;
  busType: 'AC Sleeper' | 'AC Seater' | 'Non-AC Sleeper' | 'Ultra Deluxe';
  sampleSeatsNote: string;
  pricePerSeat: number;
  rating: number;
  provider: string;
  providerUrl: string;
  supportsSeatPreview: boolean;
  sampleOccupiedSeats: string[];
}

export interface TrainOption {
  id: string;
  trainNumber: string;
  trainName: string;
  fromStation: string;
  fromCode: string;
  toStation: string;
  toCode: string;
  departure: string;
  arrival: string;
  duration: string;
  runsOn: string;
  classes: Array<{
    code: 'SL' | '3A' | '2A' | 'CC' | '2S';
    label: string;
    sampleFare: number;
  }>;
  provider: string;
  providerUrl: string;
}

export interface FlightOption {
  id: string;
  airline: string;
  flightCode: string;
  fromAirport: string;
  fromCode: string;
  toAirport: string;
  toCode: string;
  departure: string;
  arrival: string;
  duration: string;
  stops: 'Non-stop' | '1 stop';
  cabinFares: {
    Economy: number;
    'Premium Economy': number;
    Business: number;
  };
  partners: Array<{ name: string; url: string }>;
}

export interface HotelOption {
  id: string;
  name: string;
  city: string;
  area: string;
  rating: number;
  reviewCount: number;
  pricePerNight: number;
  roomType: string;
  image?: string;
  artworkVariant: ArtworkVariant;
  facilities: string[];
  cancellationNote: string;
  provider: string;
  providerUrl: string;
}

export interface ActivityOption {
  id: string;
  title: string;
  city: string;
  kind: 'Sightseeing tour' | 'Adventure experience' | 'Guided tour' | 'Local attraction' | 'Entry ticket';
  duration: string;
  description: string;
  pricePerPerson: number;
  meetingPoint: string;
  image?: string;
  artworkVariant: ArtworkVariant;
  provider: string;
  providerUrl: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}
