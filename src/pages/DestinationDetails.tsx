import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Calculator,
  Calendar,
  Clock,
  CloudSun,
  Compass,
  ExternalLink,
  Footprints,
  Heart,
  MapPin,
  PlusCircle,
  Receipt,
  RefreshCw,
  Star,
  Ticket,
  TrainFront,
  Utensils,
} from 'lucide-react';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { GlobalDestinationCard } from '../components/GlobalDestinationCard';
import { InteractiveMap } from '../components/InteractiveMap';
import { WeatherCard } from '../components/WeatherCard';
import {
  fetchDestinationDetails,
  fetchDestinationImages,
  fetchHiddenGems,
  fetchNearbyPlaces,
  formatLocationLine,
  formatMoney,
  resolveDestinationPhotos,
  safeHref,
  type DestinationImageRecord,
  type GlobalDestination,
} from '../services/globalDestinationService';
import { fetchWeatherForCity } from '../services/weatherService';
import type { WeatherData } from '../types';
import { calculateDailyBudgetBreakdown } from '../utils/dailyBudgetBreakdown';

interface DestinationDetailsProps {
  destinationId: string;
  initialDestination?: GlobalDestination | null;
  isOffline: boolean;
  isSaved: boolean;
  savedIds: Set<string>;
  displayCurrency: string;
  usdRate?: number;
  onBack: () => void;
  onToggleSave: (destination: GlobalDestination) => void;
  onPlanTrip: (destination: GlobalDestination) => void;
  onOpenDetails: (destination: GlobalDestination) => void;
  onOpenHiddenGems: (destination: GlobalDestination) => void;
  onOpenBudget: (destination: GlobalDestination, days?: number) => void;
  onOpenWeatherAssistant: (city: string) => void;
}

type NearbyTab = 'all' | 'attractions' | 'hotels' | 'restaurants';

