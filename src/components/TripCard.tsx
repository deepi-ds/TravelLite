import React, { useMemo } from 'react';
import { ArrowRight, Edit3, Trash2 } from 'lucide-react';
import { INITIAL_DESTINATIONS } from '../data/destinations';
import type { Booking, Trip } from '../types';
import { calculateTripBudget, formatINR } from '../utils/budgetCalculator';
import { formatDateRange, isTripCompleted } from '../utils/dateUtils';
import { DestinationArtwork } from './DestinationArtwork';

interface TripCardProps {
  trip: Trip;
  bookings: Booking[];
  isOffline?: boolean;
  onOpen: (tripId: string) => void;
  onEdit?: (trip: Trip) => void;
  onDelete?: (trip: Trip) => void;
}

export const TripCard: React.FC<TripCardProps> = ({
  trip,
  bookings,
  isOffline = false,
  onOpen,
  onEdit,
  onDelete,
}) => {
  const summary = calculateTripBudget(trip, bookings);
  const completed = isTripCompleted(trip.endDate, trip.status);
  const activityCount = trip.itinerary.reduce((acc, day) => acc + day.activities.length, 0);
  const linkedCount = bookings.filter(
    (b) => b.tripId === trip.id && b.reservationStatus !== 'cancelled'
  ).length;

  const matchedDest = useMemo(() => {
    const q = trip.destination.trim().toLowerCase();
    if (!q) return undefined;
    return INITIAL_DESTINATIONS.find((d) => {
      const shortName = d.name.split('&')[0].split(',')[0].trim().toLowerCase();
      return (
        d.id.toLowerCase() === q ||
        shortName === q ||
        d.name.toLowerCase().includes(q) ||
        q.includes(shortName) ||
        d.location.toLowerCase() === q
      );
    });
  }, [trip.destination]);

  return (
    <article className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onOpen(trip.id)}
        className="relative aspect-[16/7] w-full overflow-hidden block text-left cursor-pointer"
        aria-label={`Open ${trip.title} itinerary`}
      >
        <DestinationArtwork
          src={matchedDest?.image}
          alt={trip.destination}
          subtitle={trip.destination}
          resolveQuery={trip.destination}
          enableLiveResolve={!isOffline}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
        />
      </button>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#5E7680] truncate">
                <span className={completed ? 'text-[#4A636C] font-medium' : 'text-[#087F8C] font-medium'}>
                  {completed ? 'Completed' : 'Upcoming'}
                </span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{formatDateRange(trip.startDate, trip.endDate)}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {summary.days} {summary.days === 1 ? 'day' : 'days'}
                </span>
              </p>
              <button
                type="button"
                onClick={() => onOpen(trip.id)}
                className="mt-1 text-left cursor-pointer block max-w-full"
              >
                <h3 className="font-display text-lg font-semibold text-[#18323B] hover:text-[#087F8C] transition-colors truncate">
                  {trip.title}
                </h3>
              </button>
              <p className="text-sm text-[#4A636C] mt-0.5 truncate">
                {trip.startLocation} to {trip.destination}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {trip.travellers} {trip.travellers === 1 ? 'traveller' : 'travellers'}
                </span>
              </p>
            </div>

            {(onEdit || onDelete) && (
              <div className="flex items-center gap-1 shrink-0">
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(trip)}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] hover:text-[#18323B] cursor-pointer"
                    aria-label={`Edit ${trip.title}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(trip)}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    aria-label={`Delete ${trip.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-[#18323B]/8">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-[#4A636C]">Estimated total</span>
              <span className="tabular-nums font-semibold text-[#18323B]">
                {formatINR(summary.grandTotal)}{' '}
                <span className="font-normal text-[#5E7680]">/ {formatINR(summary.budget)}</span>
              </span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-[#FAF9F4] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  summary.isOverBudget ? 'bg-[#C4462E]' : 'bg-[#087F8C]'
                }`}
                style={{ width: `${Math.max(4, summary.percentUsed)}%` }}
              />
            </div>
            <p className={`mt-1.5 text-xs tabular-nums ${summary.isOverBudget ? 'text-[#C4462E] font-medium' : 'text-[#5E7680]'}`}>
              {summary.isOverBudget
                ? `${formatINR(Math.abs(summary.remaining))} over budget`
                : `${formatINR(summary.remaining)} remaining`}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-[#5E7680]">
          <span className="tabular-nums truncate">
            {activityCount} {activityCount === 1 ? 'activity' : 'activities'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {linkedCount} linked {linkedCount === 1 ? 'booking' : 'bookings'}
          </span>
          <button
            type="button"
            onClick={() => onOpen(trip.id)}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#087F8C] hover:text-[#06636E] whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            <span>Open plan</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
