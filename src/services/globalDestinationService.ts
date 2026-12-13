import type { ArtworkVariant, Destination } from '../types';

export interface DestinationImageRecord {
  image_url: string;
  image_source: 'google_places' | 'wikimedia' | 'openstreetmap' | 'local';
  attribution: string;
  attribution_uri?: string;
}

export interface GlobalDestination {
  id: string;
  destination_name: string;
  country_id: string;
  country_name: string;
  country_code: string;
  continent: string;
  region_name: string;
  state_id: string;
  state_name: string;
  city_id: string;
  city_name: string;
  category_id: string;
  category_name: string;
  category_ids: string[];
  category_names: string[];
  description: string;
  latitude: number;
  longitude: number;
  image_url: string;
  image_source: DestinationImageRecord['image_source'];
  image_attribution: string;
  image_attribution_uri?: string;
  images: DestinationImageRecord[];
  estimated_visit_duration: string;
  estimated_entry_fee_usd: number | null;
  entry_fee_note: string;
  average_daily_budget_usd: number;
  average_daily_budget_inr: number;
  currency_code: string;
  best_season: string | null;
  suggested_days: number;
  rating: number | null;
  review_count: number | null;
  popularity_score: number;
  is_hidden_gem: boolean;
  hidden_gem_basis: string | null;
  travel_styles: string[];
  place_kind: 'destination' | 'attraction' | 'hidden_gem' | 'hotel' | 'restaurant';
  distance_km: number | null;
  address: string | null;
  google_maps_uri: string | null;
  wikipedia_url: string | null;
  website_url: string | null;
  source: 'google_places' | 'wikipedia' | 'openstreetmap' | 'catalog';
  source_place_id: string;
  verified_status: 'live_google' | 'open_geo' | 'hub_reference';
  updated_at: string;
}

export interface TaxonomyCountry {
  id: string;
  country_name: string;
  country_code: string;
  continent: string;
  currency_code: string;
  base_daily_usd: number;
  best_season?: string;
  hub_lat: number;
  hub_lng: number;
  hub_city: string;
}

export interface TaxonomyRegion {
  id: string;
  region_name: string;
  country_id: string;
  country_code: string;
  continent: string;
  query_hint: string;
}

export interface TaxonomyState {
  id: string;
  state_name: string;
  country_id: string;
  country_code: string;
  region_id?: string;
  region_name?: string;
  is_union_territory?: boolean;
}

export interface TaxonomyCity {
  id: string;
  city_name: string;
  state_id: string;
  state_name: string;
  country_id: string;
  country_code: string;
  country_name: string;
  continent: string;
  latitude: number;
  longitude: number;
}

export interface TaxonomyCategory {
  id: string;
  category_name: string;
  description: string;
  hidden_gem_friendly: boolean;
}

export interface AutocompleteSuggestion {
  id: string;
  label: string;
  secondaryText: string;
  countryCode: string;
  latitude?: number;
  longitude?: number;
  source: 'taxonomy' | 'google_places' | 'openstreetmap';
}

export interface SearchDestinationsParams {
  q?: string;
  continent?: string;
  country?: string;
  region?: string;
  state?: string;
  city?: string;
  categories?: string[];
  minBudgetUsd?: number;
  maxBudgetUsd?: number;
  maxDistanceKm?: number;
  duration?: '' | 'short' | 'half-day' | 'full-day' | 'multi-day';
  travelStyle?: string;
  hiddenGemsOnly?: boolean;
  sort?: 'relevant' | 'popularity' | 'budget-asc' | 'budget-desc' | 'nearest' | 'alpha';
  page?: number;
  limit?: number;
  pageToken?: string;
  provider?: 'auto' | 'google' | 'open';
}

export interface SearchDestinationsResponse {
  results: GlobalDestination[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
    nextPageToken?: string;
  };
  anchor: {
    name: string;
    latitude: number;
    longitude: number;
    countryName: string;
    countryCode: string;
    stateName: string;
  } | null;
  providersUsed: string[];
  googleConfigured: boolean;
  quotaExceeded: boolean;
  providerError: boolean;
  notice: string;
  error?: string;
}

