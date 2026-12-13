import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CloudSun,
  Dices,
  Gem,
  ShieldAlert,
  Ticket,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { DestinationCard } from '../components/DestinationCard';
import { GlobalDestinationCard } from '../components/GlobalDestinationCard';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import { MoodSelector } from '../components/MoodSelector';
import { TripCard } from '../components/TripCard';
import { WeatherCard } from '../components/WeatherCard';
import { GENERATED_IMAGES } from '../data/destinations';
import {
  fetchDestinations,
  type GlobalDestination,
} from '../services/globalDestinationService';
import type { Booking, Destination, RouteKey, TravelMood, Trip, User, WeatherData } from '../types';
import { calculateTripBudget, formatINR } from '../utils/budgetCalculator';
import { formatDateRange, isTripCompleted } from '../utils/dateUtils';

interface HomeProps {
  user: User;
  destinations: Destination[];
  savedGlobalIds: Set<string>;
  displayCurrency: string;
  usdRate?: number;
  trips: Trip[];
  bookings: Booking[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  isOffline: boolean;
  onToggleOfflinePreview: () => void;
  onNavigate: (route: RouteKey) => void;
  onSearchExplore: (query: string) => void;
  onOpenMood: (mood: TravelMood) => void;
  onSelectDestination: (destination: Destination) => void;
  onToggleFavourite: (id: string) => void;
  onOpenGlobalDetails: (destination: GlobalDestination) => void;
  onToggleSaveGlobal: (destination: GlobalDestination) => void;
  onPlanGlobalDestination: (destination: GlobalDestination) => void;
  onOpenTrip: (tripId: string) => void;
  onPlanDestination: (destination: Destination) => void;
}

export const Home: React.FC<HomeProps> = ({
  user,
  destinations,
  savedGlobalIds,
  displayCurrency,
  usdRate,
  trips,
  bookings,
  weather,
  weatherLoading,
  isOffline,
  onToggleOfflinePreview,
  onNavigate,
  onSearchExplore,
  onOpenMood,
  onSelectDestination,
  onToggleFavourite,
  onOpenGlobalDetails,
  onToggleSaveGlobal,
  onPlanGlobalDestination,
  onOpenTrip,
  onPlanDestination,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [pickedMood, setPickedMood] = useState<TravelMood | ''>(user.preferences.travelStyle || '');
  const [globalFeatured, setGlobalFeatured] = useState<GlobalDestination[]>([]);
  const [globalLoading, setGlobalLoading] = useState(!isOffline);

  useEffect(() => {
    if (isOffline) {
      setGlobalLoading(false);
      return;
    }
    const controller = new AbortController();
    setGlobalLoading(true);
    // Load pan-India and worldwide gateways from open geo catalog without consuming Google Maps daily quota on idle home load
    fetchDestinations({ limit: 6, page: 1, provider: 'open' }, false, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setGlobalFeatured(res.results || []);
          setGlobalLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setGlobalLoading(false);
        }
      });
    return () => {
      controller.abort();
    };
  }, [isOffline]);

  useEffect(() => {
    setPickedMood(user.preferences.travelStyle || '');
  }, [user.preferences.travelStyle]);

  const firstName = user.name.trim().split(/\s+/)[0] || '';
  const upcomingTrips = trips.filter((t) => !isTripCompleted(t.endDate, t.status));
  const currentTrip = upcomingTrips[0] ?? trips[0];
  const currentSummary = currentTrip ? calculateTripBudget(currentTrip, bookings) : null;

  const popularFallback = destinations.filter((d) => d.isPopular).slice(0, 3);
  const hiddenGemsFallback = destinations.filter((d) => d.isHiddenGem).slice(0, 3);
  const favSet = new Set(user.favouriteDestinationIds);

  const handleSearchSubmit = (e?: React.FormEvent, override?: string) => {
    if (e) e.preventDefault();
    onSearchExplore((override !== undefined ? override : searchTerm).trim());
  };

