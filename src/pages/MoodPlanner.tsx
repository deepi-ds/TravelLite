import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Check } from 'lucide-react';
import { CrowdIndicator } from '../components/CrowdIndicator';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { MoodSelector } from '../components/MoodSelector';
import { recommendByMood } from '../services/destinationService';
import type { Destination, TravelMood } from '../types';
import { formatINR } from '../utils/budgetCalculator';

interface MoodPlannerProps {
  destinations: Destination[];
  initialMood?: TravelMood;
  defaultCity: string;
  isOffline?: boolean;
  onSaveRecommendation: (params: {
    destination: Destination;
    startLocation: string;
    budget: number;
    days: number;
    travellers: number;
    mood: TravelMood;
  }) => Promise<void>;
  onSelectDestination: (destination: Destination) => void;
}

export const MoodPlanner: React.FC<MoodPlannerProps> = ({
  destinations,
  initialMood = 'Peaceful',
  defaultCity,
  isOffline = false,
  onSaveRecommendation,
  onSelectDestination,
}) => {
  const [mood, setMood] = useState<TravelMood>(initialMood);
  const [startLocation, setStartLocation] = useState(defaultCity || '');
  const [budgetInput, setBudgetInput] = useState('12000');
  const [daysInput, setDaysInput] = useState('2');
  const [travellersInput, setTravellersInput] = useState('2');
  const [error, setError] = useState('');
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [applied, setApplied] = useState({
    mood: initialMood,
    startLocation: defaultCity || '',
    budget: 12000,
    days: 2,
    travellers: 2,
  });

  const recommendations = useMemo(
    () => recommendByMood(destinations, applied),
    [destinations, applied]
  );

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const budget = Number(budgetInput);
    const days = Number(daysInput);
    const travellers = Number(travellersInput);

    if (!Number.isFinite(budget) || budget < 500) {
      setError('Enter a travel budget of at least ₹500.');
      return;
    }
    if (!Number.isFinite(days) || days < 1 || days > 14) {
      setError('Choose between 1 and 14 travel days.');
      return;
    }
    if (!Number.isFinite(travellers) || travellers < 1 || travellers > 12) {
      setError('Enter between 1 and 12 travellers.');
      return;
    }

    setError('');
    setApplied({
      mood,
      startLocation: startLocation.trim(),
      budget: Math.round(budget),
      days: Math.round(days),
      travellers: Math.round(travellers),
    });
  };

  const handleSave = async (dest: Destination, estimatedTotal: number) => {
    await onSaveRecommendation({
      destination: dest,
      startLocation: applied.startLocation,
      budget: Math.max(applied.budget, estimatedTotal),
      days: applied.days,
      travellers: applied.travellers,
      mood: applied.mood,
    });
    setSavedIds((prev) => (prev.includes(dest.id) ? prev : [...prev, dest.id]));
  };

  return (
    <div className="space-y-8 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
          Mood-based trip planner
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Pick how you want the journey to feel. Estimates use TravelLite’s local sample catalog rather than live fares.
        </p>
      </div>

      <form
        onSubmit={handleApply}
        className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-6"
        noValidate
      >
        <div>
          <label className="block text-sm font-semibold text-[#18323B] mb-3">
            1. Preferred travel mood
          </label>
          <MoodSelector
            selected={mood}
            onChange={(nextMood) => {
              setMood(nextMood);
              setApplied((prev) => ({ ...prev, mood: nextMood }));
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="mood-start" className="block text-xs font-medium text-[#4A636C] mb-1.5">
              Starting location
            </label>
            <input
              id="mood-start"
              type="text"
              value={startLocation}
              onChange={(e) => setStartLocation(e.target.value)}
              placeholder="Optional (e.g., Bengaluru, Chennai)"
              className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
            />
          </div>
          <div>
            <label htmlFor="mood-budget" className="block text-xs font-medium text-[#4A636C] mb-1.5">
              Total budget (INR)
            </label>
            <input
              id="mood-budget"
              type="number"
              min={500}
              step={500}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="mood-days" className="block text-xs font-medium text-[#4A636C] mb-1.5">
              Travel days
            </label>
            <input
              id="mood-days"
              type="number"
              min={1}
              max={14}
              value={daysInput}
              onChange={(e) => setDaysInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="mood-travellers" className="block text-xs font-medium text-[#4A636C] mb-1.5">
              Travellers
            </label>
            <input
              id="mood-travellers"
              type="number"
              min={1}
              max={12}
              value={travellersInput}
              onChange={(e) => setTravellersInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
            />
          </div>
        </div>

        {error && <p className="text-sm text-[#C4462E]">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#5E7680]">
            Showing matches for {applied.mood.toLowerCase()} · {applied.days}{' '}
            {applied.days === 1 ? 'day' : 'days'} · {applied.travellers}{' '}
            {applied.travellers === 1 ? 'traveller' : 'travellers'} · {formatINR(applied.budget)} target
          </p>
          <button
            type="submit"
            className="min-h-[44px] px-6 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors cursor-pointer"
          >
            Update recommendations
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {recommendations.map((rec) => {
          const isSaved = savedIds.includes(rec.destination.id);
          return (
            <article
              key={rec.destination.id}
              className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/9] w-full overflow-hidden">
                <DestinationArtwork
                  src={rec.destination.image}
                  alt={rec.destination.name}
                  variant={rec.destination.artworkVariant}
                  subtitle={rec.destination.location}
                  resolveQuery={rec.destination.name.split('&')[0].trim()}
                  resolveLocation={rec.destination.state}
                  enableLiveResolve={!isOffline}
                  className="w-full h-full"
                />
              </div>

              <div className="p-5 sm:p-6 flex flex-1 flex-col justify-between gap-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E7680]">
                    <span>
                      {rec.destination.location}, {rec.destination.state}
                    </span>
                    <CrowdIndicator level={rec.destination.crowdLevel} compact />
                  </div>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#18323B]">
                    {rec.destination.name}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#4A636C] leading-relaxed">
                    {rec.destination.description}
                  </p>

                  <div className="mt-4 pt-4 border-t border-[#18323B]/8 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="block text-[#5E7680]">Est. total</span>
                      <span className="font-semibold text-[#18323B] text-sm tabular-nums">
                        {formatINR(rec.estimatedTotal)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#5E7680]">Stay</span>
                      <span className="font-medium text-[#18323B] tabular-nums">
                        {formatINR(rec.breakdown.stay)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#5E7680]">Food</span>
                      <span className="font-medium text-[#18323B] tabular-nums">
                        {formatINR(rec.breakdown.food)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#5E7680]">Base transit</span>
                      <span className="font-medium text-[#18323B] tabular-nums">
                        {formatINR(rec.breakdown.transit)}
                      </span>
                    </div>
                  </div>

                  <p
                    className={`mt-2.5 text-xs font-medium ${
                      rec.fitsBudget ? 'text-emerald-800' : 'text-[#C4462E]'
                    }`}
                  >
                    {rec.reasons[0]} · {rec.reasons[1]}
                  </p>

                  <div className="mt-4">
                    <h3 className="text-xs font-semibold text-[#18323B]">Suggested activities</h3>
                    <ul className="mt-1.5 space-y-1 text-sm text-[#4A636C]">
                      {rec.destination.suggestedActivities.slice(0, 3).map((act) => (
                        <li key={act} className="flex gap-2">
                          <span className="text-[#087F8C]" aria-hidden="true">·</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#18323B]/8">
                  <button
                    type="button"
                    onClick={() => void handleSave(rec.destination, rec.estimatedTotal)}
                    className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-[#DDF3ED] text-[#06636E]'
                        : 'bg-[#087F8C] text-white hover:bg-[#06636E]'
                    }`}
                  >
                    {isSaved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                    <span>{isSaved ? 'Saved to My Trips' : 'Save to My Trips'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectDestination(rec.destination)}
                    className="min-h-[44px] px-4 rounded-xl border border-[#18323B]/15 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer whitespace-nowrap"
                  >
                    Details
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
