import React, { useEffect } from 'react';
import { ExternalLink, Heart, MapPin, Ticket, X } from 'lucide-react';
import { buildExternalMapUrl, estimateDistanceKm, getConfiguredMapProvider } from '../services/mapService';
import type { Destination } from '../types';
import { formatINR } from '../utils/budgetCalculator';
import { calculateDailyBudgetBreakdown } from '../utils/dailyBudgetBreakdown';
import { CrowdIndicator } from './CrowdIndicator';
import { DestinationArtwork } from './DestinationArtwork';

interface DestinationDetailModalProps {
  destination: Destination | null;
  homeCity: string;
  isFavourite: boolean;
  isOffline: boolean;
  onClose: () => void;
  onToggleFavourite: (id: string) => void;
  onPlanTrip: (destination: Destination) => void;
  onSearchBookings: (destination: Destination) => void;
  onOpenWeather: (city: string) => void;
}

export const DestinationDetailModal: React.FC<DestinationDetailModalProps> = ({
  destination,
  homeCity,
  isFavourite,
  isOffline,
  onClose,
  onToggleFavourite,
  onPlanTrip,
  onSearchBookings,
  onOpenWeather,
}) => {
  useEffect(() => {
    if (!destination) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [destination, onClose]);

  if (!destination) return null;

  const approxKm = estimateDistanceKm(homeCity, destination.coordinates);
  const mapUrl = buildExternalMapUrl(
    destination.name,
    destination.coordinates.lat,
    destination.coordinates.lng
  );
  const providerName = getConfiguredMapProvider() === 'google' ? 'Google Maps' : 'OpenStreetMap';

  const breakdown = calculateDailyBudgetBreakdown(destination.estimatedCost, destination.category);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/50 backdrop-blur-xs md:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dest-modal-title"
    >
      <div
        className="w-full md:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <DestinationArtwork
            src={destination.image}
            alt={destination.name}
            variant={destination.artworkVariant}
            subtitle={destination.location}
            resolveQuery={destination.name.split('&')[0].trim()}
            resolveLocation={destination.state}
            enableLiveResolve={!isOffline}
            heroMode
            eager
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#18323B]/75 via-[#18323B]/15 to-transparent pointer-events-none" />
          <div className="absolute top-3.5 right-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavourite(destination.id)}
              aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full bg-white/92 text-[#18323B] cursor-pointer"
            >
              <Heart className={`w-5 h-5 ${isFavourite ? 'fill-[#FF8066] text-[#FF8066]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close destination guide"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full bg-white/92 text-[#18323B] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <p className="text-xs text-white/85">
              {destination.category} · {destination.location}, {destination.state}
            </p>
            <h2 id="dest-modal-title" className="font-display text-2xl font-semibold mt-0.5">
              {destination.name}
            </h2>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#18323B]/8 text-sm">
            <div>
              <span className="block text-xs text-[#5E7680]">Est. daily budget</span>
              <span className="font-semibold text-[#18323B] tabular-nums">
                {formatINR(breakdown.totalDailyBudget)}/day
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#5E7680]">Ideal stay</span>
              <span className="font-semibold text-[#18323B] tabular-nums">
                {destination.idealDays} {destination.idealDays === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#5E7680]">Best months</span>
              <span className="font-semibold text-[#18323B]">{destination.bestMonths}</span>
            </div>
            <div>
              <span className="block text-xs text-[#5E7680]">Crowd pattern</span>
              <div className="mt-0.5">
                <CrowdIndicator level={destination.crowdLevel} compact />
              </div>
            </div>
          </div>

          <div>
            <p className="text-[15px] text-[#18323B] leading-relaxed">{destination.description}</p>
            <p className="mt-2 text-xs text-[#5E7680]">
              Sample guide note: {destination.crowdNote}
              {homeCity.trim() && approxKm !== null
                ? ` Approx. ${approxKm} km road distance estimate from ${homeCity}.`
                : ''}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF9F4] border border-[#18323B]/8 p-4 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#18323B]">Estimated Daily Budget</h3>
              <span className="text-[11px] text-[#5E7680]">Per person / day</span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C]">Accommodation</dt>
                <dd className="font-medium text-[#18323B] tabular-nums">{formatINR(breakdown.accommodation)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C]">Food</dt>
                <dd className="font-medium text-[#18323B] tabular-nums">{formatINR(breakdown.food)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C]">Local Transportation</dt>
                <dd className="font-medium text-[#18323B] tabular-nums">{formatINR(breakdown.localTransportation)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C]">Sightseeing and Activities</dt>
                <dd className="font-medium text-[#18323B] tabular-nums">{formatINR(breakdown.sightseeingAndActivities)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C]">Other Expenses</dt>
                <dd className="font-medium text-[#18323B] tabular-nums">{formatINR(breakdown.otherExpenses)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-[#18323B]/8">
                <dt className="font-semibold text-[#18323B]">Total Estimated Daily Budget</dt>
                <dd className="font-semibold text-[#087F8C] tabular-nums">{formatINR(breakdown.totalDailyBudget)}</dd>
              </div>
            </dl>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-[#18323B]">Suggested activities</h3>
              <ul className="mt-2.5 space-y-2 text-sm text-[#4A636C]">
                {destination.suggestedActivities.map((item) => (
                  <li key={item} className="leading-snug flex gap-2">
                    <span className="text-[#087F8C] font-bold" aria-hidden="true">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#18323B]">Quieter nearby spots</h3>
              <ul className="mt-2.5 space-y-2 text-sm text-[#4A636C]">
                {destination.nearbyQuietSpots.map((spot) => (
                  <li key={spot} className="leading-snug flex gap-2">
                    <span className="text-[#FF8066] font-bold" aria-hidden="true">·</span>
                    <span>{spot}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-[#5E7680] tabular-nums">
                Saved coordinates: {destination.coordinates.lat.toFixed(4)}° N,{' '}
                {destination.coordinates.lng.toFixed(4)}° E
              </p>
              {isOffline ? (
                <p className="mt-1.5 text-xs text-[#C4462E]">
                  Live map tiles are unavailable offline. Saved coordinates remain accessible.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-medium">
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#087F8C] hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Open in {providerName}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenWeather(destination.name.split('&')[0].split(',')[0].trim());
                    }}
                    className="text-[#087F8C] hover:underline cursor-pointer"
                  >
                    Weather & outfit hints
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#18323B]/8 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPlanTrip(destination);
              }}
              className="flex-1 min-h-[46px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors cursor-pointer"
            >
              Create trip for {destination.name.split('&')[0].split(',')[0].trim()}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSearchBookings(destination);
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#DDF3ED] text-[#06636E] text-sm font-semibold hover:bg-[#087F8C]/15 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              <span>Find transport & stays</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
