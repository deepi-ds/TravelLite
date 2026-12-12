import React, { useState } from 'react';
import { ArrowUpRight, Compass, Heart, MapPin, Star } from 'lucide-react';
import {
  formatLocationLine,
  formatMoney,
  pickArtworkVariant,
  type GlobalDestination,
} from '../services/globalDestinationService';
import { DestinationArtwork } from './DestinationArtwork';

interface GlobalDestinationCardProps {
  destination: GlobalDestination;
  isSaved: boolean;
  displayCurrency?: string;
  usdRate?: number;
  onToggleSave: (destination: GlobalDestination) => void;
  onOpenDetails: (destination: GlobalDestination) => void;
  onPlanTrip: (destination: GlobalDestination) => void;
}

export const GlobalDestinationCard: React.FC<GlobalDestinationCardProps> = ({
  destination,
  isSaved,
  displayCurrency = 'INR',
  usdRate,
  onToggleSave,
  onOpenDetails,
  onPlanTrip,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const locationLine = formatLocationLine(destination);
  const artworkVariant = pickArtworkVariant(destination.category_id, destination.destination_name);
  const showImage = Boolean(destination.image_url && !imgFailed);

  const dailyAmount =
    displayCurrency === 'INR'
      ? destination.average_daily_budget_inr
      : usdRate
        ? Math.round(destination.average_daily_budget_usd * usdRate)
        : destination.average_daily_budget_usd;
  const shownCurrency = displayCurrency === 'INR' || usdRate ? displayCurrency : 'USD';

  return (
    <article className="group bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden flex flex-col transition-shadow hover:shadow-md">
      <div className="relative aspect-[16/10] bg-[#DDF3ED]/50 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenDetails(destination)}
          className="block w-full h-full text-left cursor-pointer"
          aria-label={`Open details for ${destination.destination_name}`}
        >
          {showImage ? (
            <img
              src={destination.image_url}
              alt={destination.destination_name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <DestinationArtwork
              variant={artworkVariant}
              alt={destination.destination_name}
              className="w-full h-full"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => onToggleSave(destination)}
          aria-label={
            isSaved
              ? `Remove ${destination.destination_name} from saved places`
              : `Save ${destination.destination_name}`
          }
          aria-pressed={isSaved}
          className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-full bg-white/92 backdrop-blur-xs text-[#18323B] flex items-center justify-center shadow-xs hover:bg-white transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              isSaved ? 'fill-[#FF8066] text-[#FF8066]' : 'text-[#18323B]'
            }`}
          />
        </button>

        {showImage && destination.image_attribution && (
          <span className="absolute bottom-2 left-2.5 right-2.5 text-[10px] text-white/90 drop-shadow-xs truncate pointer-events-none">
            {destination.image_attribution}
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5E7680]">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
            <span className="truncate">{locationLine}</span>
          </span>
          {destination.distance_km !== null && (
            <span className="shrink-0 tabular-nums font-medium text-[#06636E]">
              {destination.distance_km} km
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetails(destination)}
          className="mt-1.5 text-left cursor-pointer"
        >
          <h3 className="font-display text-lg font-semibold text-[#18323B] group-hover:text-[#087F8C] transition-colors leading-snug line-clamp-1">
            {destination.destination_name}
          </h3>
        </button>

        <p className="mt-1 text-xs text-[#4A636C] truncate">
          {destination.category_names.slice(0, 3).join(' · ')}
        </p>

        <p className="mt-2.5 text-sm text-[#4A636C] leading-relaxed line-clamp-2 flex-1">
          {destination.description}
        </p>

        {destination.is_hidden_gem && destination.hidden_gem_basis && (
          <p className="mt-2.5 pt-2 border-t border-[#18323B]/6 text-[11px] text-[#06636E] flex items-start gap-1.5 line-clamp-2">
            <Compass className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#087F8C]" />
            <span>{destination.hidden_gem_basis}</span>
          </p>
        )}

        <div className="mt-4 pt-3.5 border-t border-[#18323B]/8 flex items-end justify-between gap-3">
          <div>
            <span className="block text-[11px] text-[#5E7680]">Est. daily budget</span>
            <span className="font-display text-base font-semibold text-[#18323B] tabular-nums">
              {formatMoney(dailyAmount, shownCurrency)}
            </span>
            <span className="text-[11px] text-[#5E7680]"> / day</span>
            {destination.rating !== null && (
              <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-medium text-[#18323B] tabular-nums">
                <Star className="w-3 h-3 fill-[#FF8066] text-[#FF8066]" />
                {destination.rating.toFixed(1)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onPlanTrip(destination)}
              className="min-h-[38px] px-3 rounded-xl border border-[#18323B]/15 text-xs font-medium text-[#18323B] hover:bg-[#FAF9F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              Add trip
            </button>
            <button
              type="button"
              onClick={() => onOpenDetails(destination)}
              className="inline-flex items-center gap-1 min-h-[38px] px-3.5 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Explore</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
