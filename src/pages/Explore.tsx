import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Compass,
  Grid,
  Map as MapIcon,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import { DestinationCard } from '../components/DestinationCard';
import { GlobalDestinationCard } from '../components/GlobalDestinationCard';
import { InteractiveMap } from '../components/InteractiveMap';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import {
  fetchCategories,
  fetchCities,
  fetchCountries,
  fetchDestinations,
  fetchRegions,
  fetchStates,
  type GlobalDestination,
  type SearchDestinationsParams,
  type SearchDestinationsResponse,
  type TaxonomyCategory,
  type TaxonomyCity,
  type TaxonomyCountry,
  type TaxonomyRegion,
  type TaxonomyState,
} from '../services/globalDestinationService';
import type { Destination } from '../types';

interface ExploreProps {
  initialQuery?: string;
  isOffline: boolean;
  savedIds: Set<string>;
  displayCurrency: string;
  usdRate?: number;
  offlineDestinations: Destination[];
  offlineFavouriteIds: string[];
  onToggleSave: (destination: GlobalDestination) => void;
  onOpenDetails: (destination: GlobalDestination) => void;
  onPlanTrip: (destination: GlobalDestination) => void;
  onOpenHiddenGems: (seed?: { query?: string; lat?: number; lng?: number }) => void;
  onOpenBudget: (seed?: {
    destination?: string;
    countryCode?: string;
    lat?: number;
    lng?: number;
    averageDailyUsd?: number;
  }) => void;
  onSelectOfflineDestination: (destination: Destination) => void;
  onToggleOfflineFavourite: (id: string) => void;
  onPlanOfflineDestination: (destination: Destination) => void;
}

const QUICK_SEARCH_HUBS = [
  'Ooty',
  'Manali',
  'Kashmir',
  'Jaipur',
  'Meghalaya',
  'Goa',
  'Munnar',
  'Paris',
  'Tokyo',
  'Bali',
  'Switzerland',
  'New York',
];

const TRAVEL_STYLES = [
  'Peaceful',
  'Adventure',
  'Romantic',
  'Fun',
  'Photography',
  'Food Exploration',
  'Family',
  'Cultural',
  'Backpacker',
  'Luxury',
];

const BUDGET_OPTIONS: Array<{ label: string; maxUsd?: number }> = [
  { label: 'Any daily budget' },
  { label: 'Budget (up to $45/day)', maxUsd: 45 },
  { label: 'Moderate (up to $95/day)', maxUsd: 95 },
  { label: 'Comfort (up to $180/day)', maxUsd: 180 },
  { label: 'Upscale (up to $320/day)', maxUsd: 320 },
];

const DISTANCE_OPTIONS: Array<{ label: string; km?: number }> = [
  { label: 'Any distance' },
  { label: 'Within 10 km', km: 10 },
  { label: 'Within 25 km', km: 25 },
  { label: 'Within 50 km', km: 50 },
  { label: 'Within 100 km', km: 100 },
];

type SortOption = NonNullable<SearchDestinationsParams['sort']>;
type DurationOption = NonNullable<SearchDestinationsParams['duration']>;
type ProviderOption = NonNullable<SearchDestinationsParams['provider']>;

const PAGE_SIZE = 12;