  return (
    <div className="space-y-8 sm:space-y-10 animate-view-in">
      {/* 1. Editorial Hero Anchor */}
      <section className="relative rounded-3xl bg-[#18323B] min-h-[340px] sm:min-h-[390px] flex items-end">
        <div className="absolute inset-0 rounded-3xl overflow-hidden">
          <DestinationArtwork
            src={GENERATED_IMAGES.kodaikanal}
            alt="Misty sunrise above mountain lake framed by highland forests"
            variant="mist-hills"
            heroMode
            eager
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#18323B]/94 via-[#18323B]/50 to-[#18323B]/20" />
        </div>

        <div className="relative z-10 w-full p-6 sm:p-9 lg:p-11 max-w-3xl">
          <p className="text-sm text-[#DDF3ED] font-medium">
            {firstName
              ? `Welcome back, ${firstName} · Plan Smarter. Travel Better. Remember Forever.`
              : 'Welcome to TravelLite · Plan Smarter. Travel Better. Remember Forever.'}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-tight text-white leading-[1.15]">
            Discover any destination across India and the world.
          </h1>

          <form
            onSubmit={(e) => handleSearchSubmit(e)}
            className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-2 rounded-2xl shadow-lg max-w-xl"
          >
            <LocationAutocomplete
              value={searchTerm}
              onChange={setSearchTerm}
              onSelectSuggestion={(s) => handleSearchSubmit(undefined, s.label)}
              onSubmit={(val) => handleSearchSubmit(undefined, val)}
              placeholder="Search Ooty, Manali, Kashmir, Paris, Tokyo, Bali..."
              ariaLabel="Search worldwide destinations"
              disabled={isOffline}
              inputClassName="border-0 bg-transparent rounded-xl focus:border-0"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('hidden-gems')}
              className="inline-flex items-center gap-2 font-medium text-white hover:text-[#DDF3ED] transition-colors cursor-pointer min-h-[40px]"
            >
              <Gem className="w-4 h-4 text-[#DDF3ED]" />
              <span>Find hidden gems</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('budget-calculator')}
              className="inline-flex items-center gap-2 font-medium text-white hover:text-[#DDF3ED] transition-colors cursor-pointer min-h-[40px]"
            >
              <Calculator className="w-4 h-4 text-[#DDF3ED]" />
              <span>Estimate trip budget</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('surprise-me')}
              className="inline-flex items-center gap-2 font-medium text-white hover:text-[#FF8066] transition-colors cursor-pointer min-h-[40px]"
            >
              <Dices className="w-4 h-4 text-[#FF8066]" />
              <span>Surprise me</span>
            </button>
            <button
              type="button"
              onClick={onToggleOfflinePreview}
              className="inline-flex items-center gap-2 text-white/85 hover:text-white transition-colors cursor-pointer min-h-[40px]"
            >
              {isOffline ? (
                <WifiOff className="w-4 h-4 text-[#FF8066]" />
              ) : (
                <Wifi className="w-4 h-4 text-[#DDF3ED]" />
              )}
              <span>{isOffline ? 'Offline active' : 'Offline preview'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Mood-Based Trip Planner Shortcut */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#18323B]">
              Plan by travel mood
            </h2>
            <p className="text-sm text-[#4A636C] mt-0.5">
              Choose the pace you feel like and tailor a sample budget and duration.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenMood(pickedMood || 'Peaceful')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#087F8C] hover:text-[#06636E] min-h-[40px] cursor-pointer whitespace-nowrap"
          >
            <span>
              {pickedMood ? `Match ${pickedMood.toLowerCase()} trips` : 'Open mood trip planner'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <MoodSelector
          selected={pickedMood}
          compact
          onChange={(mood) => {
            setPickedMood(mood);
            onOpenMood(mood);
          }}
        />
      </section>

      {/* 3. Quick Tools Strip */}
      <section aria-label="Quick travel companion shortcuts">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          {[
            {
              route: 'hidden-gems' as RouteKey,
              title: 'Hidden gems',
              desc: 'Radius scan up to 100 km',
              icon: Gem,
            },
            {
              route: 'budget-calculator' as RouteKey,
              title: 'Budget calculator',
              desc: '26 currencies & 3 tiers',
              icon: Calculator,
            },
            {
              route: 'bookings' as RouteKey,
              title: 'Bookings hub',
              desc: 'Bus, train, flight & stay',
              icon: Ticket,
            },
            {
              route: 'weather-assistant' as RouteKey,
              title: 'Weather & packing',
              desc: 'Forecast notes & checklist',
              icon: CloudSun,
            },
            {
              route: 'emergency-buddy' as RouteKey,
              title: 'Emergency buddy',
              desc: 'SOS toolkit & contacts',
              icon: ShieldAlert,
            },
          ].map(({ route, title, desc, icon: Icon }) => (
            <button
              key={route}
              type="button"
              onClick={() => onNavigate(route)}
              className="group bg-white rounded-2xl border border-[#18323B]/8 p-4 text-left transition-colors hover:bg-[#DDF3ED]/35 cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <Icon className="w-5 h-5 text-[#087F8C]" />
              <div className="mt-3">
                <span className="block font-display text-sm font-semibold text-[#18323B] group-hover:text-[#087F8C] transition-colors">
                  {title}
                </span>
                <span className="block text-xs text-[#5E7680] mt-0.5 leading-snug">{desc}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Global Gateways Discovery Strip */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#18323B]">
              {isOffline ? 'Cached destinations' : 'Global gateways to start exploring'}
            </h2>
            <p className="text-sm text-[#4A636C] mt-0.5">
              {isOffline
                ? 'Offline reference routes available without an internet connection.'
                : 'Live pan-India and international destinations with interactive maps, nearby spots, and indicative budgets.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#087F8C] hover:text-[#06636E] whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            <span>Explore worldwide</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {!isOffline && globalLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden">
                <div className="aspect-[16/10] bg-[#DDF3ED]/50" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3 w-1/3 rounded bg-[#18323B]/10" />
                  <div className="h-5 w-3/4 rounded bg-[#18323B]/12" />
                  <div className="h-9 w-full rounded bg-[#18323B]/8" />
                </div>
              </div>
            ))}
          </div>
        ) : !isOffline && globalFeatured.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {globalFeatured.map((dest) => (
              <GlobalDestinationCard
                key={dest.id}
                destination={dest}
                isSaved={savedGlobalIds.has(dest.id)}
                isOffline={isOffline}
                displayCurrency={displayCurrency}
                usdRate={usdRate}
                onToggleSave={onToggleSaveGlobal}
                onOpenDetails={onOpenGlobalDetails}
                onPlanTrip={onPlanGlobalDestination}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {popularFallback.map((dest) => (
              <DestinationCard
                key={dest.id}
                destination={dest}
                isFavourite={favSet.has(dest.id)}
                isOffline={isOffline}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectDestination}
                onPlanTrip={onPlanDestination}
              />
            ))}
          </div>
        )}
      </section>

      {/* 5. Hidden Gems Preview */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#18323B]">
              Hidden gems worth the detour
            </h2>
            <p className="text-sm text-[#4A636C] mt-0.5">
              Offline reference detours below, or open the radius explorer to scan near any city worldwide.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('hidden-gems')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#087F8C] hover:text-[#06636E] whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            <span>Explore worldwide gems</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {hiddenGemsFallback.map((dest) => (
            <DestinationCard
              key={dest.id}
              destination={dest}
              isFavourite={favSet.has(dest.id)}
              isOffline={isOffline}
              onToggleFavourite={onToggleFavourite}
              onSelect={onSelectDestination}
              onPlanTrip={onPlanDestination}
            />
          ))}
        </div>
      </section>

      {/* 6. Active Trip Summary + Weather Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#18323B]/8 p-6 flex flex-col justify-between">
          {currentTrip && currentSummary ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#5E7680]">
                    Current trip summary
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {formatDateRange(currentTrip.startDate, currentTrip.endDate)}
                  </p>
                  <h2 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#18323B]">
                    {currentTrip.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#4A636C]">
                    {currentTrip.startLocation} to {currentTrip.destination} ·{' '}
                    <span className="tabular-nums">
                      {currentSummary.days} {currentSummary.days === 1 ? 'day' : 'days'}
                    </span>{' '}
                    ·{' '}
                    <span className="tabular-nums">
                      {currentTrip.travellers}{' '}
                      {currentTrip.travellers === 1 ? 'traveller' : 'travellers'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTrip(currentTrip.id)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#087F8C] text-white text-sm font-medium hover:bg-[#06636E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open itinerary</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-6 pt-5 border-t border-[#18323B]/8 grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <span className="block text-xs text-[#5E7680]">Planned budget</span>
                  <span className="mt-0.5 block font-display text-lg font-semibold text-[#18323B] tabular-nums">
                    {formatINR(currentSummary.budget)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-[#5E7680]">Estimated expenses</span>
                  <span className="mt-0.5 block font-display text-lg font-semibold text-[#18323B] tabular-nums">
                    {formatINR(currentSummary.grandTotal)}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="block text-xs text-[#5E7680]">Remaining balance</span>
                  <span
                    className={`mt-0.5 block font-display text-lg font-semibold tabular-nums ${
                      currentSummary.isOverBudget ? 'text-[#C4462E]' : 'text-[#087F8C]'
                    }`}
                  >
                    {currentSummary.isOverBudget
                      ? `-${formatINR(Math.abs(currentSummary.remaining))}`
                      : formatINR(currentSummary.remaining)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 my-auto">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#18323B]">
                  No trip planned yet
                </h2>
                <p className="mt-1 text-sm text-[#4A636C]">
                  Start a smart itinerary with automatic budget tracking and offline access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('my-trips')}
                className="min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-medium hover:bg-[#06636E] whitespace-nowrap cursor-pointer"
              >
                Create first trip
              </button>
            </div>
          )}
        </div>

        <WeatherCard
          weather={weather}
          loading={weatherLoading}
          onOpenAssistant={() => onNavigate('weather-assistant')}
        />
      </section>

      {/* Upcoming Trips */}
      {upcomingTrips.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#18323B]">
                Upcoming trips
              </h2>
              <p className="text-sm text-[#4A636C] mt-0.5">
                Stored locally on this device so itineraries open without signal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my-trips')}
              className="inline-flex items-center gap-1 text-sm font-medium text-[#087F8C] hover:text-[#06636E] whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              <span>Manage trips</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {upcomingTrips.slice(0, 2).map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                bookings={bookings}
                isOffline={isOffline}
                onOpen={onOpenTrip}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