export interface NearbyResponse {
  results: GlobalDestination[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
  radiusKm: number;
  providersUsed: string[];
  quotaExceeded: boolean;
  notice: string;
}

export interface HiddenGemsResponse {
  anchor: {
    name: string;
    latitude: number;
    longitude: number;
    countryCode: string;
    countryName: string;
    stateName: string;
  } | null;
  radiusKm: number;
  results: GlobalDestination[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
  providersUsed: string[];
  methodology: string;
}

export interface CurrencyRateItem {
  code: string;
  name: string;
  symbol: string;
  rateFromUsd: number;
}

export interface BudgetBreakdownTier {
  items: {
    transportation: number;
    accommodation: number;
    food: number;
    entryTickets: number;
    localTransport: number;
    activitiesSightseeing: number;
    additionalExpenses: number;
  };
  totalGroup: number;
  perPerson: number;
  dailyGroup: number;
  dailyPerPerson: number;
  totalUsd: number;
  totalInr: number;
}

export interface SmartBudgetEstimate {
  origin: string;
  destination: string;
  destinationCountry: string;
  destinationCountryCode: string;
  localCurrencyCode: string;
  localCurrencyEquivalentTotal: number;
  days: number;
  nights: number;
  travellers: number;
  roomsEstimated: number;
  distanceKm: number | null;
  isInternational: boolean;
  transportModeNote: string;
  seasonalNote: string;
  currency: string;
  symbol: string;
  selected: BudgetBreakdownTier;
  tiers: {
    minimum: BudgetBreakdownTier;
    comfortable: BudgetBreakdownTier;
    premium: BudgetBreakdownTier;
  };
  exchangeRate: {
    base: string;
    target: string;
    rate: number;
    source: 'live' | 'cached' | 'indicative-fallback';
    provider: string;
    updatedAt: string;
  };
  disclaimer: string;
}

export type TravelTypeOption = 'solo' | 'couple' | 'family' | 'friends' | 'backpacker' | 'luxury';
export type AccommodationOption = 'hostel' | 'budget' | 'mid-range' | 'boutique' | 'luxury';
export type FoodOption = 'street-local' | 'casual' | 'mixed' | 'fine-dining';
export type ActivityOptionTier = 'minimal' | 'balanced' | 'packed' | 'adventure';

function notifyIfQuotaExceeded(res: Response, payload: unknown) {
  if (
    res.status === 429 &&
    payload &&
    typeof payload === 'object' &&
    'error' in payload &&
    typeof (payload as { error?: { status?: string } }).error === 'object' &&
    (payload as { error?: { status?: string } }).error?.status === 'RESOURCE_EXHAUSTED'
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return;
  }
  if (
    payload &&
    typeof payload === 'object' &&
    'quotaExceeded' in payload &&
    (payload as { quotaExceeded?: boolean }).quotaExceeded === true
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

async function apiGet<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  const data = (await res.json()) as T;
  notifyIfQuotaExceeded(res, data);
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? String((data as { error: string }).error)
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data;
}

export function fetchCountries(continent?: string) {
  const qs = continent ? `?continent=${encodeURIComponent(continent)}` : '';
  return apiGet<{ continents: string[]; countries: TaxonomyCountry[]; total: number }>(`/api/countries${qs}`);
}

export function fetchRegions(params?: { continent?: string; country?: string }) {
  const sp = new URLSearchParams();
  if (params?.continent) sp.set('continent', params.continent);
  if (params?.country) sp.set('country', params.country);
  const qs = sp.toString();
  return apiGet<{ continents: string[]; regions: TaxonomyRegion[]; total: number }>(
    `/api/regions${qs ? `?${qs}` : ''}`
  );
}

export function fetchStates(params?: { country?: string; region?: string }) {
  const sp = new URLSearchParams();
  if (params?.country) sp.set('country', params.country);
  if (params?.region) sp.set('region', params.region);
  const qs = sp.toString();
  return apiGet<{ states: TaxonomyState[]; total: number }>(`/api/states${qs ? `?${qs}` : ''}`);
}

export function fetchCities(params?: { country?: string; state?: string; continent?: string }) {
  const sp = new URLSearchParams();
  if (params?.country) sp.set('country', params.country);
  if (params?.state) sp.set('state', params.state);
  if (params?.continent) sp.set('continent', params.continent);
  const qs = sp.toString();
  return apiGet<{ cities: TaxonomyCity[]; total: number }>(`/api/cities${qs ? `?${qs}` : ''}`);
}

export function fetchCategories() {
  return apiGet<{ categories: TaxonomyCategory[]; total: number }>('/api/categories');
}

export function fetchDestinations(
  params: SearchDestinationsParams,
  isSearch = false,
  signal?: AbortSignal
): Promise<SearchDestinationsResponse> {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.continent) sp.set('continent', params.continent);
  if (params.country) sp.set('country', params.country);
  if (params.region) sp.set('region', params.region);
  if (params.state) sp.set('state', params.state);
  if (params.city) sp.set('city', params.city);
  if (params.categories && params.categories.length > 0) {
    sp.set('categories', params.categories.join(','));
  }
  if (typeof params.minBudgetUsd === 'number') sp.set('minBudgetUsd', String(params.minBudgetUsd));
  if (typeof params.maxBudgetUsd === 'number') sp.set('maxBudgetUsd', String(params.maxBudgetUsd));
  if (typeof params.maxDistanceKm === 'number') sp.set('maxDistanceKm', String(params.maxDistanceKm));
  if (params.duration) sp.set('duration', params.duration);
  if (params.travelStyle) sp.set('travelStyle', params.travelStyle);
  if (params.hiddenGemsOnly) sp.set('hiddenGemsOnly', 'true');
  if (params.sort) sp.set('sort', params.sort);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.pageToken) sp.set('pageToken', params.pageToken);
  if (params.provider) sp.set('provider', params.provider);

