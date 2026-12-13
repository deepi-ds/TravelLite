import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, Calculator, Info, LogIn, PlusCircle, WifiOff } from 'lucide-react';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import type { CloudBudgetPlan } from '../lib/firebase';
import {
  calculateBudgetApi,
  formatMoney,
  type AccommodationOption,
  type ActivityOptionTier,
  type CurrencyRateItem,
  type FoodOption,
  type SmartBudgetEstimate,
  type TravelTypeOption,
} from '../services/globalDestinationService';
import { addDaysISO } from '../utils/dateUtils';

export interface BudgetSeed {
  destination?: string;
  countryCode?: string;
  lat?: number;
  lng?: number;
  averageDailyUsd?: number;
  days?: number;
}

interface BudgetCalculatorProps {
  seed?: BudgetSeed;
  defaultOrigin: string;
  defaultCurrency: string;
  currencies: CurrencyRateItem[];
  isOffline: boolean;
  isSignedIn: boolean;
  savedPlans: CloudBudgetPlan[];
  onSignIn: () => Promise<void>;
  onSavePlan: (estimate: SmartBudgetEstimate, travelType: TravelTypeOption) => Promise<void>;
  onCreateTripFromEstimate: (estimate: SmartBudgetEstimate) => Promise<void>;
}

const TRAVEL_TYPES: Array<{ value: TravelTypeOption; label: string }> = [
  { value: 'solo', label: 'Solo' },
  { value: 'couple', label: 'Couple' },
  { value: 'family', label: 'Family' },
  { value: 'friends', label: 'Friends' },
  { value: 'backpacker', label: 'Backpacker' },
  { value: 'luxury', label: 'Luxury' },
];

const ACCOMMODATION_LEVELS: Array<{ value: AccommodationOption; label: string }> = [
  { value: 'hostel', label: 'Hostel / dorm' },
  { value: 'budget', label: 'Budget stay' },
  { value: 'mid-range', label: 'Mid-range hotel' },
  { value: 'boutique', label: 'Boutique stay' },
  { value: 'luxury', label: 'Luxury resort / 5-star' },
];

const FOOD_LEVELS: Array<{ value: FoodOption; label: string }> = [
  { value: 'street-local', label: 'Street & local eateries' },
  { value: 'casual', label: 'Casual cafes & bistros' },
  { value: 'mixed', label: 'Mixed local & sit-down' },
  { value: 'fine-dining', label: 'Fine dining focus' },
];

const ACTIVITY_LEVELS: Array<{ value: ActivityOptionTier; label: string }> = [
  { value: 'minimal', label: 'Slow & mostly free walks' },
  { value: 'balanced', label: 'Balanced sightseeing' },
  { value: 'packed', label: 'Packed highlights & tours' },
  { value: 'adventure', label: 'Adventure & guided excursions' },
];

const FALLBACK_CURRENCIES: CurrencyRateItem[] = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', rateFromUsd: 84.5 },
  { code: 'USD', name: 'US Dollar', symbol: '$', rateFromUsd: 1 },
  { code: 'EUR', name: 'Euro', symbol: '€', rateFromUsd: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', rateFromUsd: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rateFromUsd: 152 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', rateFromUsd: 1.34 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', rateFromUsd: 1.54 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED', rateFromUsd: 3.67 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', rateFromUsd: 0.88 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', rateFromUsd: 34.5 },
];

