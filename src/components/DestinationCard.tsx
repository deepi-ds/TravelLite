import React from 'react';
import { ArrowRight, Heart } from 'lucide-react';
import type { Destination } from '../types';
import { CrowdIndicator } from './CrowdIndicator';
import { DestinationArtwork } from './DestinationArtwork';

interface DestinationCardProps {
  destination: Destination;
  isFavourite: boolean;
  isOffline?: boolean;
  onToggleFavourite: (id: string) => void;
  onSelect: (destination: Destination) => void;
  onPlanTrip?: (destination: Destination) => void;
  compact?: boolean;
}

export const DestinationCard: React.FC<DestinationCardProps> = ({
  destination,
  isFavourite,
  isOffline = false,
  onToggleFavourite,
  onSelect,
  onPlanTrip,
  compact = false,
}) => {
  return (
    <article className="group flex flex-col bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(destination)}
          className="block w-full h-full text-left cursor-pointer"
          aria-label={`View details for ${destination.name}`}
        >
          <DestinationArtwork
            src={destination.image}
            alt={`${destination.name} in ${destination.state}`}
            variant={destination.artworkVariant}
            subtitle={destination.location}
            resolveQuery={destination.name.split('&')[0].trim()}
            resolveLocation={destination.state}
            enableLiveResolve={!isOffline}
            className="w-full h-full"
            imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavourite(destination.id);
          }}
          aria-pressed={isFavourite}
          aria-label={
            isFavourite
              ? `Remove ${destination.name} from favourites`
              : `Save ${destination.name} to favourites`
          }
          className="absolute top-2.5 right-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/92 text-[#18323B] shadow-xs transition-colors hover:bg-white cursor-pointer"
        >
          <Heart
            className={`w-[18px] h-[18px] ${
              isFavourite ? 'fill-[#FF8066] text-[#FF8066]' : 'text-[#18323B]'
            }`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-xs text-[#5E7680] truncate">
          {destination.category}
          <span className="mx-1.5" aria-hidden="true">·</span>
          {destination.state}
          {destination.isHiddenGem && (
            <>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="text-[#087F8C] font-medium">Hidden gem</span>
            </>
          )}
        </p>

        <button
          type="button"
          onClick={() => onSelect(destination)}
          className="mt-1 text-left cursor-pointer"
        >
          <h3 className="font-display text-base sm:text-[17px] font-semibold text-[#18323B] group-hover:text-[#087F8C] transition-colors leading-snug">
            {destination.name}
          </h3>
        </button>

        <p className="mt-1.5 text-sm text-[#4A636C] leading-relaxed line-clamp-2">
          {destination.description}
        </p>

        <div className="mt-3 pt-3 border-t border-[#18323B]/8 flex items-center justify-between gap-2 text-xs">
          <CrowdIndicator level={destination.crowdLevel} compact />
          <span className="tabular-nums text-[#5E7680] font-medium whitespace-nowrap">
            {destination.idealDays} {destination.idealDays === 1 ? 'day' : 'days'} stay
          </span>
        </div>

        {!compact && (
          <div className="mt-3.5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onSelect(destination)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#087F8C] hover:text-[#06636E] min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <span>View guide</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {onPlanTrip && (
              <button
                type="button"
                onClick={() => onPlanTrip(destination)}
                className="px-3.5 py-2 min-h-[40px] rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold hover:bg-[#087F8C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Plan trip
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