  const endpoint = isSearch ? '/api/destinations/search' : '/api/destinations';
  return apiGet<SearchDestinationsResponse>(`${endpoint}?${sp.toString()}`, signal);
}

export function fetchAutocomplete(q: string, signal?: AbortSignal) {
  return apiGet<{ suggestions: AutocompleteSuggestion[]; quotaExceeded: boolean }>(
    `/api/destinations/autocomplete?q=${encodeURIComponent(q)}`,
    signal
  );
}

export function fetchDestinationDetails(id: string, signal?: AbortSignal) {
  return apiGet<{ destination: GlobalDestination; quotaExceeded: boolean }>(
    `/api/destinations/${encodeURIComponent(id)}`,
    signal
  );
}

export function fetchDestinationImages(id: string, signal?: AbortSignal) {
  return apiGet<{ images: DestinationImageRecord[]; quotaExceeded: boolean }>(
    `/api/destinations/${encodeURIComponent(id)}/images`,
    signal
  );
}

// Strictly ephemeral in-memory cache (never persisted to localStorage/IndexedDB so Google Places photo content is never permanently stored)
const ephemeralPhotoCache = new Map<
  string,
  { images: DestinationImageRecord[]; quotaExceeded: boolean; expiresAt: number }
>();
const inflightPhotoResolves = new Map<
  string,
  Promise<{ images: DestinationImageRecord[]; quotaExceeded: boolean }>
>();

export async function resolveDestinationPhotos(
  params: { name: string; location?: string; preferGoogle?: boolean },
  signal?: AbortSignal
): Promise<{ images: DestinationImageRecord[]; quotaExceeded: boolean }> {
  const cleanName = params.name.trim();
  if (!cleanName) return { images: [], quotaExceeded: false };
  const cleanLocation = (params.location || '').trim();
  const preferGoogle = params.preferGoogle !== false;
  const cacheKey = `${cleanName.toLowerCase()}|${cleanLocation.toLowerCase()}|${preferGoogle ? 'g' : 'o'}`;

  const cached = ephemeralPhotoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { images: cached.images, quotaExceeded: cached.quotaExceeded };
  }