export const Explore: React.FC<ExploreProps> = ({
  initialQuery = '',
  isOffline,
  savedIds,
  displayCurrency,
  usdRate,
  offlineDestinations,
  offlineFavouriteIds,
  onToggleSave,
  onOpenDetails,
  onPlanTrip,
  onOpenHiddenGems,
  onOpenBudget,
  onSelectOfflineDestination,
  onToggleOfflineFavourite,
  onPlanOfflineDestination,
}) => {
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [offlineFilter, setOfflineFilter] = useState(initialQuery);

  // Taxonomy options
  const [continents, setContinents] = useState<string[]>([]);
  const [countries, setCountries] = useState<TaxonomyCountry[]>([]);
  const [regions, setRegions] = useState<TaxonomyRegion[]>([]);
  const [states, setStates] = useState<TaxonomyState[]>([]);
  const [cities, setCities] = useState<TaxonomyCity[]>([]);
  const [categories, setCategories] = useState<TaxonomyCategory[]>([]);

  // Active filter values
  const [continent, setContinent] = useState('');
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [stateId, setStateId] = useState('');
  const [city, setCity] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<number | undefined>(undefined);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | undefined>(undefined);
  const [duration, setDuration] = useState<DurationOption>('');
  const [travelStyle, setTravelStyle] = useState('');
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [sort, setSort] = useState<SortOption>('relevant');
  const [provider, setProvider] = useState<ProviderOption>('auto');

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  // Results state
  const [results, setResults] = useState<GlobalDestination[]>([]);
  const [meta, setMeta] = useState<Omit<SearchDestinationsResponse, 'results'> | null>(null);
  const [loading, setLoading] = useState(!isOffline);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [requestNonce, setRequestNonce] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  // Load static root taxonomy (countries + categories)
  useEffect(() => {
    if (isOffline) return;
    let cancelled = false;
    Promise.all([fetchCountries(), fetchCategories()])
      .then(([cRes, catRes]) => {
        if (cancelled) return;
        setContinents(cRes.continents || []);
        setCountries(cRes.countries || []);
        setCategories(catRes.categories || []);
      })
      .catch(() => {
        // Non-blocking: search input still works cleanly
      });
    return () => {
      cancelled = true;
    };
  }, [isOffline]);

  // Cascade regions when continent or country changes
  useEffect(() => {
    if (isOffline) return;
    let cancelled = false;
    fetchRegions({ continent: continent || undefined, country: country || undefined })
      .then((res) => {
        if (!cancelled) setRegions(res.regions || []);
      })
      .catch(() => {
        if (!cancelled) setRegions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [continent, country, isOffline]);

  // Cascade states when country or region changes
  useEffect(() => {
    if (isOffline) return;
    if (!country && !region) {
      setStates([]);
      return;
    }
    let cancelled = false;
    fetchStates({ country: country || undefined, region: region || undefined })
      .then((res) => {
        if (!cancelled) setStates(res.states || []);
      })
      .catch(() => {
        if (!cancelled) setStates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [country, region, isOffline]);

  // Cascade cities when country, state, or continent changes
  useEffect(() => {
    if (isOffline) return;
    if (!country && !stateId && !continent) {
      setCities([]);
      return;
    }
    let cancelled = false;
    fetchCities({
      continent: continent || undefined,
      country: country || undefined,
      state: stateId || undefined,
    })
      .then((res) => {
        if (!cancelled) setCities(res.cities || []);
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      });
    return () => {
      cancelled = true;
    };
  }, [continent, country, stateId, isOffline]);

  const filteredCountries = useMemo(
    () => (continent ? countries.filter((c) => c.continent === continent) : countries),
    [countries, continent]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (continent) count += 1;
    if (country) count += 1;
    if (region) count += 1;
    if (stateId) count += 1;
    if (city) count += 1;
    count += selectedCategories.length;
    if (maxBudgetUsd !== undefined) count += 1;
    if (maxDistanceKm !== undefined) count += 1;
    if (duration) count += 1;
    if (travelStyle) count += 1;
    if (hiddenGemsOnly) count += 1;
    return count;
  }, [
    continent,
    country,
    region,
    stateId,
    city,
    selectedCategories,
    maxBudgetUsd,
    maxDistanceKm,
    duration,
    travelStyle,
    hiddenGemsOnly,
  ]);

  const buildParams = useCallback(
    (page: number, pageToken?: string): SearchDestinationsParams => ({
      q: activeQuery.trim() || undefined,
      continent: continent || undefined,
      country: country || undefined,
      region: region || undefined,
      state: stateId || undefined,
      city: city || undefined,
      categories: selectedCategories.length > 0 ? selectedCategories : undefined,
      maxBudgetUsd,
      maxDistanceKm,
      duration: duration || undefined,
      travelStyle: travelStyle || undefined,
      hiddenGemsOnly: hiddenGemsOnly || undefined,
      sort,
      page,
      limit: PAGE_SIZE,
      pageToken,
      provider,
    }),
    [
      activeQuery,
      continent,
      country,
      region,
      stateId,
      city,
      selectedCategories,
      maxBudgetUsd,
      maxDistanceKm,
      duration,
      travelStyle,
      hiddenGemsOnly,
      sort,
      provider,
    ]
  );

  const hasSearchIntent = Boolean(
    activeQuery.trim() ||
      continent ||
      country ||
      region ||
      stateId ||
      city ||
      selectedCategories.length > 0 ||
      hiddenGemsOnly ||
      travelStyle ||
      duration ||
      maxBudgetUsd !== undefined
  );

  // Run primary query whenever active filters or query change
  useEffect(() => {
    if (isOffline) {
      setLoading(false);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');

    fetchDestinations(buildParams(1), hasSearchIntent, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setResults(res.results || []);
        const { results: _ignored, ...rest } = res;
        setMeta(rest);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to fetch destinations right now.');
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [buildParams, hasSearchIntent, isOffline, requestNonce]);

  const handleLoadMore = async () => {
    if (!meta?.pagination.hasMore || loadingMore || isOffline) return;
    setLoadingMore(true);
    try {
      const nextPage = meta.pagination.page + 1;
      const res = await fetchDestinations(
        buildParams(nextPage, meta.pagination.nextPageToken),
        hasSearchIntent
      );
      setResults((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        for (const item of res.results || []) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
      const { results: _ignored, ...rest } = res;
      setMeta(rest);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load additional destinations.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSubmitSearch = (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const next = (overrideQuery !== undefined ? overrideQuery : searchInput).trim();
    if (isOffline) {
      setOfflineFilter(next);
      return;
    }
    setActiveQuery(next);
  };

  const toggleCategory = (catId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setActiveQuery('');
    setContinent('');
    setCountry('');
    setRegion('');
    setStateId('');
    setCity('');
    setSelectedCategories([]);
    setMaxBudgetUsd(undefined);
    setMaxDistanceKm(undefined);
    setDuration('');
    setTravelStyle('');
    setHiddenGemsOnly(false);
    setSort('relevant');
    setProvider('auto');
  };

  const filteredOffline = useMemo(() => {
    const q = offlineFilter.trim().toLowerCase();
    if (!q) return offlineDestinations;
    return offlineDestinations.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );
  }, [offlineDestinations, offlineFilter]);

  const offlineFavSet = useMemo(() => new Set(offlineFavouriteIds), [offlineFavouriteIds]);

  const providerLabel = useMemo(() => {
    if (!meta?.providersUsed?.length) return '';
    return meta.providersUsed
      .map((p) =>
        p === 'google_places'
          ? 'Google Places'
          : p === 'openstreetmap'
            ? 'OpenStreetMap (ODbL)'
            : p === 'wikipedia'
              ? 'Wikipedia / Wikimedia (CC BY-SA)'
              : p
      )
      .join(' · ');
  }, [meta?.providersUsed]);

  return (
    <div className="space-y-6 animate-view-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B] tracking-tight">
            Explore destinations worldwide
          </h1>
          <p className="mt-1 text-sm text-[#4A636C]">
            Search any city, state, country, island, mountain, waterfall, or attraction with dynamic global results.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              onOpenHiddenGems(
                meta?.anchor
                  ? { query: meta.anchor.name, lat: meta.anchor.latitude, lng: meta.anchor.longitude }
                  : activeQuery
                    ? { query: activeQuery }
                    : undefined
              )
            }
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-white border border-[#18323B]/12 text-xs font-semibold text-[#18323B] hover:bg-[#DDF3ED]/45 hover:text-[#06636E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-4 h-4 text-[#087F8C]" />
            <span>Hidden gems</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenBudget(
                meta?.anchor
                  ? {
                      destination: meta.anchor.name,
                      countryCode: meta.anchor.countryCode,
                      lat: meta.anchor.latitude,
                      lng: meta.anchor.longitude,
                    }
                  : activeQuery
                    ? { destination: activeQuery }
                    : undefined
              )
            }
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-white border border-[#18323B]/12 text-xs font-semibold text-[#18323B] hover:bg-[#DDF3ED]/45 hover:text-[#06636E] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-4 h-4 text-[#087F8C]" />
            <span>Budget calculator</span>
          </button>
        </div>
      </div>

      {/* Search Card */}
      <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-4">
        <form onSubmit={(e) => handleSubmitSearch(e)} className="flex flex-col sm:flex-row gap-2.5">
          <LocationAutocomplete
            value={searchInput}
            onChange={(val) => {
              setSearchInput(val);
              if (isOffline) setOfflineFilter(val);
            }}
            onSelectSuggestion={(s) => {
              setSearchInput(s.label);
              setActiveQuery(s.label);
            }}
            onSubmit={(val) => handleSubmitSearch(undefined, val)}
            placeholder="Search Ooty, Manali, Kashmir, Meghalaya, Paris, Tokyo, Bali, Matera..."
            ariaLabel="Search worldwide destinations"
            disabled={isOffline}
          />
          <button
            type="submit"
            className="min-h-[44px] px-6 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Search world
          </button>
        </form>

        {/* Quick Global Destinations Strip */}
        {!isOffline && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" aria-label="Quick global destination searches">
            <span className="text-xs text-[#5E7680] shrink-0 mr-1">Try:</span>
            {QUICK_SEARCH_HUBS.map((hub) => {
              const selected = activeQuery.toLowerCase() === hub.toLowerCase();
              return (
                <button
                  key={hub}
                  type="button"
                  onClick={() => {
                    setSearchInput(hub);
                    setActiveQuery(hub);
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#087F8C] text-white'
                      : 'bg-[#FAF9F4] text-[#4A636C] hover:bg-[#DDF3ED]/60 hover:text-[#06636E]'
                  }`}
                >
                  {hub}
                </button>
              );
            })}
          </div>
        )}

        {/* Controls Bar */}
        {!isOffline && (
          <div className="pt-3 border-t border-[#18323B]/8 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((o) => !o)}
                className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                  filtersOpen || activeFilterCount > 0
                    ? 'border-[#087F8C] bg-[#DDF3ED]/55 text-[#06636E]'
                    : 'border-[#18323B]/14 bg-white text-[#18323B] hover:bg-[#FAF9F4]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={hiddenGemsOnly}
                onClick={() => setHiddenGemsOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                  hiddenGemsOnly
                    ? 'border-[#C4462E] bg-[#FF8066]/12 text-[#9A3320]'
                    : 'border-[#18323B]/14 bg-white text-[#4A636C] hover:text-[#18323B]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Hidden gems only</span>
              </button>

              {(activeFilterCount > 0 || activeQuery) && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 min-h-[40px] px-2.5 text-xs font-medium text-[#5E7680] hover:text-[#C4462E] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-xl border border-[#18323B]/12 bg-[#FAF9F4] p-0.5"
                role="group"
                aria-label="Discovery data source"
              >
                {(
                  [
                    { key: 'auto', label: 'All sources' },
                    { key: 'open', label: 'Open geo' },
                    { key: 'google', label: 'Google Places' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={provider === opt.key}
                    onClick={() => setProvider(opt.key)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      provider === opt.key
                        ? 'bg-white text-[#06636E] shadow-xs'
                        : 'text-[#5E7680] hover:text-[#18323B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="sr-only" htmlFor="explore-sort">
                Sort destinations
              </label>
              <select
                id="explore-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="min-h-[40px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs font-medium text-[#18323B] focus:outline-none focus:border-[#087F8C]"
              >
                <option value="relevant">Sort: Most relevant</option>
                <option value="popularity">Sort: Most popular</option>
                <option value="budget-asc">Sort: Budget low to high</option>
                <option value="budget-desc">Sort: Budget high to low</option>
                <option value="nearest">Sort: Nearest first</option>
                <option value="alpha">Sort: Name (A–Z)</option>
              </select>

              <div
                className="inline-flex rounded-xl border border-[#18323B]/12 bg-[#FAF9F4] p-0.5"
                role="group"
                aria-label="Results layout"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                    viewMode === 'grid' ? 'bg-white text-[#18323B] shadow-xs' : 'text-[#5E7680]'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'map'}
                  onClick={() => setViewMode('map')}
                  className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                    viewMode === 'map' ? 'bg-white text-[#18323B] shadow-xs' : 'text-[#5E7680]'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Map</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Expandable Cascading Filters & 20 Categories */}
        {!isOffline && filtersOpen && (
          <div className="pt-4 border-t border-[#18323B]/8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="flt-continent" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Continent / world region
                </label>
                <select
                  id="flt-continent"
                  value={continent}
                  onChange={(e) => {
                    setContinent(e.target.value);
                    setCountry('');
                    setRegion('');
                    setStateId('');
                    setCity('');
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="">All world regions</option>
                  {continents.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="flt-country" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Country
                </label>
                <select
                  id="flt-country"
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setRegion('');
                    setStateId('');
                    setCity('');
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="">All countries ({filteredCountries.length})</option>
                  {filteredCountries.map((c) => (
                    <option key={c.country_code} value={c.country_code}>
                      {c.country_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="flt-region" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Sub-region / zone
                </label>
                <select
                  id="flt-region"
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value);
                    setStateId('');
                    setCity('');
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="">All sub-regions</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.region_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="flt-state" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  State / province / UT
                </label>
                <select
                  id="flt-state"
                  value={stateId}
                  disabled={states.length === 0}
                  onChange={(e) => {
                    setStateId(e.target.value);
                    setCity('');
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B] disabled:opacity-55"
                >
                  <option value="">
                    {states.length > 0 ? `All states (${states.length})` : 'Select a country first'}
                  </option>
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.state_name}
                      {s.is_union_territory ? ' (UT)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="flt-city" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Gateway city
                </label>
                <select
                  id="flt-city"
                  value={city}
                  disabled={cities.length === 0}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B] disabled:opacity-55"
                >
                  <option value="">
                    {cities.length > 0 ? `All cities (${cities.length})` : 'Select a region first'}
                  </option>
                  {cities.map((ct) => (
                    <option key={ct.id} value={ct.city_name}>
                      {ct.city_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="flt-style" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Travel style
                </label>
                <select
                  id="flt-style"
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="">Any travel style</option>
                  {TRAVEL_STYLES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="flt-duration" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Visit duration
                </label>
                <select
                  id="flt-duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value as DurationOption)}
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="">Any duration</option>
                  <option value="short">Short stop (1–2 hours)</option>
                  <option value="half-day">Half-day visit</option>
                  <option value="full-day">Full-day excursion</option>
                  <option value="multi-day">Multi-day stay</option>
                </select>
              </div>

              <div>
                <label htmlFor="flt-budget" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Daily budget ceiling
                </label>
                <select
                  id="flt-budget"
                  value={maxBudgetUsd ?? ''}
                  onChange={(e) =>
                    setMaxBudgetUsd(e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  {BUDGET_OPTIONS.map((b) => (
                    <option key={b.label} value={b.maxUsd ?? ''}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="flt-distance" className="block text-[11px] font-medium text-[#5E7680] mb-1">
                  Distance from searched place
                </label>
                <select
                  id="flt-distance"
                  value={maxDistanceKm ?? ''}
                  onChange={(e) =>
                    setMaxDistanceKm(e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="w-full min-h-[42px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  {DISTANCE_OPTIONS.map((d) => (
                    <option key={d.label} value={d.km ?? ''}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 20 Multi-Select Categories */}
            {categories.length > 0 && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-medium text-[#18323B] tabular-nums">
                    Categories ({categories.length})
                    {selectedCategories.length > 0 && ` · ${selectedCategories.length} selected`}
                  </p>
                  {selectedCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategories([])}
                      className="text-xs text-[#087F8C] hover:underline cursor-pointer"
                    >
                      Clear categories
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Destination categories">
                  {categories.map((cat) => {
                    const active = selectedCategories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleCategory(cat.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#087F8C] border-[#087F8C] text-white'
                            : 'bg-[#FAF9F4] border-[#18323B]/10 text-[#4A636C] hover:border-[#087F8C]/50 hover:text-[#18323B]'
                        }`}
                      >
                        {cat.category_name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Offline Fallback */}
      {isOffline ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 flex items-start gap-3 text-xs text-[#4A636C]">
            <WifiOff className="w-4 h-4 text-[#C4462E] shrink-0 mt-0.5" />
            <p>
              Global live search is paused while offline. Showing your cached reference destinations stored on this device.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredOffline.map((dest) => (
              <DestinationCard
                key={dest.id}
                destination={dest}
                isFavourite={offlineFavSet.has(dest.id)}
                isOffline={isOffline}
                onToggleFavourite={onToggleOfflineFavourite}
                onSelect={onSelectOfflineDestination}
                onPlanTrip={onPlanOfflineDestination}
              />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Anchor & Source Context Strip */}
          {!loading && !error && meta && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E7680]">
              <div className="space-y-0.5">
                <p className="text-[#18323B] font-medium tabular-nums">
                  {results.length > 0
                    ? `Showing ${results.length}${meta.pagination.total > results.length ? ` of ${meta.pagination.total}` : ''} ${results.length === 1 ? 'place' : 'places'}`
                    : 'No matching places found'}
                  {meta.anchor && (
                    <span className="font-normal text-[#4A636C]">
                      {' '}
                      around {meta.anchor.name}
                      {[meta.anchor.stateName, meta.anchor.countryName].filter(Boolean).length > 0
                        ? ` (${[meta.anchor.stateName, meta.anchor.countryName].filter(Boolean).join(', ')})`
                        : ''}
                    </span>
                  )}
                </p>
                {meta.notice && <p className="text-[11px] text-[#5E7680]">{meta.notice}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {meta.anchor && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenHiddenGems({
                        query: meta.anchor!.name,
                        lat: meta.anchor!.latitude,
                        lng: meta.anchor!.longitude,
                      })
                    }
                    className="text-xs font-semibold text-[#087F8C] hover:underline cursor-pointer"
                  >
                    Hidden gems near {meta.anchor.name}
                  </button>
                )}
                {providerLabel && (
                  <span className="text-[11px] text-[#5E7680]">Data: {providerLabel}</span>
                )}
              </div>
            </div>
          )}

          {/* Selected Category Removable Chips Summary when drawer collapsed */}
          {!filtersOpen && selectedCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedCategories.map((id) => {
                const label = categories.find((c) => c.id === id)?.category_name || id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleCategory(id)}
                    className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-[#DDF3ED] text-[#06636E] text-xs font-medium cursor-pointer"
                  >
                    <span>{label}</span>
                    <X className="w-3 h-3" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Error State */}
          {error && (
            <div
              role="alert"
              className="bg-white rounded-2xl border border-[#C4462E]/25 p-6 sm:p-8 text-center space-y-3"
            >
              <p className="font-display text-base font-semibold text-[#18323B]">
                Could not load destinations
              </p>
              <p className="text-sm text-[#4A636C] max-w-md mx-auto">{error}</p>
              <div className="flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setRequestNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try again</span>
                </button>
                {provider !== 'open' && (
                  <button
                    type="button"
                    onClick={() => setProvider('open')}
                    className="min-h-[42px] px-4 rounded-xl border border-[#18323B]/15 text-xs font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
                  >
                    Switch to open geo
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden animate-pulse"
                >
                  <div className="aspect-[16/10] bg-[#DDF3ED]/50" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-2/5 rounded bg-[#18323B]/10" />
                    <div className="h-5 w-4/5 rounded bg-[#18323B]/12" />
                    <div className="h-3 w-3/5 rounded bg-[#18323B]/8" />
                    <div className="h-10 w-full rounded bg-[#18323B]/8" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && !error && results.length === 0 && (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 sm:p-12 text-center space-y-3">
              <Compass className="w-8 h-8 text-[#087F8C] mx-auto" />
              <h2 className="font-display text-lg font-semibold text-[#18323B]">
                No destinations match those filters
              </h2>
              <p className="text-sm text-[#4A636C] max-w-md mx-auto">
                Try broadening the search term, removing a category filter, or switching data source between All sources and Open geo.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-1 min-h-[42px] px-5 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
              >
                Reset search & filters
              </button>
            </div>
          )}

          {/* Results Grid or Interactive Map */}
          {!loading && !error && results.length > 0 && (
            <>
              {viewMode === 'map' ? (
                <InteractiveMap
                  places={results}
                  center={
                    meta?.anchor
                      ? { lat: meta.anchor.latitude, lng: meta.anchor.longitude }
                      : undefined
                  }
                  zoom={meta?.anchor ? 11 : 3}
                  heightClassName="h-[460px] sm:h-[540px]"
                  isOffline={isOffline}
                  onOpenDetails={onOpenDetails}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {results.map((dest) => (
                    <GlobalDestinationCard
                      key={dest.id}
                      destination={dest}
                      isSaved={savedIds.has(dest.id)}
                      isOffline={isOffline}
                      displayCurrency={displayCurrency}
                      usdRate={usdRate}
                      onToggleSave={onToggleSave}
                      onOpenDetails={onOpenDetails}
                      onPlanTrip={onPlanTrip}
                    />
                  ))}
                </div>
              )}

              {/* Pagination Footer */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-[#5E7680] tabular-nums">
                  Loaded {results.length}
                  {meta && meta.pagination.total > results.length
                    ? ` of ${meta.pagination.total}`
                    : ''}{' '}
                  destinations · Page {meta?.pagination.page || 1}
                </p>
                {meta?.pagination.hasMore && (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void handleLoadMore()}
                    className="min-h-[44px] px-6 rounded-xl bg-white border border-[#087F8C] text-sm font-semibold text-[#06636E] hover:bg-[#DDF3ED]/55 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loadingMore ? 'Loading more...' : 'Load more destinations'}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
