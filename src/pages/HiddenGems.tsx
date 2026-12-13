import React, { useEffect, useRef, useState } from 'react';
import { Compass, Grid, Info, Map as MapIcon, RefreshCw, WifiOff } from 'lucide-react';
import { GlobalDestinationCard } from '../components/GlobalDestinationCard';
import { InteractiveMap } from '../components/InteractiveMap';
import { LocationAutocomplete } from '../components/LocationAutocomplete';
import {
  fetchCategories,
  fetchHiddenGems,
  type GlobalDestination,
  type HiddenGemsResponse,
  type TaxonomyCategory,
} from '../services/globalDestinationService';

interface HiddenGemsProps {
  seed?: { id?: string; query?: string; lat?: number; lng?: number };
  isOffline: boolean;
  savedIds: Set<string>;
  displayCurrency: string;
  usdRate?: number;
  onToggleSave: (destination: GlobalDestination) => void;
  onOpenDetails: (destination: GlobalDestination) => void;
  onPlanTrip: (destination: GlobalDestination) => void;
}

const RADIUS_OPTIONS = [5, 10, 25, 50, 100];

const GEM_HUBS = [
  'Ooty',
  'Manali',
  'Munnar',
  'Meghalaya',
  'Jaipur',
  'Goa',
  'Kyoto',
  'Ubud',
  'Interlaken',
  'Matera',
];

const PAGE_SIZE = 12;