  let promise = inflightPhotoResolves.get(cacheKey);
  if (!promise) {
    const sp = new URLSearchParams();
    sp.set('name', cleanName);
    if (cleanLocation) sp.set('location', cleanLocation);
    if (!preferGoogle) sp.set('preferGoogle', 'false');

    promise = apiGet<{ images: DestinationImageRecord[]; quotaExceeded: boolean }>(
      `/api/destinations/photo-resolve?${sp.toString()}`
    )
      .then((res) => {
        if (ephemeralPhotoCache.size > 150) {
          ephemeralPhotoCache.clear();
        }
        ephemeralPhotoCache.set(cacheKey, {
          images: res.images || [],
          quotaExceeded: Boolean(res.quotaExceeded),
          expiresAt: Date.now() + 5 * 60_000,
        });
        return res;
      })
      .finally(() => {
        inflightPhotoResolves.delete(cacheKey);
      });
    inflightPhotoResolves.set(cacheKey, promise);
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  return promise;
}

export function fetchNearbyPlaces(
  id: string,
  params: {
    lat?: number;
    lng?: number;
    name?: string;
    countryCode?: string;
    kind?: 'all' | 'attractions' | 'hotels' | 'restaurants';
    radiusKm?: number;
    page?: number;
    limit?: number;
    provider?: 'auto' | 'google' | 'open';
  },
  signal?: AbortSignal
) {
  const sp = new URLSearchParams();
  if (params.lat !== undefined) sp.set('lat', String(params.lat));
  if (params.lng !== undefined) sp.set('lng', String(params.lng));
  if (params.name) sp.set('name', params.name);
  if (params.countryCode) sp.set('countryCode', params.countryCode);
  if (params.kind) sp.set('kind', params.kind);
  if (params.radiusKm) sp.set('radiusKm', String(params.radiusKm));
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.provider) sp.set('provider', params.provider);
  return apiGet<NearbyResponse>(`/api/destinations/${encodeURIComponent(id)}/nearby?${sp.toString()}`, signal);
}

export function fetchHiddenGems(
  params: {
    id?: string;
    q?: string;
    lat?: number;
    lng?: number;
    radiusKm: number;
    category?: string;
    page?: number;
    limit?: number;
  },
  signal?: AbortSignal
) {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.lat !== undefined) sp.set('lat', String(params.lat));
  if (params.lng !== undefined) sp.set('lng', String(params.lng));
  sp.set('radiusKm', String(params.radiusKm));
  if (params.category) sp.set('category', params.category);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));

  const base = params.id
    ? `/api/destinations/${encodeURIComponent(params.id)}/hidden-gems`
    : '/api/destinations/hidden-gems';
  return apiGet<HiddenGemsResponse>(`${base}?${sp.toString()}`, signal);
}

export function fetchCurrencies() {
  return apiGet<{
    currencies: CurrencyRateItem[];
    source: 'live' | 'cached' | 'indicative-fallback';
    provider: string;
    updatedAt: string;
  }>('/api/currencies');
}

export async function calculateBudgetApi(body: {
  origin: string;
  originLat?: number;
  originLng?: number;
  originCountryCode?: string;
  destination: string;
  destinationCountryCode?: string;
  destinationLat?: number;
  destinationLng?: number;
  averageDailyUsd?: number;
  travelDate?: string;
  days: number;
  travellers: number;
  travelType: TravelTypeOption;
  accommodation: AccommodationOption;
  food: FoodOption;
  activities: ActivityOptionTier;
  currency: string;
}): Promise<SmartBudgetEstimate> {
  const res = await fetch('/api/budget/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not calculate budget estimate.');
  }
  return data as SmartBudgetEstimate;
}

export function formatMoney(amount: number, currencyCode = 'INR'): string {
  const code = (currencyCode || 'INR').toUpperCase();
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  try {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0,
    }).format(safeAmount);
  } catch {
    return `${code} ${safeAmount.toLocaleString('en-US')}`;
  }
}

