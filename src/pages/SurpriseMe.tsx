import React, { useState } from 'react';
import { BookmarkPlus, Dices, RefreshCw } from 'lucide-react';
import { CrowdIndicator } from '../components/CrowdIndicator';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { DESTINATION_CATEGORIES, pickSurpriseDestination } from '../services/destinationService';
import type { Destination, DestinationCategory } from '../types';
import { formatINR } from '../utils/budgetCalculator';

interface SurpriseMeProps {
  destinations: Destination[];
  defaultCity: string;
  isOffline?: boolean;
  onSaveTrip: (params: {
    destination: Destination;
    startLocation: string;
    budget: number;
    days: number;
  }) => Promise<void>;
  onSelectDestination: (destination: Destination) => void;
}

export const SurpriseMe: React.FC<SurpriseMeProps> = ({
  destinations,
  defaultCity,
  isOffline = false,
  onSaveTrip,
  onSelectDestination,
}) => {
  const [startLocation, setStartLocation] = useState(defaultCity || '');
  const [budgetInput, setBudgetInput] = useState('7500');
  const [daysInput, setDaysInput] = useState('2');
  const [category, setCategory] = useState<DestinationCategory | 'Any'>('Any');
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ReturnType<typeof pickSurpriseDestination> | null>(() =>
    destinations.length > 0
      ? pickSurpriseDestination(destinations, {
          startLocation: defaultCity || '',
          budget: 7500,
          days: 2,
          category: 'Any',
          excludeIds: [],
        })
      : null
  );

  const generate = (e?: React.FormEvent) => {
    e?.preventDefault();
    const budget = Number(budgetInput);
    const days = Number(daysInput);
    if (!Number.isFinite(budget) || budget < 500) {
      setError('Enter an available budget of at least ₹500.');
      return;
    }
    if (!Number.isFinite(days) || days < 1 || days > 14) {
      setError('Enter between 1 and 14 days.');
      return;
    }
    setError('');
    const exclude = result ? Array.from(new Set([...seenIds, result.destination.id])) : seenIds;
    const picked = pickSurpriseDestination(destinations, {
      startLocation: startLocation.trim(),
      budget: Math.round(budget),
      days: Math.round(days),
      category,
      excludeIds: exclude,
    });
    setResult(picked);
    setSeenIds(picked.resetPool ? [picked.destination.id] : [...exclude, picked.destination.id]);
  };

  return (
    <div className="space-y-7 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
          Surprise me destination
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Not sure where to head next? Generate an instant pick from TravelLite’s local sample destination dataset with clearly estimated solo costs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={generate}
          className="lg:col-span-4 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4"
          noValidate
        >
          <div>
            <label htmlFor="surp-city" className="block text-xs font-medium text-[#4A636C] mb-1.5">
              Starting location
            </label>
            <input
              id="surp-city"
              type="text"
              value={startLocation}
              onChange={(e) => setStartLocation(e.target.value)}
              placeholder="Optional (e.g., Bengaluru, Chennai)"
              className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="surp-budget" className="block text-xs font-medium text-[#4A636C] mb-1.5">
                Budget (INR)
              </label>
              <input
                id="surp-budget"
                type="number"
                min={500}
                step={500}
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="surp-days" className="block text-xs font-medium text-[#4A636C] mb-1.5">
                Number of days
              </label>
              <input
                id="surp-days"
                type="number"
                min={1}
                max={14}
                value={daysInput}
                onChange={(e) => setDaysInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="surp-cat" className="block text-xs font-medium text-[#4A636C] mb-1.5">
              Preferred travel category
            </label>
            <select
              id="surp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as DestinationCategory | 'Any')}
              className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
            >
              <option value="Any">Any category (open surprise)</option>
              {DESTINATION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs text-[#C4462E]">{error}</p>}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors cursor-pointer"
          >
            <Dices className="w-4 h-4" />
            <span>Surprise me</span>
          </button>

          <p className="text-xs text-[#5E7680] leading-relaxed">
            Sample notice: Cost figures, availability, and crowd notes are illustrative offline estimates — verify live fares before booking.
          </p>
        </form>

        <div className="lg:col-span-8">
          {result ? (
            <article
              key={result.destination.id}
              className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden animate-view-in"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden">
                <DestinationArtwork
                  src={result.destination.image}
                  alt={result.destination.name}
                  variant={result.destination.artworkVariant}
                  subtitle={result.destination.location}
                  resolveQuery={result.destination.name.split('&')[0].trim()}
                  resolveLocation={result.destination.state}
                  enableLiveResolve={!isOffline}
                  heroMode
                  eager
                  className="w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#18323B]/80 via-[#18323B]/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <p className="text-xs text-[#DDF3ED]">
                    Sample recommendation · {result.destination.category} ·{' '}
                    {result.destination.location}, {result.destination.state}
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold">
                    {result.destination.name}
                  </h2>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#18323B]/8">
                  <div>
                    <span className="block text-xs text-[#5E7680]">
                      Estimated {daysInput}-day solo expenses (sample)
                    </span>
                    <span className="font-display text-2xl font-semibold text-[#18323B] tabular-nums">
                      {formatINR(result.breakdown.total)}
                    </span>
                    <span className="ml-2 text-xs text-[#5E7680] tabular-nums">
                      Stay {formatINR(result.breakdown.stay)} · Food {formatINR(result.breakdown.food)} · Activities {formatINR(result.breakdown.activities)} · Transit {formatINR(result.breakdown.transit)}
                    </span>
                  </div>
                  <CrowdIndicator level={result.destination.crowdLevel} showSampleTag />
                </div>

                <p className="text-[15px] text-[#18323B] leading-relaxed">
                  {result.destination.description}
                </p>

                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-sm font-semibold text-[#18323B]">
                      Why this matches your preferences
                    </h3>
                    <ul className="mt-2.5 space-y-2 text-sm text-[#4A636C]">
                      {result.matchReasons.map((reason) => (
                        <li key={reason} className="flex gap-2">
                          <span className="text-[#FF8066] font-bold" aria-hidden="true">·</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#18323B]">Recommended activities</h3>
                    <ul className="mt-2.5 space-y-2 text-sm text-[#4A636C]">
                      {result.destination.suggestedActivities.map((act) => (
                        <li key={act} className="flex gap-2">
                          <span className="text-[#087F8C] font-bold" aria-hidden="true">·</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#18323B]/8 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => generate()}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#DDF3ED] text-[#06636E] text-sm font-semibold hover:bg-[#087F8C]/15 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Generate another destination</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onSaveTrip({
                        destination: result.destination,
                        startLocation: startLocation.trim(),
                        budget: Math.max(Number(budgetInput) || 6000, result.breakdown.total),
                        days: Math.max(1, Number(daysInput) || 2),
                      })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors cursor-pointer"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    <span>Save to My Trips</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectDestination(result.destination)}
                    className="min-h-[46px] px-4 rounded-xl border border-[#18323B]/15 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
                  >
                    Full guide
                  </button>
                </div>
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </div>
  );
};