export const BudgetCalculator: React.FC<BudgetCalculatorProps> = ({
  seed,
  defaultOrigin,
  defaultCurrency,
  currencies,
  isOffline,
  isSignedIn,
  savedPlans,
  onSignIn,
  onSavePlan,
  onCreateTripFromEstimate,
}) => {
  const [origin, setOrigin] = useState(defaultOrigin || '');
  const [originMeta, setOriginMeta] = useState<{ lat?: number; lng?: number; countryCode?: string }>({});

  const [destination, setDestination] = useState(seed?.destination || 'Paris');
  const [destMeta, setDestMeta] = useState<{
    lat?: number;
    lng?: number;
    countryCode?: string;
    averageDailyUsd?: number;
  }>({
    lat: seed?.lat,
    lng: seed?.lng,
    countryCode: seed?.countryCode,
    averageDailyUsd: seed?.averageDailyUsd,
  });

  const [travelDate, setTravelDate] = useState(addDaysISO(30));
  const [days, setDays] = useState(seed?.days || 5);
  const [travellers, setTravellers] = useState(2);
  const [travelType, setTravelType] = useState<TravelTypeOption>('couple');
  const [accommodation, setAccommodation] = useState<AccommodationOption>('mid-range');
  const [food, setFood] = useState<FoodOption>('mixed');
  const [activities, setActivities] = useState<ActivityOptionTier>('balanced');
  const [currency, setCurrency] = useState((defaultCurrency || 'INR').toUpperCase());

  const [estimate, setEstimate] = useState<SmartBudgetEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingTrip, setCreatingTrip] = useState(false);
  const [error, setError] = useState('');

  const currencyList = currencies.length > 0 ? currencies : FALLBACK_CURRENCIES;

  useEffect(() => {
    if (defaultOrigin && !origin) {
      setOrigin(defaultOrigin);
    }
  }, [defaultOrigin, origin]);

  useEffect(() => {
    if (!seed?.destination) return;
    setDestination(seed.destination);
    setDestMeta({
      lat: seed.lat,
      lng: seed.lng,
      countryCode: seed.countryCode,
      averageDailyUsd: seed.averageDailyUsd,
    });
    if (seed.days) setDays(seed.days);
  }, [seed]);

  const runCalculation = useCallback(
    async (overrides?: {
      origin?: string;
      destination?: string;
      countryCode?: string;
      lat?: number;
      lng?: number;
      averageDailyUsd?: number;
      days?: number;
    }) => {
      if (isOffline) return;
      const o = (overrides?.origin ?? origin).trim();
      const d = (overrides?.destination ?? destination).trim();
      if (!o || !d) {
        setError('Enter both a starting city and a destination.');
        return;
      }
      setLoading(true);
      setError('');
      try {
        const res = await calculateBudgetApi({
          origin: o,
          originLat: originMeta.lat,
          originLng: originMeta.lng,
          originCountryCode: originMeta.countryCode,
          destination: d,
          destinationCountryCode: overrides?.countryCode ?? destMeta.countryCode,
          destinationLat: overrides?.lat ?? destMeta.lat,
          destinationLng: overrides?.lng ?? destMeta.lng,
          averageDailyUsd: overrides?.averageDailyUsd ?? destMeta.averageDailyUsd,
          travelDate: travelDate || undefined,
          days: Math.max(1, Math.min(60, Number(overrides?.days ?? days) || 1)),
          travellers: Math.max(1, Math.min(30, Number(travellers) || 1)),
          travelType,
          accommodation,
          food,
          activities,
          currency,
        });
        setEstimate(res);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not compute budget estimate.');
      } finally {
        setLoading(false);
      }
    },
    [
      isOffline,
      origin,
      destination,
      originMeta,
      destMeta,
      travelDate,
      days,
      travellers,
      travelType,
      accommodation,
      food,
      activities,
      currency,
    ]
  );

  // Auto-calculate initial estimate on mount or when seeded if origin & destination are present
  useEffect(() => {
    if (isOffline) return;
    const activeOrigin = origin.trim();
    const activeDest = (seed?.destination || destination).trim();
    if (!activeOrigin || !activeDest) return;
    void runCalculation({
      origin: activeOrigin,
      destination: activeDest,
      countryCode: seed?.countryCode,
      lat: seed?.lat,
      lng: seed?.lng,
      averageDailyUsd: seed?.averageDailyUsd,
      days: seed?.days,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed?.destination, seed?.countryCode, isOffline]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runCalculation();
  };

  const breakdownRows = estimate
    ? [
        { label: 'Round-trip transportation', value: estimate.selected.items.transportation },
        {
          label: `Accommodation (${estimate.nights} ${estimate.nights === 1 ? 'night' : 'nights'}, ${estimate.roomsEstimated} ${estimate.roomsEstimated === 1 ? 'room' : 'rooms'})`,
          value: estimate.selected.items.accommodation,
        },
        { label: 'Food & dining', value: estimate.selected.items.food },
        { label: 'Entry tickets & passes', value: estimate.selected.items.entryTickets },
        { label: 'Local transit & transfers', value: estimate.selected.items.localTransport },
        { label: 'Activities & sightseeing', value: estimate.selected.items.activitiesSightseeing },
        { label: 'Contingency & extras', value: estimate.selected.items.additionalExpenses },
      ]
    : [];

  return (
    <div className="space-y-6 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B] tracking-tight">
          Smart travel budget calculator
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Estimate realistic domestic or international trip totals across 26 currencies, with distance-aware transport and Minimum, Comfortable, and Premium tiers.
        </p>
      </div>

      {isOffline && (
        <div className="bg-white rounded-2xl border border-[#18323B]/8 p-5 flex items-start gap-3 text-sm text-[#4A636C]">
          <WifiOff className="w-5 h-5 text-[#C4462E] shrink-0 mt-0.5" />
          <p>
            Exchange-rate lookup and distance calculation require an internet connection. Reconnect to calculate a new global estimate.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calculator Inputs */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-3">
            <div>
              <label htmlFor="calc-origin" className="block text-xs font-medium text-[#4A636C] mb-1">
                Starting city
              </label>
              <LocationAutocomplete
                id="calc-origin"
                value={origin}
                onChange={(v) => {
                  setOrigin(v);
                  setOriginMeta({});
                }}
                onSelectSuggestion={(s) => {
                  setOrigin(s.label);
                  setOriginMeta({ lat: s.latitude, lng: s.longitude, countryCode: s.countryCode });
                }}
                placeholder="e.g. Chennai, Bengaluru, Mumbai, London..."
                ariaLabel="Starting city"
                disabled={isOffline}
              />
            </div>

            <div>
              <label htmlFor="calc-dest" className="block text-xs font-medium text-[#4A636C] mb-1">
                Destination worldwide
              </label>
              <LocationAutocomplete
                id="calc-dest"
                value={destination}
                onChange={(v) => {
                  setDestination(v);
                  setDestMeta({});
                }}
                onSelectSuggestion={(s) => {
                  setDestination(s.label);
                  setDestMeta({ lat: s.latitude, lng: s.longitude, countryCode: s.countryCode });
                }}
                placeholder="e.g. Paris, Tokyo, Ooty, Bali, Switzerland..."
                ariaLabel="Destination"
                disabled={isOffline}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="calc-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                Start date
              </label>
              <input
                id="calc-date"
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-2.5 text-xs text-[#18323B]"
              />
            </div>
            <div>
              <label htmlFor="calc-days" className="block text-xs font-medium text-[#4A636C] mb-1">
                Days (1–60)
              </label>
              <input
                id="calc-days"
                type="number"
                min={1}
                max={60}
                value={days}
                onChange={(e) => setDays(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="calc-travellers" className="block text-xs font-medium text-[#4A636C] mb-1">
                Travellers
              </label>
              <input
                id="calc-travellers"
                type="number"
                min={1}
                max={30}
                value={travellers}
                onChange={(e) =>
                  setTravellers(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
                }
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B] tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4A636C] mb-1.5">Traveller type</span>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Traveller type">
              {TRAVEL_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={travelType === t.value}
                  onClick={() => {
                    setTravelType(t.value);
                    if (t.value === 'solo' && travellers !== 1) setTravellers(1);
                    if (t.value === 'couple' && travellers === 1) setTravellers(2);
                    if (t.value === 'family' && travellers < 3) setTravellers(4);
                    if (t.value === 'luxury') {
                      setAccommodation('luxury');
                      setFood('fine-dining');
                    } else if (t.value === 'backpacker') {
                      setAccommodation('hostel');
                      setFood('street-local');
                    }
                  }}
                  className={`min-h-[38px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    travelType === t.value
                      ? 'bg-[#087F8C] border-[#087F8C] text-white'
                      : 'bg-[#FAF9F4] border-[#18323B]/10 text-[#4A636C] hover:text-[#18323B]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-stay" className="block text-xs font-medium text-[#4A636C] mb-1">
                Accommodation
              </label>
              <select
                id="calc-stay"
                value={accommodation}
                onChange={(e) => setAccommodation(e.target.value as AccommodationOption)}
                className="w-full min-h-[42px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
              >
                {ACCOMMODATION_LEVELS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="calc-food" className="block text-xs font-medium text-[#4A636C] mb-1">
                Dining style
              </label>
              <select
                id="calc-food"
                value={food}
                onChange={(e) => setFood(e.target.value as FoodOption)}
                className="w-full min-h-[42px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
              >
                {FOOD_LEVELS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="calc-act" className="block text-xs font-medium text-[#4A636C] mb-1">
                Activities pace
              </label>
              <select
                id="calc-act"
                value={activities}
                onChange={(e) => setActivities(e.target.value as ActivityOptionTier)}
                className="w-full min-h-[42px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
              >
                {ACTIVITY_LEVELS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="calc-curr" className="block text-xs font-medium text-[#4A636C] mb-1">
                Display currency
              </label>
              <select
                id="calc-curr"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
              >
                {currencyList.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#C4462E]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || isOffline}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
            <span>{loading ? 'Calculating estimate...' : 'Calculate budget'}</span>
          </button>
        </form>

        {/* Estimate Results */}
        <div className="lg:col-span-7 space-y-5">
          {loading && !estimate ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-6 space-y-4 animate-pulse">
              <div className="h-6 w-2/3 rounded bg-[#18323B]/12" />
              <div className="grid grid-cols-3 gap-4">
                <div className="h-20 rounded-xl bg-[#DDF3ED]/50" />
                <div className="h-20 rounded-xl bg-[#DDF3ED]/50" />
                <div className="h-20 rounded-xl bg-[#DDF3ED]/50" />
              </div>
              <div className="h-44 rounded-xl bg-[#FAF9F4]" />
            </div>
          ) : estimate ? (
            <>
              {/* Hero Totals Card */}
              <section className="bg-[#18323B] text-white rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#DDF3ED] tabular-nums">
                      {estimate.isInternational ? 'International trip estimate' : 'Domestic trip estimate'}
                      {estimate.distanceKm !== null && ` · ~${estimate.distanceKm.toLocaleString()} km one-way`}
                    </p>
                    <h2 className="mt-1 font-display text-xl sm:text-2xl font-semibold leading-snug">
                      {estimate.origin} to {estimate.destination}
                    </h2>
                    <p className="mt-0.5 text-xs text-white/75 tabular-nums">
                      {estimate.destinationCountry} · {estimate.days}{' '}
                      {estimate.days === 1 ? 'day' : 'days'} / {estimate.nights}{' '}
                      {estimate.nights === 1 ? 'night' : 'nights'} · {estimate.travellers}{' '}
                      {estimate.travellers === 1 ? 'traveller' : 'travellers'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15">
                  <div className="rounded-xl bg-white/8 p-3.5">
                    <span className="block text-[11px] text-[#DDF3ED]">Total group estimate</span>
                    <span className="mt-1 block font-display text-2xl font-semibold tabular-nums">
                      {formatMoney(estimate.selected.totalGroup, estimate.currency)}
                    </span>
                    {estimate.localCurrencyCode !== estimate.currency && (
                      <span className="block text-[11px] text-white/70 mt-0.5 tabular-nums">
                        ≈ {formatMoney(estimate.localCurrencyEquivalentTotal, estimate.localCurrencyCode)} local
                      </span>
                    )}
                  </div>
                  <div className="rounded-xl bg-white/8 p-3.5">
                    <span className="block text-[11px] text-[#DDF3ED]">Per person</span>
                    <span className="mt-1 block font-display text-2xl font-semibold tabular-nums">
                      {formatMoney(estimate.selected.perPerson, estimate.currency)}
                    </span>
                    <span className="block text-[11px] text-white/70 mt-0.5 tabular-nums">
                      {formatMoney(estimate.selected.dailyPerPerson, estimate.currency)} / person / day
                    </span>
                  </div>
                  <div className="rounded-xl bg-white/8 p-3.5">
                    <span className="block text-[11px] text-[#DDF3ED]">Daily group average</span>
                    <span className="mt-1 block font-display text-2xl font-semibold tabular-nums">
                      {formatMoney(estimate.selected.dailyGroup, estimate.currency)}
                    </span>
                    <span className="block text-[11px] text-white/70 mt-0.5 tabular-nums">
                      ≈ {formatMoney(estimate.selected.totalUsd, 'USD')} total USD
                    </span>
                  </div>
                </div>

                <p className="text-xs text-white/80 leading-relaxed">
                  {estimate.transportModeNote}
                  {estimate.seasonalNote ? ` · ${estimate.seasonalNote}` : ''}
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={creatingTrip}
                    onClick={async () => {
                      setCreatingTrip(true);
                      try {
                        await onCreateTripFromEstimate(estimate);
                      } finally {
                        setCreatingTrip(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#FF8066] text-[#18323B] text-xs font-semibold hover:bg-[#ff947d] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{creatingTrip ? 'Creating trip...' : 'Create trip in My Trips'}</span>
                  </button>

                  {isSignedIn ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true);
                        try {
                          await onSavePlan(estimate, travelType);
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-white/12 text-white text-xs font-semibold hover:bg-white/20 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Bookmark className="w-4 h-4" />
                      <span>{saving ? 'Saving...' : 'Save estimate to account'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onSignIn()}
                      className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-white/12 text-white text-xs font-medium hover:bg-white/20 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Sign in to save estimate</span>
                    </button>
                  )}
                </div>
              </section>

              {/* 7-Line Itemized Breakdown */}
              <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#18323B]">
                  Itemized group breakdown
                </h3>
                <ul className="space-y-3">
                  {breakdownRows.map((row) => {
                    const pct =
                      estimate.selected.totalGroup > 0
                        ? Math.round((row.value / estimate.selected.totalGroup) * 100)
                        : 0;
                    return (
                      <li key={row.label} className="space-y-1">
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="text-[#4A636C]">{row.label}</span>
                          <span className="font-semibold text-[#18323B] tabular-nums whitespace-nowrap">
                            {formatMoney(row.value, estimate.currency)}{' '}
                            <span className="text-xs font-normal text-[#5E7680]">({pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#FAF9F4] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#087F8C] transition-all duration-300"
                            style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Side-by-side Tier Comparison */}
              <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#18323B]">
                  Compare budget levels
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'minimum', label: 'Minimum', note: 'Value stays, public transit & local eats' },
                      { key: 'comfortable', label: 'Comfortable', note: 'Balanced hotel, dining & sightseeing' },
                      { key: 'premium', label: 'Premium', note: 'Upscale stays, dining & private tours' },
                    ] as const
                  ).map((tier) => {
                    const data = estimate.tiers[tier.key];
                    return (
                      <div
                        key={tier.key}
                        className={`rounded-xl p-4 border ${
                          tier.key === 'comfortable'
                            ? 'border-[#087F8C]/40 bg-[#DDF3ED]/30'
                            : 'border-[#18323B]/10 bg-[#FAF9F4]/60'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#06636E]">{tier.label}</p>
                        <p className="mt-1 font-display text-xl font-semibold text-[#18323B] tabular-nums">
                          {formatMoney(data.totalGroup, estimate.currency)}
                        </p>
                        <p className="text-xs text-[#4A636C] tabular-nums mt-0.5">
                          {formatMoney(data.perPerson, estimate.currency)} / person
                        </p>
                        <p className="text-[11px] text-[#5E7680] mt-2 leading-snug">{tier.note}</p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* FX Source & Disclaimer */}
              <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 flex items-start gap-3 text-xs text-[#5E7680]">
                <Info className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
                <div className="space-y-1 leading-relaxed">
                  <p className="tabular-nums">
                    FX rate: 1 {estimate.exchangeRate.base} = {estimate.exchangeRate.rate.toFixed(4)}{' '}
                    {estimate.exchangeRate.target} ({estimate.exchangeRate.source.replace('-', ' ')} ·{' '}
                    {estimate.exchangeRate.provider}).
                  </p>
                  <p>{estimate.disclaimer}</p>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-10 text-center text-sm text-[#4A636C]">
              Choose an origin and destination on the left to build your itemized budget breakdown.
            </div>
          )}
        </div>
      </div>

      {/* Saved Cloud Budget Estimates */}
      {isSignedIn && savedPlans.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#18323B] tabular-nums">
            Saved budget estimates ({savedPlans.length})
          </h2>
          <div className="divide-y divide-[#18323B]/8">
            {savedPlans.map((plan) => (
              <div
                key={plan.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#18323B] truncate">
                    {plan.origin} to {plan.destinationName}
                  </p>
                  <p className="text-xs text-[#5E7680] tabular-nums capitalize">
                    {plan.travelType} · {plan.days} days · {plan.travellers}{' '}
                    {plan.travellers === 1 ? 'traveller' : 'travellers'}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-display font-semibold text-[#18323B]">
                    {formatMoney(plan.totalEstimate, plan.currency)}
                  </p>
                  <p className="text-xs text-[#5E7680]">
                    {formatMoney(plan.perPersonEstimate, plan.currency)} / person
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