export function pickArtworkVariant(categoryId: string, name: string): ArtworkVariant {
  if (categoryId === 'waterfalls') return 'forest-falls';
  if (categoryId === 'beaches-coastal' || categoryId === 'islands') return 'sandbar-ocean';
  if (categoryId === 'mountains-hill-stations') return name.length % 2 === 0 ? 'mist-hills' : 'cloud-ridge';
  if (categoryId === 'lakes-rivers') return 'backwater-palms';
  if (categoryId === 'temples-religious-heritage') return 'temple-gopuram';
  if (categoryId === 'historical-monuments') return 'boulder-ruins';
  if (categoryId === 'gardens-botanical-parks' || categoryId === 'villages-rural-tourism') return 'tea-terraces';
  if (categoryId === 'forests-nature-parks' || categoryId === 'wildlife-birdwatching') return 'coffee-slopes';
  if (categoryId === 'local-food' || categoryId === 'shopping-destinations') return 'chettinad-arches';
  if (categoryId === 'museums-cultural') return 'heritage-quarter';
  if (categoryId === 'adventure-outdoor') return 'hairpin-valley';
  return 'heritage-quarter';
}

export function safeHref(url?: string | null): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return undefined;
  } catch {
    return undefined;
  }
}

export function toLegacyDestination(gd: GlobalDestination): Destination {
  return {
    id: gd.id,
    name: gd.destination_name,
    category: gd.category_ids.includes('waterfalls')
      ? 'Hidden waterfalls'
      : gd.category_ids.includes('local-food')
        ? 'Local food places'
        : gd.category_ids.includes('historical-monuments') || gd.category_ids.includes('temples-religious-heritage')
          ? 'Historical attractions'
          : gd.category_ids.includes('photography-locations')
            ? 'Photography locations'
            : gd.is_hidden_gem
              ? 'Peaceful destinations'
              : 'Nature spots',
    description: gd.description,
    image: gd.image_url || undefined,
    artworkVariant: pickArtworkVariant(gd.category_id, gd.destination_name),
    estimatedCost: gd.average_daily_budget_inr || Math.round(gd.average_daily_budget_usd * 84.5),
    location: gd.city_name || gd.state_name || gd.country_name,
    state: [gd.state_name, gd.country_name].filter(Boolean).join(', ') || gd.country_name,
    isHiddenGem: gd.is_hidden_gem,
    isPopular: gd.popularity_score >= 70,
    moods: ['Peaceful', 'Photography'],
    bestMonths: gd.best_season || 'Check local seasonal conditions',
    idealDays: gd.suggested_days || 3,
    crowdLevel: gd.is_hidden_gem ? 'low' : gd.popularity_score >= 78 ? 'high' : 'medium',
    crowdNote: gd.hidden_gem_basis || 'Estimated visibility indicator based on public discovery signals.',
    coordinates: { lat: gd.latitude, lng: gd.longitude },
    highlights: gd.category_names.slice(0, 4),
    suggestedActivities: [
      `Explore ${gd.destination_name} highlights`,
      `Walk surrounding ${gd.category_name.toLowerCase()}`,
      `Sample local cuisine in ${gd.city_name || gd.country_name}`,
      'Visit a nearby quieter viewpoint or hidden gem',
    ],
    nearbyQuietSpots: [],
  };
}

export function formatLocationLine(gd: Pick<GlobalDestination, 'city_name' | 'state_name' | 'country_name' | 'destination_name'>): string {
  const parts: string[] = [];
  if (gd.city_name && gd.city_name.toLowerCase() !== gd.destination_name.toLowerCase()) {
    parts.push(gd.city_name);
  }
  if (gd.state_name && !parts.some((p) => p.toLowerCase() === gd.state_name.toLowerCase())) {
    parts.push(gd.state_name);
  }
  if (
    gd.country_name &&
    gd.country_name !== 'Global' &&
    !parts.some((p) => p.toLowerCase() === gd.country_name.toLowerCase())
  ) {
    parts.push(gd.country_name);
  }
  return parts.join(', ') || gd.country_name || 'Worldwide';
}