export const HiddenGems: React.FC<HiddenGemsProps> = ({
  seed,
  isOffline,
  savedIds,
  displayCurrency,
  usdRate,
  onToggleSave,
  onOpenDetails,
  onPlanTrip,
}) => {
  const [inputValue, setInputValue] = useState(seed?.query || 'Ooty');
  const [anchorQuery, setAnchorQuery] = useState(seed?.query || 'Ooty');
  const [anchorId, setAnchorId] = useState<string | undefined>(seed?.id);
  const [anchorCoords, setAnchorCoords] = useState<{ lat: number; lng: number } | undefined>(
    seed?.lat !== undefined && seed?.lng !== undefined ? { lat: seed.lat, lng: seed.lng } : undefined
  );
  const [radiusKm, setRadiusKm] = useState(25);
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<TaxonomyCategory[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  const [results, setResults] = useState<GlobalDestination[]>([]);
  const [meta, setMeta] = useState<Omit<HiddenGemsResponse, 'results'> | null>(null);
  const [loading, setLoading] = useState(!isOffline);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [retryNonce, setRetryNonce] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!seed) return;
    if (seed.query) {
      setInputValue(seed.query);
      setAnchorQuery(seed.query);
    }
    setAnchorId(seed.id);
    setAnchorCoords(
      seed.lat !== undefined && seed.lng !== undefined ? { lat: seed.lat, lng: seed.lng } : undefined
    );
  }, [seed]);

  useEffect(() => {
    if (isOffline) return;
    let cancelled = false;
    fetchCategories()
      .then((res) => {
        if (!cancelled) {
          const sorted = [...(res.categories || [])].sort(
            (a, b) => Number(b.hidden_gem_friendly) - Number(a.hidden_gem_friendly)
          );
          setCategories(sorted);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOffline]);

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

    fetchHiddenGems(
      {
        id: anchorId,
        q: anchorQuery.trim() || 'Ooty',
        lat: anchorCoords?.lat,
        lng: anchorCoords?.lng,
        radiusKm,
        category: category || undefined,
        page: 1,
        limit: PAGE_SIZE,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setResults(res.results || []);
        const { results: _ignored, ...rest } = res;
        setMeta(rest);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to discover hidden gems right now.');
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [anchorId, anchorQuery, anchorCoords, radiusKm, category, isOffline, retryNonce]);

  const handleSearchSubmit = (e?: React.FormEvent, nextText?: string) => {
    if (e) e.preventDefault();
    const q = (nextText !== undefined ? nextText : inputValue).trim();
    if (!q) return;
    setAnchorId(undefined);
    setAnchorCoords(undefined);
    setAnchorQuery(q);
  };

  const handleLoadMore = async () => {
    if (!meta?.pagination.hasMore || loadingMore || isOffline) return;
    setLoadingMore(true);
    try {
      const res = await fetchHiddenGems({
        id: anchorId,
        q: anchorQuery.trim() || 'Ooty',
        lat: anchorCoords?.lat,
        lng: anchorCoords?.lng,
        radiusKm,
        category: category || undefined,
        page: meta.pagination.page + 1,
        limit: PAGE_SIZE,
      });
      setResults((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...(res.results || []).filter((r) => !seen.has(r.id))];
      });
      const { results: _ignored, ...rest } = res;
      setMeta(rest);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load more hidden gems.');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B] tracking-tight">
          Hidden gems explorer
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Surface lesser-known viewpoints, waterfalls, rural stops, trails, and heritage spots within a chosen radius around any destination worldwide.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-4">
        <form onSubmit={(e) => handleSearchSubmit(e)} className="flex flex-col sm:flex-row gap-2.5">
          <LocationAutocomplete
            value={inputValue}
            onChange={setInputValue}
            onSelectSuggestion={(s) => {
              setInputValue(s.label);
              setAnchorId(undefined);
              setAnchorQuery(s.label);
              setAnchorCoords(
                s.latitude !== undefined && s.longitude !== undefined
                  ? { lat: s.latitude, lng: s.longitude }
                  : undefined
              );
            }}
            onSubmit={(val) => handleSearchSubmit(undefined, val)}
            placeholder="Enter a base city, valley, island, or town..."
            ariaLabel="Search base location for hidden gems"
            disabled={isOffline}
          />
          <button
            type="submit"
            disabled={isOffline}
            className="min-h-[44px] px-6 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
          >
            Find hidden gems
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" aria-label="Suggested base places">
          <span className="text-xs text-[#5E7680] shrink-0 mr-1">Around:</span>
          {GEM_HUBS.map((hub) => {
            const active = anchorQuery.toLowerCase() === hub.toLowerCase();
            return (
              <button
                key={hub}
                type="button"
                onClick={() => {
                  setInputValue(hub);
                  setAnchorId(undefined);
                  setAnchorCoords(undefined);
                  setAnchorQuery(hub);
                }}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#C4462E] text-white'
                    : 'bg-[#FAF9F4] text-[#4A636C] hover:bg-[#DDF3ED]/60 hover:text-[#06636E]'
                }`}
              >
                {hub}
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[#18323B]/8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Search radius in kilometres">
            <span className="text-xs font-medium text-[#4A636C] mr-1">Radius:</span>
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                aria-pressed={radiusKm === km}
                onClick={() => setRadiusKm(km)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                  radiusKm === km
                    ? 'bg-[#087F8C] text-white'
                    : 'bg-[#FAF9F4] text-[#4A636C] border border-[#18323B]/10 hover:text-[#18323B]'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="gem-category" className="sr-only">
              Filter hidden gems by category
            </label>
            <select
              id="gem-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[38px] rounded-xl border border-[#18323B]/14 bg-[#FAF9F4] px-3 text-xs font-medium text-[#18323B]"
            >
              <option value="">All gem categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.category_name}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-[#18323B]/12 bg-[#FAF9F4] p-0.5">
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white text-[#18323B] shadow-xs' : 'text-[#5E7680]'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'map'}
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                  viewMode === 'map' ? 'bg-white text-[#18323B] shadow-xs' : 'text-[#5E7680]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {isOffline ? (
        <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center space-y-2">
          <WifiOff className="w-7 h-7 text-[#C4462E] mx-auto" />
          <p className="font-display text-base font-semibold text-[#18323B]">
            Radius hidden-gem lookup requires an internet connection
          </p>
          <p className="text-xs text-[#5E7680] max-w-md mx-auto">
            Reconnect to scan OpenStreetMap and Wikipedia records within {radiusKm} km of {anchorQuery}.
          </p>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden animate-pulse"
            >
              <div className="aspect-[16/10] bg-[#DDF3ED]/50" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/3 rounded bg-[#18323B]/10" />
                <div className="h-5 w-3/4 rounded bg-[#18323B]/12" />
                <div className="h-10 w-full rounded bg-[#18323B]/8" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="bg-white rounded-2xl border border-[#C4462E]/25 p-8 text-center space-y-3">
          <p className="font-display text-base font-semibold text-[#18323B]">
            Could not complete hidden-gems scan
          </p>
          <p className="text-sm text-[#4A636C]">{error}</p>
          <button
            type="button"
            onClick={() => setRetryNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry scan</span>
          </button>
        </div>
      ) : results.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 sm:p-10 text-center space-y-3">
          <Compass className="w-8 h-8 text-[#087F8C] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#18323B]">
            No lesser-known spots found within {radiusKm} km
          </h2>
          <p className="text-sm text-[#4A636C] max-w-md mx-auto">
            Try expanding the search radius or clearing the category filter to inspect surrounding valleys, towns, and coastal points.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {radiusKm < 50 && (
              <button
                type="button"
                onClick={() => setRadiusKm(50)}
                className="min-h-[40px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
              >
                Expand to 50 km
              </button>
            )}
            {radiusKm < 100 && (
              <button
                type="button"
                onClick={() => setRadiusKm(100)}
                className="min-h-[40px] px-4 rounded-xl border border-[#18323B]/15 text-xs font-semibold text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
              >
                Expand to 100 km
              </button>
            )}
            {category && (
              <button
                type="button"
                onClick={() => setCategory('')}
                className="min-h-[40px] px-4 rounded-xl border border-[#18323B]/15 text-xs font-medium text-[#4A636C] hover:text-[#18323B] cursor-pointer"
              >
                Clear category
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {meta?.anchor && (
            <p className="text-xs text-[#4A636C] tabular-nums">
              <strong className="text-[#18323B]">
                {results.length}
                {meta.pagination.total > results.length ? ` of ${meta.pagination.total}` : ''} lesser-known spots
              </strong>{' '}
              within {meta.radiusKm} km of {meta.anchor.name}
              {[meta.anchor.stateName, meta.anchor.countryName].filter(Boolean).length > 0
                ? `, ${[meta.anchor.stateName, meta.anchor.countryName].filter(Boolean).join(', ')}`
                : ''}
            </p>
          )}

          {viewMode === 'map' ? (
            <InteractiveMap
              places={results}
              center={
                meta?.anchor
                  ? { lat: meta.anchor.latitude, lng: meta.anchor.longitude }
                  : anchorCoords
              }
              zoom={radiusKm <= 10 ? 12 : radiusKm <= 25 ? 11 : 9}
              heightClassName="h-[460px] sm:h-[520px]"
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

          {meta?.pagination.hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="min-h-[44px] px-6 rounded-xl bg-white border border-[#087F8C] text-sm font-semibold text-[#06636E] hover:bg-[#DDF3ED]/55 disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? 'Loading more...' : 'Load more hidden gems'}
              </button>
            </div>
          )}

          {meta?.methodology && (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 flex items-start gap-3 text-xs text-[#4A636C]">
              <Info className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-medium text-[#18323B]">How hidden gems are identified</p>
                <p className="leading-relaxed">{meta.methodology}</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