export const DestinationDetails: React.FC<DestinationDetailsProps> = ({
  destinationId,
  initialDestination = null,
  isOffline,
  isSaved,
  savedIds,
  displayCurrency,
  usdRate,
  onBack,
  onToggleSave,
  onPlanTrip,
  onOpenDetails,
  onOpenHiddenGems,
  onOpenBudget,
  onOpenWeatherAssistant,
}) => {
  const [destination, setDestination] = useState<GlobalDestination | null>(initialDestination);
  const [gallery, setGallery] = useState<DestinationImageRecord[]>(
    initialDestination?.images?.length
      ? initialDestination.images
      : initialDestination?.image_url
        ? [
            {
              image_url: initialDestination.image_url,
              image_source: initialDestination.image_source,
              attribution: initialDestination.image_attribution,
              attribution_uri: initialDestination.image_attribution_uri,
            },
          ]
        : []
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [detailsSettled, setDetailsSettled] = useState(isOffline);
  const [liveResolveAttempted, setLiveResolveAttempted] = useState(false);
  const [loading, setLoading] = useState(!initialDestination && !isOffline);
  const [error, setError] = useState('');
  const [retryNonce, setRetryNonce] = useState(0);

  // Weather
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  // Nearby
  const [nearbyKind, setNearbyKind] = useState<NearbyTab>('all');
  const [nearbyRadiusKm, setNearbyRadiusKm] = useState(25);
  const [nearby, setNearby] = useState<GlobalDestination[]>([]);
  const [nearbyPage, setNearbyPage] = useState(1);
  const [nearbyHasMore, setNearbyHasMore] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyLoadingMore, setNearbyLoadingMore] = useState(false);

  // Hidden gems preview
  const [gemsPreview, setGemsPreview] = useState<GlobalDestination[]>([]);
  const [gemsLoading, setGemsLoading] = useState(false);

  // Quick embedded budget widget days selector (2 travellers)
  const [quickDays, setQuickDays] = useState<number>(initialDestination?.suggested_days || 4);

  const heroImgRef = useRef<HTMLImageElement | null>(null);
  const mapSectionRef = useRef<HTMLElement>(null);
  const nearbySectionRef = useRef<HTMLElement>(null);

  // Fetch full destination record + gallery images
  useEffect(() => {
    setDestination(initialDestination);
    setActiveImageIdx(0);
    setFailedUrls({});
    setHeroLoaded(false);
    setLiveResolveAttempted(false);
    setQuickDays(initialDestination?.suggested_days || 4);
    if (initialDestination?.images?.length) {
      setGallery(initialDestination.images);
    } else if (initialDestination?.image_url) {
      setGallery([
        {
          image_url: initialDestination.image_url,
          image_source: initialDestination.image_source,
          attribution: initialDestination.image_attribution,
          attribution_uri: initialDestination.image_attribution_uri,
        },
      ]);
    } else {
      setGallery([]);
    }

    if (isOffline || !destinationId) {
      setDetailsSettled(true);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setDetailsSettled(false);
    setLoading(!initialDestination);
    setError('');

    const detailsPromise = fetchDestinationDetails(destinationId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const d = res.destination;
        setDestination(d);
        setQuickDays(d.suggested_days || 4);
        if (d.images?.length) {
          setGallery(d.images);
        } else if (d.image_url) {
          setGallery([
            {
              image_url: d.image_url,
              image_source: d.image_source,
              attribution: d.image_attribution,
              attribution_uri: d.image_attribution_uri,
            },
          ]);
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (!initialDestination) {
          setError(err instanceof Error ? err.message : 'Unable to load destination details.');
        }
        setLoading(false);
      });

    const imagesPromise = fetchDestinationImages(destinationId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted || !res.images?.length) return;
        setGallery((prev) => {
          const seen = new Set(prev.map((img) => img.image_url));
          const merged = [...prev];
          for (const img of res.images) {
            if (img.image_url && !seen.has(img.image_url)) {
              seen.add(img.image_url);
              merged.push(img);
            }
          }
          return merged.slice(0, 6);
        });
      })
      .catch(() => {});

    Promise.allSettled([detailsPromise, imagesPromise]).then(() => {
      if (!controller.signal.aborted) {
        setDetailsSettled(true);
      }
    });

    return () => {
      controller.abort();
    };
  }, [destinationId, initialDestination, isOffline, retryNonce]);

  // Fetch live global weather using coordinates
  useEffect(() => {
    if (!destination) return;
    let cancelled = false;
    setWeatherLoading(true);
    fetchWeatherForCity(destination.city_name || destination.destination_name, isOffline, {
      countryCode: destination.country_code,
      lat: destination.latitude,
      lon: destination.longitude,
    }).then((data) => {
      if (!cancelled) {
        setWeather(data);
        setWeatherLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [destination?.id, isOffline]);

  // Fetch nearby places
  useEffect(() => {
    if (!destination || isOffline) {
      setNearby([]);
      return;
    }
    const controller = new AbortController();
    setNearbyLoading(true);
    setNearbyPage(1);
    fetchNearbyPlaces(
      destination.id,
      {
        lat: destination.latitude,
        lng: destination.longitude,
        name: destination.destination_name,
        countryCode: destination.country_code,
        kind: nearbyKind,
        radiusKm: nearbyRadiusKm,
        page: 1,
        limit: 9,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setNearby(res.results || []);
        setNearbyHasMore(Boolean(res.pagination?.hasMore));
        setNearbyLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNearbyLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [destination?.id, nearbyKind, nearbyRadiusKm, isOffline]);

  // Fetch hidden gems preview strip
  useEffect(() => {
    if (!destination || isOffline) {
      setGemsPreview([]);
      return;
    }
    const controller = new AbortController();
    setGemsLoading(true);
    fetchHiddenGems(
      {
        id: destination.id,
        q: destination.destination_name,
        lat: destination.latitude,
        lng: destination.longitude,
        radiusKm: 25,
        page: 1,
        limit: 3,
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          setGemsPreview((res.results || []).slice(0, 3));
          setGemsLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setGemsLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [destination?.id, isOffline]);

  const handleLoadMoreNearby = async () => {
    if (!destination || !nearbyHasMore || nearbyLoadingMore || isOffline) return;
    setNearbyLoadingMore(true);
    try {
      const next = nearbyPage + 1;
      const res = await fetchNearbyPlaces(destination.id, {
        lat: destination.latitude,
        lng: destination.longitude,
        name: destination.destination_name,
        countryCode: destination.country_code,
        kind: nearbyKind,
        radiusKm: nearbyRadiusKm,
        page: next,
        limit: 9,
      });
      setNearby((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...(res.results || []).filter((r) => !seen.has(r.id))];
      });
      setNearbyPage(next);
      setNearbyHasMore(Boolean(res.pagination?.hasMore));
    } finally {
      setNearbyLoadingMore(false);
    }
  };

  const validGallery = useMemo(
    () => gallery.filter((img) => img.image_url && !failedUrls[img.image_url]),
    [gallery, failedUrls]
  );
  const currentImg = validGallery[activeImageIdx] || validGallery[0] || null;

  useEffect(() => {
    if (activeImageIdx > 0 && activeImageIdx >= validGallery.length) {
      setActiveImageIdx(0);
    }
  }, [activeImageIdx, validGallery.length]);

  useEffect(() => {
    setHeroLoaded(false);
    const img = heroImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setHeroLoaded(true);
    }
  }, [currentImg?.image_url]);

  // Live resolution fallback if all candidate photos are missing or failed
  useEffect(() => {
    if (
      isOffline ||
      !destination ||
      !detailsSettled ||
      validGallery.length > 0 ||
      liveResolveAttempted
    ) {
      return;
    }
    const controller = new AbortController();
    setLiveResolveAttempted(true);
    resolveDestinationPhotos(
      {
        name: destination.destination_name,
        location: formatLocationLine(destination),
        preferGoogle: true,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted || !res.images?.length) return;
        setGallery((prev) => {
          const seen = new Set(prev.map((img) => img.image_url));
          const merged = [...prev];
          for (const img of res.images) {
            if (img.image_url && !seen.has(img.image_url)) {
              seen.add(img.image_url);
              merged.push(img);
            }
          }
          return merged.slice(0, 6);
        });
      })
      .catch(() => {});
    return () => {
      controller.abort();
    };
  }, [isOffline, destination, detailsSettled, validGallery.length, liveResolveAttempted]);
  const mapPlaces = useMemo(() => {
    const seen = new Set<string>();
    const combined: GlobalDestination[] = [];
    for (const item of [...nearby, ...gemsPreview]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
    return combined;
  }, [nearby, gemsPreview]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-8 w-36 rounded-lg bg-[#18323B]/10" />
        <div className="h-72 sm:h-96 rounded-3xl bg-[#DDF3ED]/55" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-52 rounded-2xl bg-white" />
          <div className="h-52 rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (error || !destination) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#087F8C] hover:underline min-h-[40px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Explore</span>
        </button>
        <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 sm:p-12 text-center space-y-3">
          <h1 className="font-display text-xl font-semibold text-[#18323B]">
            Destination details unavailable
          </h1>
          <p className="text-sm text-[#4A636C] max-w-md mx-auto">
            {error || 'Reconnect to fetch live details for this destination.'}
          </p>
          {!isOffline && (
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const dailyAmount =
    displayCurrency === 'INR'
      ? destination.average_daily_budget_inr
      : usdRate
        ? Math.round(destination.average_daily_budget_usd * usdRate)
        : destination.average_daily_budget_usd;
  const shownCurrency = displayCurrency === 'INR' || usdRate ? displayCurrency : 'USD';
  const dailyBreakdown = calculateDailyBudgetBreakdown(
    dailyAmount,
    destination.category_id,
    destination.place_kind
  );
  const quickTotal = Math.round(dailyBreakdown.totalDailyBudget * quickDays);
  const hierarchy = [
    destination.continent,
    destination.country_name,
    destination.state_name,
    destination.city_name,
  ]
    .filter((v, i, arr) => Boolean(v && v !== 'Global' && arr.indexOf(v) === i))
    .join(' · ');

  const wikiHref = safeHref(destination.wikipedia_url);
  const webHref = safeHref(destination.website_url);
  const mapsHref = safeHref(
    destination.google_maps_uri ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${destination.latitude},${destination.longitude}`
      )}`
  );
  const attrHref = safeHref(currentImg?.attribution_uri);

  return (
    <div className="space-y-8 animate-view-in">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#18323B] hover:text-[#087F8C] min-h-[40px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#087F8C]" />
          <span>Back</span>
        </button>
        <p className="text-xs text-[#5E7680] truncate">{hierarchy || formatLocationLine(destination)}</p>
      </div>

      {/* Hero Photo Gallery */}
      <section className="space-y-2.5">
        <div className="relative rounded-3xl overflow-hidden bg-[#18323B] aspect-[16/9] sm:aspect-[21/9] min-h-[260px]">
          {currentImg ? (
            <>
              {!heroLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[#22434E] animate-pulse"
                />
              )}
              <img
                ref={heroImgRef}
                src={currentImg.image_url}
                alt={destination.destination_name}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => setHeroLoaded(true)}
                onError={() => {
                  setHeroLoaded(false);
                  setFailedUrls((prev) => ({ ...prev, [currentImg.image_url]: true }));
                }}
                className={`w-full h-full object-cover transition-opacity duration-300 ${
                  heroLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </>
          ) : (
            <DestinationArtwork
              heroMode
              enableLiveResolve={false}
              alt={destination.destination_name}
              subtitle={formatLocationLine(destination)}
              className="w-full h-full"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#18323B]/88 via-[#18323B]/30 to-transparent pointer-events-none" />

          <div className="absolute bottom-0 inset-x-0 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <p className="text-xs sm:text-sm text-[#DDF3ED] font-medium truncate">
                {destination.category_names.slice(0, 4).join(' · ')}
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-4xl font-semibold text-white tracking-tight leading-tight">
                {destination.destination_name}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-white/85 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#DDF3ED]" />
                  {formatLocationLine(destination)}
                </span>
                {destination.rating !== null && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#FF8066] text-[#FF8066]" />
                    {destination.rating.toFixed(1)}
                    {destination.review_count ? ` (${destination.review_count.toLocaleString()})` : ''}
                  </span>
                )}
              </p>
            </div>

            {currentImg?.attribution && (
              <div className="text-[11px] text-white/80 shrink-0">
                {attrHref ? (
                  <a
                    href={attrHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-white"
                  >
                    Photo: {currentImg.attribution}
                  </a>
                ) : (
                  <span>Photo: {currentImg.attribution}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {validGallery.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {validGallery.map((img, idx) => {
              const active = idx === activeImageIdx;
              return (
                <button
                  key={img.image_url}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View photo ${idx + 1} of ${destination.destination_name}`}
                  className={`relative w-24 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-opacity cursor-pointer ${
                    active ? 'border-[#087F8C] opacity-100' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.image_url}
                    alt={`${destination.destination_name} thumbnail ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedUrls((prev) => ({ ...prev, [img.image_url]: true }))}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Primary Action Strip */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => onPlanTrip(destination)}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add to My Trips</span>
        </button>
        <button
          type="button"
          onClick={() => nearbySectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-[#18323B]/14 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#087F8C]" />
          <span>Explore Nearby Places</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenBudget(destination, quickDays)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-[#18323B]/14 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
        >
          <Calculator className="w-4 h-4 text-[#087F8C]" />
          <span>Calculate My Budget</span>
        </button>
        <button
          type="button"
          onClick={() => mapSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-[#18323B]/14 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
        >
          <MapPin className="w-4 h-4 text-[#087F8C]" />
          <span>View on Map</span>
        </button>
        <button
          type="button"
          aria-pressed={isSaved}
          onClick={() => onToggleSave(destination)}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
            isSaved
              ? 'border-[#FF8066] bg-[#FF8066]/12 text-[#9A3320]'
              : 'border-[#18323B]/14 bg-white text-[#18323B] hover:bg-[#FAF9F4]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#FF8066] text-[#FF8066]' : ''}`} />
          <span>{isSaved ? 'Saved' : 'Save Destination'}</span>
        </button>
      </div>

      {/* Main Content + Weather / Quick Budget Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#18323B]">Overview</h2>
            <p className="text-sm sm:text-[15px] text-[#4A636C] leading-relaxed">
              {destination.description}
            </p>

            {destination.is_hidden_gem && destination.hidden_gem_basis && (
              <p className="rounded-xl bg-[#DDF3ED]/45 px-4 py-3 text-xs text-[#06636E] flex items-start gap-2">
                <Compass className="w-4 h-4 shrink-0 mt-0.5 text-[#087F8C]" />
                <span>{destination.hidden_gem_basis}</span>
              </p>
            )}

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#18323B]/8 text-xs">
              <div>
                <dt className="text-[#5E7680] inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#087F8C]" /> Best season
                </dt>
                <dd className="mt-1 font-semibold text-[#18323B]">
                  {destination.best_season || 'Check local forecast'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5E7680] inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#087F8C]" /> Suggested stay
                </dt>
                <dd className="mt-1 font-semibold text-[#18323B] tabular-nums">
                  {destination.suggested_days} {destination.suggested_days === 1 ? 'day' : 'days'} ·{' '}
                  {destination.estimated_visit_duration}
                </dd>
              </div>
              <div>
                <dt className="text-[#5E7680] inline-flex items-center gap-1">
                  <Ticket className="w-3.5 h-3.5 text-[#087F8C]" /> Entry guidance
                </dt>
                <dd className="mt-1 font-semibold text-[#18323B]">
                  {destination.estimated_entry_fee_usd !== null
                    ? `~${formatMoney(
                        usdRate ? destination.estimated_entry_fee_usd * usdRate : destination.estimated_entry_fee_usd,
                        usdRate ? displayCurrency : 'USD'
                      )}`
                    : destination.entry_fee_note || 'Varies by site'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5E7680] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#087F8C]" /> Coordinates
                </dt>
                <dd className="mt-1 font-semibold text-[#18323B] tabular-nums">
                  {destination.latitude.toFixed(3)}°, {destination.longitude.toFixed(3)}°
                </dd>
              </div>
            </dl>

            {(destination.address || wikiHref || webHref || mapsHref) && (
              <div className="pt-3 border-t border-[#18323B]/8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                {destination.address && (
                  <span className="text-[#5E7680]">{destination.address}</span>
                )}
                {mapsHref && (
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {wikiHref && (
                  <a
                    href={wikiHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline"
                  >
                    <span>Wikipedia guide</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {webHref && (
                  <a
                    href={webHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline"
                  >
                    <span>Official site</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Practical On-the-Ground Guidance */}
          <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#18323B]">
                Planning guidance
              </h2>
              <span className="text-[11px] text-[#5E7680]">Indicative ranges — verify locally</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-[#FAF9F4] p-4 space-y-1">
                <p className="font-semibold text-[#18323B] inline-flex items-center gap-1.5">
                  <BedDouble className="w-4 h-4 text-[#087F8C]" /> Stay & accommodation
                </p>
                <p className="text-[#4A636C] leading-relaxed tabular-nums">
                  Indicative mid-range share is around{' '}
                  {formatMoney(dailyBreakdown.accommodation, shownCurrency)} per person/night. Switch to the Hotels tab below to inspect nearby stays.
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F4] p-4 space-y-1">
                <p className="font-semibold text-[#18323B] inline-flex items-center gap-1.5">
                  <Utensils className="w-4 h-4 text-[#087F8C]" /> Food & local eateries
                </p>
                <p className="text-[#4A636C] leading-relaxed tabular-nums">
                  Budget roughly {formatMoney(dailyBreakdown.food, shownCurrency)} per person/day for casual dining and local specialties around {destination.city_name || destination.country_name}.
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F4] p-4 space-y-1">
                <p className="font-semibold text-[#18323B] inline-flex items-center gap-1.5">
                  <TrainFront className="w-4 h-4 text-[#087F8C]" /> Local transport
                </p>
                <p className="text-[#4A636C] leading-relaxed tabular-nums">
                  Allow around {formatMoney(dailyBreakdown.localTransportation, shownCurrency)} daily for public transit, rideshares, or short shuttle hops to neighbouring stops.
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F4] p-4 space-y-1">
                <p className="font-semibold text-[#18323B] inline-flex items-center gap-1.5">
                  <Footprints className="w-4 h-4 text-[#087F8C]" /> Activities & pacing
                </p>
                <p className="text-[#4A636C] leading-relaxed tabular-nums">
                  Set aside roughly {formatMoney(dailyBreakdown.sightseeingAndActivities, shownCurrency)}/day for {destination.category_name.toLowerCase()} entries and guided experiences, starting early for calmer visits.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Sidebar: Estimated Daily Budget Breakdown + Live Global Weather */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-[#5E7680]">Estimated Daily Budget</p>
              <p className="mt-1 font-display text-2xl font-semibold text-[#18323B] tabular-nums">
                {formatMoney(dailyBreakdown.totalDailyBudget, shownCurrency)}
                <span className="text-xs font-normal text-[#5E7680]"> / person / day</span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#5E7680]">
                Indicative daily breakdown for {destination.destination_name}
              </p>
            </div>

            <dl className="pt-3 border-t border-[#18323B]/8 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C] inline-flex items-center gap-1.5">
                  <BedDouble className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
                  <span>Accommodation</span>
                </dt>
                <dd className="font-medium text-[#18323B] tabular-nums">
                  {formatMoney(dailyBreakdown.accommodation, shownCurrency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C] inline-flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
                  <span>Food</span>
                </dt>
                <dd className="font-medium text-[#18323B] tabular-nums">
                  {formatMoney(dailyBreakdown.food, shownCurrency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C] inline-flex items-center gap-1.5">
                  <TrainFront className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
                  <span>Local Transportation</span>
                </dt>
                <dd className="font-medium text-[#18323B] tabular-nums">
                  {formatMoney(dailyBreakdown.localTransportation, shownCurrency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C] inline-flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
                  <span>Sightseeing and Activities</span>
                </dt>
                <dd className="font-medium text-[#18323B] tabular-nums">
                  {formatMoney(dailyBreakdown.sightseeingAndActivities, shownCurrency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4A636C] inline-flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
                  <span>Other Expenses</span>
                </dt>
                <dd className="font-medium text-[#18323B] tabular-nums">
                  {formatMoney(dailyBreakdown.otherExpenses, shownCurrency)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-[#18323B]/8 flex items-center justify-between gap-2">
                <dt className="font-semibold text-[#18323B]">Total Estimated Daily Budget</dt>
                <dd className="font-display text-sm font-semibold text-[#087F8C] tabular-nums">
                  {formatMoney(dailyBreakdown.totalDailyBudget, shownCurrency)}
                </dd>
              </div>
            </dl>

            <div className="pt-1">
              <span className="block text-[11px] font-medium text-[#5E7680] mb-1.5">
                Quick stay estimate (1 traveller, excl. flights)
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[3, 5, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={quickDays === d}
                    onClick={() => setQuickDays(d)}
                    className={`min-h-[36px] rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                      quickDays === d
                        ? 'bg-[#087F8C] text-white'
                        : 'bg-[#FAF9F4] text-[#4A636C] hover:text-[#18323B]'
                    }`}
                  >
                    {d} days
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-[#DDF3ED]/45 p-3.5 flex items-baseline justify-between gap-2">
              <span className="text-xs text-[#06636E] tabular-nums">{quickDays}-day estimate</span>
              <span className="font-display text-lg font-semibold text-[#18323B] tabular-nums">
                {formatMoney(quickTotal, shownCurrency)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenBudget(destination, quickDays)}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] transition-colors cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>Full budget with transport & FX</span>
            </button>
          </div>

          <WeatherCard
            weather={weather}
            loading={weatherLoading}
            onOpenAssistant={() =>
              onOpenWeatherAssistant(destination.city_name || destination.destination_name)
            }
          />
          {weather && (
            <p className="text-[11px] text-[#5E7680] px-1 inline-flex items-center gap-1.5">
              <CloudSun className="w-3.5 h-3.5 text-[#087F8C] shrink-0" />
              <span>{weather.notice}</span>
            </p>
          )}
        </aside>
      </div>

      {/* Interactive Map Section */}
      <section ref={mapSectionRef} id="map-section" className="space-y-3 scroll-mt-6">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#18323B]">
            Interactive map around {destination.destination_name}
          </h2>
          <p className="text-xs text-[#5E7680] mt-0.5">
            Explore nearby attractions, hidden gems, stays, and restaurants plotted around this destination.
          </p>
        </div>
        <InteractiveMap
          primaryPlace={destination}
          places={mapPlaces}
          zoom={12}
          heightClassName="h-[380px] sm:h-[460px]"
          isOffline={isOffline}
          onOpenDetails={onOpenDetails}
        />
      </section>

      {/* Hidden Gems Preview */}
      {!isOffline && (gemsLoading || gemsPreview.length > 0) && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18323B]">
                Hidden gems near {destination.destination_name}
              </h2>
              <p className="text-xs text-[#5E7680] mt-0.5">
                Lesser-known stops discovered within 25 km.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenHiddenGems(destination)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F8C] hover:underline min-h-[36px] cursor-pointer"
            >
              <span>Open radius explorer (up to 100 km)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {gemsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-64 rounded-2xl bg-white border border-[#18323B]/8" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {gemsPreview.map((gem) => (
                <GlobalDestinationCard
                  key={gem.id}
                  destination={gem}
                  isSaved={savedIds.has(gem.id)}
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
        </section>
      )}

      {/* Tabbed Nearby Places */}
      {!isOffline && (
        <section ref={nearbySectionRef} id="nearby-section" className="space-y-4 scroll-mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18323B]">
                Nearby attractions, stays & food
              </h2>
              <p className="text-xs text-[#5E7680] mt-0.5 tabular-nums">
                Dynamic lookup within {nearbyRadiusKm} km of {destination.destination_name}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#18323B]/12 bg-white p-0.5">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'attractions', label: 'Attractions' },
                    { key: 'hotels', label: 'Hotels' },
                    { key: 'restaurants', label: 'Restaurants' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={nearbyKind === tab.key}
                    onClick={() => setNearbyKind(tab.key)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      nearbyKind === tab.key
                        ? 'bg-[#087F8C] text-white'
                        : 'text-[#4A636C] hover:text-[#18323B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <label htmlFor="nearby-radius" className="sr-only">
                Nearby search radius
              </label>
              <select
                id="nearby-radius"
                value={nearbyRadiusKm}
                onChange={(e) => setNearbyRadiusKm(Number(e.target.value))}
                className="min-h-[38px] rounded-xl border border-[#18323B]/12 bg-white px-3 text-xs font-medium text-[#18323B] tabular-nums"
              >
                <option value={10}>10 km</option>
                <option value={25}>25 km</option>
                <option value={50}>50 km</option>
              </select>
            </div>
          </div>

          {nearbyLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-64 rounded-2xl bg-white border border-[#18323B]/8" />
              ))}
            </div>
          ) : nearby.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center text-sm text-[#4A636C]">
              No nearby {nearbyKind === 'all' ? 'places' : nearbyKind} returned within {nearbyRadiusKm} km. Try switching radius to 50 km.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {nearby.map((place) => (
                  <GlobalDestinationCard
                    key={place.id}
                    destination={place}
                    isSaved={savedIds.has(place.id)}
                    isOffline={isOffline}
                    displayCurrency={displayCurrency}
                    usdRate={usdRate}
                    onToggleSave={onToggleSave}
                    onOpenDetails={onOpenDetails}
                    onPlanTrip={onPlanTrip}
                  />
                ))}
              </div>

              {nearbyHasMore && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={nearbyLoadingMore}
                    onClick={() => void handleLoadMoreNearby()}
                    className="min-h-[42px] px-5 rounded-xl bg-white border border-[#087F8C] text-xs font-semibold text-[#06636E] hover:bg-[#DDF3ED]/50 disabled:opacity-60 cursor-pointer"
                  >
                    {nearbyLoadingMore ? 'Loading more...' : 'Load more nearby places'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
};
