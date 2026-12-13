import fs from 'node:fs';
import path from 'node:path';
import {
  CATEGORY_BY_ID,
  CITIES,
  COUNTRIES,
  DESTINATION_CATEGORIES,
  REGIONS,
  STATES,
  classifyCategories,
  getCountryByCodeOrName,
  haversineKm,
} from './taxonomy.ts';
import { getExchangeRates } from './budgetService.ts';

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

export interface SearchFilters {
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
  duration?: 'short' | 'half-day' | 'full-day' | 'multi-day' | '';
  travelStyle?: string;
  hiddenGemsOnly?: boolean;
  sort?: 'relevant' | 'popularity' | 'budget-asc' | 'budget-desc' | 'nearest' | 'alpha';
  page?: number;
  limit?: number;
  lat?: number;
  lng?: number;
  pageToken?: string;
  provider?: 'auto' | 'google' | 'open';
}

export interface AutocompleteSuggestionItem {
  id: string;
  label: string;
  secondaryText: string;
  countryCode: string;
  latitude?: number;
  longitude?: number;
  source: 'taxonomy' | 'google_places' | 'openstreetmap';
}

interface NearbyRelation {
  parent_id: string;
  nearby_id: string;
  distance_km: number;
}

interface OpenCatalogDisk {
  version: number;
  places: Record<string, GlobalDestination>;
  relationships: Record<string, NearbyRelation[]>;
}

const USER_AGENT = 'TravelLite-GlobalPlanner/2.0 (https://travellite.app; educational-travel-planner)';
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const CACHE_DIR = path.resolve(process.cwd(), '.cache');
const OPEN_CATALOG_PATH = path.join(CACHE_DIR, 'open-catalog.json');
const WIKIMEDIA_PHOTO_CACHE_PATH = path.join(CACHE_DIR, 'wikimedia-photos.json');
const MAX_OPEN_PLACES = 1800;
const MAX_WIKIMEDIA_CACHE = 800;

const PHOTO_NAME_REGEX = /^places\/[A-Za-z0-9_-]{4,200}\/photos\/[A-Za-z0-9_-]{4,600}$/;
const SAFE_PLACE_ID_REGEX = /^[A-Za-z0-9_-]{2,180}$/;

const NON_TRAVEL_TITLE_RE =
  /\b(disambiguation|election|constituency|mortality|covid-19|pandemic|massacre|bombings?|crashes|crash|derailment|murder|trial|scandal|census|demographics|economy of|politics of|history of the|list of|timeline of|coat of arms|flag of|mayor of|governor of|archdiocese|diocese|police|prison|jail|hospital|medical college|university of|institute of technology|high school|secondary school|railway accident|airlines flight|terrorist|attacks?|riots?|earthquakes?|cyclones?|floods?|explosions?|disasters?|famine|championship|tournament|season|football club|cricket team|f\.c\.|municipality|tehsil|taluk|lok sabha|vidhan sabha|assembly|ward no|subdivision|postal code|zip code|area code|radio station|newspaper|television|film|movie|album|song|novel|episode|metro station|bus stand|expressway)\b/i;

const NON_TRAVEL_DESC_RE =
  /\b(wikimedia disambiguation|electoral constituency|politician|cricketer|actor|actress|singer|film director|footballer|businessman|businesswoman|indian film|american film|british film|japanese film|television series|studio album|video game|newspaper published|airline accident|administrative division of india|human settlement.*census|subdistrict|community development block|terrorist attack|bombing)\b/i;

// Open-licensed catalog store (Wikipedia + OpenStreetMap + Wikimedia Commons ONLY — never persists Google Maps Content)
const openCatalog = new Map<string, GlobalDestination>();
const openDedupKey = new Map<string, string>(); // `${source}:${source_place_id}` -> id
const openRelationships = new Map<string, NearbyRelation[]>();
const queryResultCache = new Map<
  string,
  { ids: string[]; anchor?: { name: string; lat: number; lng: number; countryCode: string; countryName: string; stateName: string }; providersUsed: string[]; expiresAt: number }
>();
const commonsPhotoCache = new Map<string, { images: DestinationImageRecord[]; expiresAt: number }>();

// Ephemeral session-only dedup map for Google Places API (New) — NEVER written to disk (ToS compliant)
const googleSessionPlaces = new Map<string, { item: GlobalDestination; expiresAt: number }>();
const googleSessionQueries = new Map<
  string,
  { items: GlobalDestination[]; nextPageToken?: string; expiresAt: number }
>();
const GOOGLE_SESSION_TTL_MS = 15 * 60 * 1000;
const OPEN_QUERY_TTL_MS = 30 * 60 * 1000;
const WIKIMEDIA_PHOTO_TTL_MS = 24 * 60 * 60 * 1000;

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let commonsSaveTimer: ReturnType<typeof setTimeout> | null = null;
let lastDiskLoaded = false;
let commonsCacheLoaded = false;
let wikimediaBlockedUntil = 0;
let googleQuotaBlockedUntil = 0;
let commonsQueueTail: Promise<void> = Promise.resolve();
let lastCommonsRequestAt = 0;

export function getGoogleMapsApiKey(): string {
  return (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
}

export function safeExternalUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeName(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function makeSafeId(prefix: string, raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110);
  return `${prefix}_${cleaned || 'item'}`;
}

export function isBadWikiImageUrl(url?: string | null, title?: string): boolean {
  if (!url || typeof url !== 'string') return true;
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    decoded = url;
  }
  const combined = `${decoded} ${title || ''}`.toLowerCase();
  if (/\.svg(\.png|\.jpe?g)?([?#]|$)/i.test(decoded)) return true;
  if (
    /\b(flag[-_ ]of|locator|location[-_ ]map|coat[-_ ]of[-_ ]arms|emblem[-_ ]of|seal[-_ ]of|blank[-_ ]map|relief[-_ ]map|district[-_ ]location|highlighting[-_ ]|dimos[-_ ]|montage|collage|wikimedia[-_ ]logo|commons[-_ ]logo|wikidata|ambox|stub|disambig|red[-_ ]pog|blue[-_ ]pog|special[-_ ]marker|city[-_ ]map|topo[-_ ]map)\b/i.test(
      combined
    )
  ) {
    return true;
  }
  if (/[._/-](map|flag|logo|icon|coat|emblem|seal|diagram|chart|graph|locator|montage|symbol)[._-]/i.test(combined)) {
    return true;
  }
  if (/(^|\/)(map[-_ ]of|flag[-_ ]of|location[-_ ]of)/i.test(decoded)) return true;
  return false;
}

function sanitizeImageRecordList(images: DestinationImageRecord[] | undefined): DestinationImageRecord[] {
  if (!Array.isArray(images)) return [];
  return images.filter(
    (img) =>
      img &&
      typeof img.image_url === 'string' &&
      img.image_url &&
      (img.image_source === 'google_places' || !isBadWikiImageUrl(img.image_url))
  );
}

function ensureOpenCatalogLoaded() {
  if (lastDiskLoaded) return;
  lastDiskLoaded = true;
  try {
    if (!fs.existsSync(OPEN_CATALOG_PATH)) return;
    const raw = fs.readFileSync(OPEN_CATALOG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as OpenCatalogDisk;
    if (parsed && parsed.places && typeof parsed.places === 'object') {
      for (const item of Object.values(parsed.places)) {
        if (item && item.id && item.source !== 'google_places') {
          const cleanImages = sanitizeImageRecordList(item.images);
          const validMain = item.image_url && !isBadWikiImageUrl(item.image_url) ? item.image_url : '';
          const nextImageUrl = validMain || cleanImages[0]?.image_url || '';
          const sanitized: GlobalDestination = {
            ...item,
            image_url: nextImageUrl,
            images: cleanImages,
            image_attribution: nextImageUrl ? item.image_attribution : 'Open geographic listing',
          };
          openCatalog.set(item.id, sanitized);
          openDedupKey.set(`${item.source}:${item.source_place_id}`, item.id);
        }
      }
    }
    if (parsed && parsed.relationships && typeof parsed.relationships === 'object') {
      for (const [k, list] of Object.entries(parsed.relationships)) {
        if (Array.isArray(list)) openRelationships.set(k, list);
      }
    }
  } catch {
    // Ignore corrupt local cache and rebuild lazily from open geo providers
  }
}

function ensureCommonsCacheLoaded() {
  if (commonsCacheLoaded) return;
  commonsCacheLoaded = true;
  try {
    if (!fs.existsSync(WIKIMEDIA_PHOTO_CACHE_PATH)) return;
    const raw = fs.readFileSync(WIKIMEDIA_PHOTO_CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, { images: DestinationImageRecord[]; expiresAt: number }>;
    const now = Date.now();
    if (parsed && typeof parsed === 'object') {
      for (const [k, entry] of Object.entries(parsed)) {
        if (entry && Array.isArray(entry.images) && entry.expiresAt > now) {
          const cleaned = sanitizeImageRecordList(entry.images);
          if (cleaned.length > 0) {
            commonsPhotoCache.set(k, { images: cleaned, expiresAt: entry.expiresAt });
          }
        }
      }
    }
  } catch {
    // Ignore corrupt Wikimedia cache
  }
}

function scheduleCommonsCacheSave() {
  if (commonsSaveTimer) return;
  commonsSaveTimer = setTimeout(() => {
    commonsSaveTimer = null;
    try {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      const now = Date.now();
      const entries = Array.from(commonsPhotoCache.entries())
        .filter(([, v]) => v.expiresAt > now && v.images.length > 0)
        .slice(-MAX_WIKIMEDIA_CACHE);
      fs.writeFileSync(WIKIMEDIA_PHOTO_CACHE_PATH, JSON.stringify(Object.fromEntries(entries)), 'utf8');
    } catch {
      // Ignore write failures
    }
  }, 1500);
}

function scheduleOpenCatalogSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      if (openCatalog.size > MAX_OPEN_PLACES) {
        const sorted = Array.from(openCatalog.values()).sort((a, b) =>
          b.updated_at.localeCompare(a.updated_at)
        );
        openCatalog.clear();
        openDedupKey.clear();
        for (const entry of sorted.slice(0, MAX_OPEN_PLACES)) {
          openCatalog.set(entry.id, entry);
          openDedupKey.set(`${entry.source}:${entry.source_place_id}`, entry.id);
        }
      }
      const payload: OpenCatalogDisk = {
        version: 1,
        places: Object.fromEntries(openCatalog.entries()),
        relationships: Object.fromEntries(openRelationships.entries()),
      };
      fs.writeFileSync(OPEN_CATALOG_PATH, JSON.stringify(payload), 'utf8');
    } catch {
      // Non-fatal in read-only filesystems
    }
  }, 1500);
}

function upsertOpenDestination(item: GlobalDestination): GlobalDestination {
  ensureOpenCatalogLoaded();
  if (item.source === 'google_places') {
    storeGoogleSessionPlace(item);
    return item;
  }
  const key = `${item.source}:${item.source_place_id}`;
  const existingId = openDedupKey.get(key);
  if (existingId && openCatalog.has(existingId)) {
    const prev = openCatalog.get(existingId)!;
    const merged: GlobalDestination = {
      ...prev,
      ...item,
      id: existingId,
      image_url: item.image_url || prev.image_url,
      image_attribution: item.image_url ? item.image_attribution : prev.image_attribution,
      images: item.images.length > 0 ? item.images : prev.images,
      description:
        item.description.length > prev.description.length ? item.description : prev.description,
      country_name: item.country_name !== 'Global' ? item.country_name : prev.country_name,
      country_code: item.country_code || prev.country_code,
      state_name: item.state_name || prev.state_name,
      city_name: item.city_name || prev.city_name,
      updated_at: new Date().toISOString(),
    };
    openCatalog.set(existingId, merged);
    scheduleOpenCatalogSave();
    return merged;
  }
  openCatalog.set(item.id, item);
  openDedupKey.set(key, item.id);
  scheduleOpenCatalogSave();
  return item;
}

function storeGoogleSessionPlace(item: GlobalDestination) {
  const now = Date.now();
  if (googleSessionPlaces.size > 250) {
    for (const [k, v] of googleSessionPlaces.entries()) {
      if (v.expiresAt < now) googleSessionPlaces.delete(k);
    }
  }
  googleSessionPlaces.set(item.id, { item, expiresAt: now + GOOGLE_SESSION_TTL_MS });
}

function recordRelationships(parentId: string, nearbyItems: GlobalDestination[], anchorLat: number, anchorLng: number) {
  if (parentId.startsWith('gp_')) return; // Do not persist Google Maps relationship graph
  const openOnly = nearbyItems.filter((n) => n.source !== 'google_places' && n.id !== parentId);
  if (openOnly.length === 0) return;
  const rels: NearbyRelation[] = openOnly.slice(0, 36).map((n) => ({
    parent_id: parentId,
    nearby_id: n.id,
    distance_km: haversineKm(anchorLat, anchorLng, n.latitude, n.longitude),
  }));
  openRelationships.set(parentId, rels);
  scheduleOpenCatalogSave();
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 7000
): Promise<{ ok: boolean; status: number; data: T | null; rateLimited?: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    const rateLimited =
      res.status === 429 || /too many requests/i.test(text);
    if (rateLimited && url.includes('wikimedia.org') || (rateLimited && url.includes('wikipedia.org'))) {
      wikimediaBlockedUntil = Date.now() + 20_000;
    }
    let parsed: T | null = null;
    try {
      parsed = text ? (JSON.parse(text) as T) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok || parsed === null) {
      return { ok: false, status: rateLimited ? 429 : res.status, data: parsed, rateLimited };
    }
    return { ok: true, status: res.status, data: parsed, rateLimited };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0, data: null };
  }
}

async function runSerializedCommons<T>(fn: () => Promise<T>): Promise<T> {
  const prev = commonsQueueTail;
  let release!: () => void;
  commonsQueueTail = new Promise<void>((res) => {
    release = res;
  });
  await prev;
  try {
    const elapsed = Date.now() - lastCommonsRequestAt;
    if (elapsed < 220) {
      await new Promise((r) => setTimeout(r, 220 - elapsed));
    }
    lastCommonsRequestAt = Date.now();
    return await fn();
  } finally {
    release();
  }
}

export async function searchWikimediaCommonsPhotos(
  query: string,
  limit = 4
): Promise<DestinationImageRecord[]> {
  const cleaned = query.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  ensureCommonsCacheLoaded();
  const cacheKey = `${cleaned.toLowerCase()}::${limit}`;
  const cached = commonsPhotoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.images;
  }
  if (Date.now() < wikimediaBlockedUntil) {
    return [];
  }

  return runSerializedCommons(async () => {
    const recheck = commonsPhotoCache.get(cacheKey);
    if (recheck && recheck.expiresAt > Date.now()) return recheck.images;
    if (Date.now() < wikimediaBlockedUntil) return [];

    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.searchParams.set('action', 'query');
    url.searchParams.set('format', 'json');
    url.searchParams.set('formatversion', '2');
    url.searchParams.set('generator', 'search');
    url.searchParams.set('gsrnamespace', '6');
    url.searchParams.set('gsrlimit', String(Math.min(12, Math.max(4, limit * 3))));
    url.searchParams.set('gsrsearch', `${cleaned} filetype:bitmap`);
    url.searchParams.set('prop', 'imageinfo');
    url.searchParams.set('iiprop', 'url|size|mime|extmetadata');
    url.searchParams.set('iiurlwidth', '960');

    const res = await fetchJsonWithTimeout<{
      query?: {
        pages?: Array<{
          index?: number;
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            width?: number;
            height?: number;
            mime?: string;
            descriptionurl?: string;
            extmetadata?: { Artist?: { value?: string }; LicenseShortName?: { value?: string } };
          }>;
        }>;
      };
    }>(url.toString(), { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } }, 5500);

    if (!res.ok || !res.data?.query?.pages) return [];

    const pages = [...res.data.query.pages].sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    const results: DestinationImageRecord[] = [];
    const seenUrls = new Set<string>();

    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      if (info.mime !== 'image/jpeg' && info.mime !== 'image/webp' && info.mime !== 'image/png') continue;
      const w = info.width ?? 0;
      const h = info.height ?? 0;
      if (w < 480 || h < 260) continue;
      if (h > 0 && (w / h < 0.6 || w / h > 2.8)) continue;

      const imgUrl = safeExternalUrl(info.thumburl || info.url);
      if (!imgUrl || seenUrls.has(imgUrl) || isBadWikiImageUrl(imgUrl, p.title)) continue;
      seenUrls.add(imgUrl);

      const rawArtist = (info.extmetadata?.Artist?.value || '').replace(/<[^>]*>/g, '').trim().slice(0, 60);
      const license = (info.extmetadata?.LicenseShortName?.value || 'CC license')
        .replace(/<[^>]*>/g, '')
        .trim()
        .slice(0, 32);

      results.push({
        image_url: imgUrl,
        image_source: 'wikimedia',
        attribution: rawArtist
          ? `${rawArtist} · ${license} (Wikimedia Commons)`
          : `Wikimedia Commons (${license})`,
        attribution_uri: safeExternalUrl(info.descriptionurl) ?? undefined,
      });
      if (results.length >= limit) break;
    }

    if (results.length > 0) {
      if (commonsPhotoCache.size > MAX_WIKIMEDIA_CACHE) {
        const firstKey = commonsPhotoCache.keys().next().value;
        if (firstKey) commonsPhotoCache.delete(firstKey);
      }
      commonsPhotoCache.set(cacheKey, {
        images: results,
        expiresAt: Date.now() + WIKIMEDIA_PHOTO_TTL_MS,
      });
      scheduleCommonsCacheSave();
    }
    return results;
  });
}

async function resolveCommonsFileThumb(fileTitleOrName: string): Promise<DestinationImageRecord | null> {
  const cleaned = fileTitleOrName.trim();
  if (!cleaned) return null;
  const title = cleaned.startsWith('File:') ? cleaned : `File:${cleaned}`;
  if (isBadWikiImageUrl(title, title)) return null;
  ensureCommonsCacheLoaded();
  const cacheKey = `file:${title.toLowerCase()}`;
  const cached = commonsPhotoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.images[0] ?? null;
  }
  if (Date.now() < wikimediaBlockedUntil) return null;

  return runSerializedCommons(async () => {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.searchParams.set('action', 'query');
    url.searchParams.set('format', 'json');
    url.searchParams.set('formatversion', '2');
    url.searchParams.set('titles', title);
    url.searchParams.set('prop', 'imageinfo');
    url.searchParams.set('iiprop', 'url|size|mime|extmetadata');
    url.searchParams.set('iiurlwidth', '960');
    const res = await fetchJsonWithTimeout<{
      query?: {
        pages?: Array<{
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            mime?: string;
            descriptionurl?: string;
            extmetadata?: { Artist?: { value?: string }; LicenseShortName?: { value?: string } };
          }>;
        }>;
      };
    }>(url.toString(), { headers: { 'User-Agent': USER_AGENT } }, 4500);
    const info = res.data?.query?.pages?.[0]?.imageinfo?.[0];
    if (!info || (info.mime !== 'image/jpeg' && info.mime !== 'image/webp' && info.mime !== 'image/png')) {
      return null;
    }
    const imgUrl = safeExternalUrl(info.thumburl || info.url);
    if (!imgUrl || isBadWikiImageUrl(imgUrl, title)) return null;
    const rawArtist = (info.extmetadata?.Artist?.value || '').replace(/<[^>]*>/g, '').trim().slice(0, 60);
    const license = (info.extmetadata?.LicenseShortName?.value || 'CC license').replace(/<[^>]*>/g, '').trim().slice(0, 32);
    const rec: DestinationImageRecord = {
      image_url: imgUrl,
      image_source: 'wikimedia',
      attribution: rawArtist ? `${rawArtist} · ${license} (Wikimedia Commons)` : `Wikimedia Commons (${license})`,
      attribution_uri: safeExternalUrl(info.descriptionurl) ?? undefined,
    };
    commonsPhotoCache.set(cacheKey, { images: [rec], expiresAt: Date.now() + WIKIMEDIA_PHOTO_TTL_MS });
    scheduleCommonsCacheSave();
    return rec;
  });
}

function deriveTravelStyles(categoryIds: string[]): string[] {
  const styles = new Set<string>();
  for (const id of categoryIds) {
    const cat = CATEGORY_BY_ID[id];
    if (cat) {
      cat.travel_styles.forEach((s) => styles.add(s));
    }
  }
  return Array.from(styles);
}

function estimateVisitMeta(
  name: string,
  categoryIds: string[],
  isMacroPlace: boolean,
  countryDailyUsd: number,
  inrRate: number,
  priceLevel?: string
): {
  duration: string;
  suggestedDays: number;
  entryFeeUsd: number | null;
  entryFeeNote: string;
  dailyUsd: number;
  dailyInr: number;
} {
  let mult = 1.0;
  if (priceLevel === 'PRICE_LEVEL_INEXPENSIVE') mult = 0.72;
  else if (priceLevel === 'PRICE_LEVEL_EXPENSIVE') mult = 1.48;
  else if (priceLevel === 'PRICE_LEVEL_VERY_EXPENSIVE') mult = 2.2;

  const isLowCost = countryDailyUsd <= 65;
  const hasNatureFree = categoryIds.some((c) =>
    ['beaches-coastal', 'mountains-hill-stations', 'lakes-rivers', 'villages-rural-tourism', 'photography-locations'].includes(c)
  );
  const hasTicketed = categoryIds.some((c) =>
    ['historical-monuments', 'museums-cultural', 'gardens-botanical-parks', 'wildlife-birdwatching', 'family-attractions', 'forests-nature-parks'].includes(c)
  );

  const dailyUsd = Math.round(countryDailyUsd * mult);
  const dailyInr = Math.round((dailyUsd * inrRate) / 50) * 50;

  if (isMacroPlace) {
    const suggestedDays = /switzerland|kashmir|meghalaya|rajasthan|kerala|bali|japan|italy|france|new york/i.test(name)
      ? 5
      : 3;
    return {
      duration: `${suggestedDays} days`,
      suggestedDays,
      entryFeeUsd: null,
      entryFeeNote: 'Destination area — individual site admissions vary',
      dailyUsd,
      dailyInr,
    };
  }

  if (hasTicketed) {
    const fee = isLowCost ? 3 : 16;
    return {
      duration: categoryIds.includes('wildlife-birdwatching') || categoryIds.includes('forests-nature-parks')
        ? 'Half day'
        : '2–3 hours',
      suggestedDays: 1,
      entryFeeUsd: fee,
      entryFeeNote: `Est. ~$${fee} indicative admission · verify official fee locally`,
      dailyUsd,
      dailyInr,
    };
  }

  if (hasNatureFree) {
    return {
      duration: '1–3 hours',
      suggestedDays: 1,
      entryFeeUsd: 0,
      entryFeeNote: 'Typically free or nominal local parking/conservation fee',
      dailyUsd,
      dailyInr,
    };
  }

  return {
    duration: '1–2 hours',
    suggestedDays: 1,
    entryFeeUsd: null,
    entryFeeNote: 'Check locally for guided tour or entry charges',
    dailyUsd,
    dailyInr,
  };
}

function getFallbackCountryContext(
  countryCode?: string,
  countryName?: string,
  stateName?: string,
  cityName?: string
) {
  const matched = getCountryByCodeOrName(countryCode, countryName);
  const st = stateName
    ? STATES.find(
        (s) =>
          s.state_name.toLowerCase() === stateName.toLowerCase() &&
          (!matched || s.country_code === matched.country_code)
      )
    : undefined;
  return {
    country_id: matched?.id ?? (countryCode ? countryCode.toLowerCase() : 'global'),
    country_name: matched?.country_name ?? countryName ?? 'Global',
    country_code: matched?.country_code ?? (countryCode ? countryCode.toUpperCase() : ''),
    continent: matched?.continent ?? 'Other',
    region_name: st?.region_name ?? matched?.continent ?? 'Global',
    state_id: st?.id ?? (stateName ? makeSafeId('st', stateName) : ''),
    state_name: st?.state_name ?? stateName ?? '',
    city_name: cityName ?? '',
    currency_code: matched?.currency_code ?? 'USD',
    base_daily_usd: matched?.base_daily_usd ?? 98,
    best_season: matched?.best_season ?? null,
  };
}

// =========================================================================
// Google Places API (New) — Server-side Proxy (never exposes secret key)
// Docs: https://developers.google.com/maps/documentation/places/web-service?utm_campaign=gmp_mcp_codeassist_v1_aistudio
// =========================================================================

interface GooglePlaceAddressComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GooglePlacePhoto {
  name?: string;
  widthPx?: number;
  heightPx?: number;
  authorAttributions?: Array<{ displayName?: string; uri?: string }>;
}

interface GooglePlaceRaw {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  addressComponents?: GooglePlaceAddressComponent[];
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  editorialSummary?: { text?: string };
  googleMapsUri?: string;
  websiteUri?: string;
  photos?: GooglePlacePhoto[];
}

const GOOGLE_PLACE_FIELDS = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.location',
  'places.types',
  'places.primaryType',
  'places.primaryTypeDisplayName',
  'places.addressComponents',
  'places.rating',
  'places.userRatingCount',
  'places.priceLevel',
  'places.editorialSummary',
  'places.googleMapsUri',
  'places.websiteUri',
  'places.photos',
  'nextPageToken',
].join(',');

const GOOGLE_SINGLE_PLACE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'shortFormattedAddress',
  'location',
  'types',
  'primaryType',
  'primaryTypeDisplayName',
  'addressComponents',
  'rating',
  'userRatingCount',
  'priceLevel',
  'editorialSummary',
  'googleMapsUri',
  'websiteUri',
  'photos',
].join(',');

function mapGooglePlace(
  raw: GooglePlaceRaw,
  inrRate: number,
  anchor?: { lat: number; lng: number }
): GlobalDestination | null {
  if (!raw.id || !raw.displayName?.text || !raw.location) return null;
  const lat = Number(raw.location.latitude);
  const lng = Number(raw.location.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const comps = raw.addressComponents || [];
  const getComp = (type: string) => comps.find((c) => c.types?.includes(type));
  const countryComp = getComp('country');
  const stateComp = getComp('administrative_area_level_1');
  const cityComp = getComp('locality') || getComp('administrative_area_level_2');

  const ctx = getFallbackCountryContext(
    countryComp?.shortText,
    countryComp?.longText,
    stateComp?.longText,
    cityComp?.longText
  );

  const types = raw.types || [];
  const reviewCount = typeof raw.userRatingCount === 'number' ? raw.userRatingCount : null;
  const rating = typeof raw.rating === 'number' ? Math.round(raw.rating * 10) / 10 : null;
  const isMacro = types.some((t) =>
    ['locality', 'administrative_area_level_1', 'country', 'colloquial_area', 'natural_feature', 'island'].includes(t)
  );
  const isHiddenGem =
    !isMacro &&
    rating !== null &&
    rating >= 4.2 &&
    reviewCount !== null &&
    reviewCount >= 12 &&
    reviewCount <= 650 &&
    !types.includes('lodging');

  const categoryIds = classifyCategories({
    name: raw.displayName.text,
    description: `${raw.primaryTypeDisplayName?.text || ''} ${raw.editorialSummary?.text || ''}`,
    googleTypes: types,
    isHiddenGem,
  });

  const images: DestinationImageRecord[] = (raw.photos || [])
    .filter((p): p is GooglePlacePhoto & { name: string } => Boolean(p.name && PHOTO_NAME_REGEX.test(p.name)))
    .slice(0, 6)
    .map((p) => {
      const attr = p.authorAttributions?.[0];
      return {
        image_url: `/api/places/photo?name=${encodeURIComponent(p.name)}&maxWidthPx=960`,
        image_source: 'google_places' as const,
        attribution: attr?.displayName ? `Photo by ${attr.displayName} via Google Maps` : 'Google Maps contributor',
        attribution_uri: safeExternalUrl(attr?.uri) ?? undefined,
      };
    });

  const visit = estimateVisitMeta(
    raw.displayName.text,
    categoryIds,
    isMacro,
    ctx.base_daily_usd,
    inrRate,
    raw.priceLevel
  );

  let placeKind: GlobalDestination['place_kind'] = isMacro ? 'destination' : 'attraction';
  if (types.some((t) => ['lodging', 'hotel', 'resort_hotel', 'guest_house', 'bed_and_breakfast'].includes(t))) {
    placeKind = 'hotel';
  } else if (types.some((t) => ['restaurant', 'cafe', 'bakery', 'meal_takeaway'].includes(t))) {
    placeKind = 'restaurant';
  } else if (isHiddenGem) {
    placeKind = 'hidden_gem';
  }

  const description =
    raw.editorialSummary?.text?.trim() ||
    [
      raw.primaryTypeDisplayName?.text,
      raw.shortFormattedAddress || raw.formattedAddress,
    ]
      .filter(Boolean)
      .join(' · ') ||
    `Travel location in ${ctx.city_name || ctx.state_name || ctx.country_name}.`;

  const primaryId = categoryIds[0] || 'city-sightseeing';
  const item: GlobalDestination = {
    id: makeSafeId('gp', raw.id),
    destination_name: raw.displayName.text.trim(),
    country_id: ctx.country_id,
    country_name: ctx.country_name,
    country_code: ctx.country_code,
    continent: ctx.continent,
    region_name: ctx.region_name,
    state_id: ctx.state_id,
    state_name: ctx.state_name,
    city_id: ctx.city_name ? makeSafeId('ct', ctx.city_name) : '',
    city_name: ctx.city_name || (isMacro ? raw.displayName.text.trim() : ''),
    category_id: primaryId,
    category_name: CATEGORY_BY_ID[primaryId]?.category_name ?? 'City sightseeing',
    category_ids: categoryIds,
    category_names: categoryIds.map((c) => CATEGORY_BY_ID[c]?.category_name ?? c),
    description,
    latitude: lat,
    longitude: lng,
    image_url: images[0]?.image_url ?? '',
    image_source: images[0]?.image_source ?? 'google_places',
    image_attribution: images[0]?.attribution ?? 'Google Maps',
    image_attribution_uri: images[0]?.attribution_uri,
    images,
    estimated_visit_duration: visit.duration,
    estimated_entry_fee_usd: visit.entryFeeUsd,
    entry_fee_note: visit.entryFeeNote,
    average_daily_budget_usd: visit.dailyUsd,
    average_daily_budget_inr: visit.dailyInr,
    currency_code: ctx.currency_code,
    best_season: ctx.best_season,
    suggested_days: visit.suggestedDays,
    rating,
    review_count: reviewCount,
    popularity_score: reviewCount ? Math.round(Math.log10(reviewCount + 1) * 24 + (rating ?? 4) * 8) : 45,
    is_hidden_gem: isHiddenGem,
    hidden_gem_basis: isHiddenGem
      ? `Well-rated (${rating}★) with moderate public review volume (${reviewCount} reviews) via Google Places.`
      : null,
    travel_styles: deriveTravelStyles(categoryIds),
    place_kind: placeKind,
    distance_km: anchor ? haversineKm(anchor.lat, anchor.lng, lat, lng) : null,
    address: raw.formattedAddress || raw.shortFormattedAddress || null,
    google_maps_uri: safeExternalUrl(raw.googleMapsUri),
    wikipedia_url: null,
    website_url: safeExternalUrl(raw.websiteUri),
    source: 'google_places',
    source_place_id: raw.id,
    verified_status: 'live_google',
    updated_at: new Date().toISOString(),
  };

  storeGoogleSessionPlace(item);
  return item;
}

function isGoogleQuotaPayload(status: number, data: unknown): boolean {
  if (status === 429) return true;
  if (data && typeof data === 'object' && 'error' in data) {
    const err = (data as { error?: { status?: string } }).error;
    if (err?.status === 'RESOURCE_EXHAUSTED') return true;
  }
  return false;
}

async function googleTextSearch(params: {
  textQuery: string;
  regionCode?: string;
  includedType?: string;
  pageSize?: number;
  pageToken?: string;
  inrRate: number;
}): Promise<{
  items: GlobalDestination[];
  nextPageToken?: string;
  quotaExceeded: boolean;
  errorStatus?: number;
}> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return { items: [], quotaExceeded: false };

  const cacheKey = JSON.stringify({
    q: params.textQuery.toLowerCase(),
    r: params.regionCode || '',
    t: params.includedType || '',
    p: params.pageToken || '',
  });
  const cached = googleSessionQueries.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { items: cached.items, nextPageToken: cached.nextPageToken, quotaExceeded: false };
  }

  const body: Record<string, unknown> = {
    textQuery: params.textQuery,
    pageSize: Math.min(20, Math.max(1, params.pageSize ?? 20)),
    languageCode: 'en',
  };
  if (params.regionCode && /^[A-Z]{2}$/.test(params.regionCode)) {
    body.regionCode = params.regionCode;
  }
  if (params.includedType) {
    body.includedType = params.includedType;
  }
  if (params.pageToken) {
    body.pageToken = params.pageToken;
  }

  const res = await fetchJsonWithTimeout<{ places?: GooglePlaceRaw[]; nextPageToken?: string; error?: { status?: string } }>(
    'https://places.googleapis.com/v1/places:searchText',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GOOGLE_PLACE_FIELDS,
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
      body: JSON.stringify(body),
    },
    7000
  );

  if (!res.ok) {
    // Halt immediately without retrying 429/403/400 per Places API New guardrails
    return {
      items: [],
      quotaExceeded: isGoogleQuotaPayload(res.status, res.data),
      errorStatus: res.status,
    };
  }

  const mapped = (res.data?.places || [])
    .map((p) => mapGooglePlace(p, params.inrRate))
    .filter((p): p is GlobalDestination => p !== null);

  if (googleSessionQueries.size > 80) {
    googleSessionQueries.clear();
  }
  googleSessionQueries.set(cacheKey, {
    items: mapped,
    nextPageToken: res.data?.nextPageToken,
    expiresAt: Date.now() + GOOGLE_SESSION_TTL_MS,
  });

  return { items: mapped, nextPageToken: res.data?.nextPageToken, quotaExceeded: false };
}

async function googleNearbySearch(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  includedTypes: string[];
  rankPreference: 'POPULARITY' | 'DISTANCE';
  inrRate: number;
}): Promise<{ items: GlobalDestination[]; quotaExceeded: boolean; errorStatus?: number }> {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) return { items: [], quotaExceeded: false };

  const radiusMeters = Math.max(500, Math.min(50000, Math.round(params.radiusKm * 1000)));
  const cacheKey = `nb:${params.lat.toFixed(3)},${params.lng.toFixed(3)}:${radiusMeters}:${params.includedTypes.join(',')}:${params.rankPreference}`;
  const cached = googleSessionQueries.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { items: cached.items, quotaExceeded: false };
  }

  const res = await fetchJsonWithTimeout<{ places?: GooglePlaceRaw[]; error?: { status?: string } }>(
    'https://places.googleapis.com/v1/places:searchNearby',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GOOGLE_PLACE_FIELDS.replace(',nextPageToken', ''),
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
      body: JSON.stringify({
        includedTypes: params.includedTypes.slice(0, 10),
        maxResultCount: 20,
        rankPreference: params.rankPreference,
        languageCode: 'en',
        locationRestriction: {
          circle: {
            center: { latitude: params.lat, longitude: params.lng },
            radius: radiusMeters,
          },
        },
      }),
    },
    7000
  );

  if (!res.ok) {
    return {
      items: [],
      quotaExceeded: isGoogleQuotaPayload(res.status, res.data),
      errorStatus: res.status,
    };
  }

  const items = (res.data?.places || [])
    .map((p) => mapGooglePlace(p, params.inrRate, { lat: params.lat, lng: params.lng }))
    .filter((p): p is GlobalDestination => p !== null);

  googleSessionQueries.set(cacheKey, { items, expiresAt: Date.now() + GOOGLE_SESSION_TTL_MS });
  return { items, quotaExceeded: false };
}

export async function resolveGooglePhotoUri(
  photoName: string,
  maxWidthPx: number
): Promise<{ photoUri?: string; quotaExceeded: boolean; status: number }> {
  if (!PHOTO_NAME_REGEX.test(photoName)) {
    return { quotaExceeded: false, status: 400 };
  }
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return { quotaExceeded: false, status: 503 };
  }
  const clampedWidth = Math.max(120, Math.min(1600, Math.round(maxWidthPx || 800)));
  const url = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${clampedWidth}&skipHttpRedirect=true`;
  const res = await fetchJsonWithTimeout<{ photoUri?: string; error?: { status?: string } }>(
    url,
    {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
      },
    },
    6000
  );
  if (!res.ok) {
    return { quotaExceeded: isGoogleQuotaPayload(res.status, res.data), status: res.status || 502 };
  }
  const safeUri = safeExternalUrl(res.data?.photoUri);
  return { photoUri: safeUri ?? undefined, quotaExceeded: false, status: safeUri ? 200 : 404 };
}

// =========================================================================
// Open Geographic Discovery (OpenStreetMap Nominatim + Overpass + Wikipedia)
// Attribution: © OpenStreetMap contributors (ODbL) · Wikipedia / Wikimedia Commons (CC BY-SA)
// =========================================================================

interface NominatimItem {
  place_id: number;
  osm_type?: string;
  osm_id?: number;
  lat: string;
  lon: string;
  class?: string;
  type?: string;
  name?: string;
  display_name: string;
  importance?: number;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    hamlet?: string;
    county?: string;
    state_district?: string;
    state?: string;
    region?: string;
    country?: string;
    country_code?: string;
  };
}

interface WikiPageRaw {
  pageid: number;
  title: string;
  description?: string;
  extract?: string;
  fullurl?: string;
  thumbnail?: { source?: string; width?: number; height?: number };
  coordinates?: Array<{ lat: number; lon: number; country?: string; region?: string }>;
  pageviews?: Record<string, number | null>;
  index?: number;
}

export async function geocodeLocation(query: string, countryCode?: string): Promise<{
  name: string;
  lat: number;
  lng: number;
  countryCode: string;
  countryName: string;
  stateName: string;
  osmType?: string;
  isMacro: boolean;
} | null> {
  const cleaned = query.trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // Check canonical travel destination aliases for clean global matching
  if (lower === 'kashmir' || lower === 'jammu and kashmir' || lower === 'jammu & kashmir') {
    return {
      name: 'Kashmir',
      lat: 34.0837,
      lng: 74.7973,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Jammu and Kashmir',
      isMacro: true,
    };
  }
  if (lower === 'meghalaya') {
    return {
      name: 'Meghalaya',
      lat: 25.467,
      lng: 91.3662,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Meghalaya',
      isMacro: true,
    };
  }
  if (lower === 'goa') {
    return {
      name: 'Goa',
      lat: 15.4909,
      lng: 73.8278,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Goa',
      isMacro: true,
    };
  }
  if (lower === 'bali') {
    return {
      name: 'Bali',
      lat: -8.4095,
      lng: 115.1889,
      countryCode: 'ID',
      countryName: 'Indonesia',
      stateName: 'Bali',
      isMacro: true,
    };
  }
  if (lower === 'switzerland') {
    return {
      name: 'Switzerland',
      lat: 46.8182,
      lng: 8.2275,
      countryCode: 'CH',
      countryName: 'Switzerland',
      stateName: '',
      isMacro: true,
    };
  }
  if (lower === 'white town, pondicherry' || lower === 'white town pondicherry' || lower === 'white town') {
    return {
      name: 'White Town, Pondicherry',
      lat: 11.9341,
      lng: 79.8306,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Puducherry',
      isMacro: false,
    };
  }
  if (lower === 'pondicherry' || lower === 'puducherry') {
    return {
      name: 'Pondicherry',
      lat: 11.9341,
      lng: 79.8306,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Puducherry',
      isMacro: true,
    };
  }
  if (lower === 'kolli hills' || lower === 'kollihills') {
    return {
      name: 'Kolli Hills',
      lat: 11.2485,
      lng: 78.3387,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Tamil Nadu',
      isMacro: true,
    };
  }
  if (lower === 'hogenakkal' || lower === 'hogenakkal falls') {
    return {
      name: 'Hogenakkal Falls',
      lat: 12.1182,
      lng: 77.7779,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Tamil Nadu',
      isMacro: false,
    };
  }
  if (lower === 'madurai') {
    return {
      name: 'Madurai',
      lat: 9.9252,
      lng: 78.1198,
      countryCode: 'IN',
      countryName: 'India',
      stateName: 'Tamil Nadu',
      isMacro: true,
    };
  }

  // Fast match in reference cities for exact matches
  const cityHit = CITIES.find(
    (c) =>
      c.city_name.toLowerCase() === lower &&
      (!countryCode || c.country_code === countryCode.toUpperCase())
  );
  if (cityHit) {
    return {
      name: cityHit.city_name,
      lat: cityHit.latitude,
      lng: cityHit.longitude,
      countryCode: cityHit.country_code,
      countryName: cityHit.country_name,
      stateName: cityHit.state_name,
      isMacro: true,
    };
  }

  const countryHit = COUNTRIES.find((c) => c.country_name.toLowerCase() === lower);
  if (countryHit) {
    return {
      name: countryHit.country_name,
      lat: countryHit.hub_lat,
      lng: countryHit.hub_lng,
      countryCode: countryHit.country_code,
      countryName: countryHit.country_name,
      stateName: '',
      isMacro: true,
    };
  }

  // Live OpenStreetMap Nominatim lookup (worldwide, unlimited locations)
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', cleaned);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('accept-language', 'en');
  url.searchParams.set('limit', '5');
  if (countryCode && /^[A-Za-z]{2}$/.test(countryCode)) {
    url.searchParams.set('countrycodes', countryCode.toLowerCase());
  }

  const res = await fetchJsonWithTimeout<NominatimItem[]>(
    url.toString(),
    { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } },
    6500
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) {
    return null;
  }

  const best = res.data[0];
  const lat = Number(best.lat);
  const lng = Number(best.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const cc = (best.address?.country_code || countryCode || '').toUpperCase();
  const stateName = best.address?.state || best.address?.region || best.address?.county || '';
  const name =
    best.name ||
    best.address?.city ||
    best.address?.town ||
    best.address?.village ||
    best.display_name.split(',')[0].trim();

  const isMacro =
    best.class === 'boundary' ||
    (best.class === 'place' && ['country', 'state', 'region', 'county', 'city', 'town', 'island', 'archipelago'].includes(best.type || ''));

  return {
    name,
    lat,
    lng,
    countryCode: cc,
    countryName: best.address?.country || getCountryByCodeOrName(cc)?.country_name || 'Global',
    stateName,
    osmType: best.type,
    isMacro,
  };
}

function sumPageviews(pv?: Record<string, number | null>): number {
  if (!pv || typeof pv !== 'object') return 0;
  let total = 0;
  for (const val of Object.values(pv)) {
    if (typeof val === 'number' && Number.isFinite(val)) total += val;
  }
  return total;
}

function isTravelRelevantWikiPage(page: WikiPageRaw): boolean {
  if (!page.title || !page.coordinates || page.coordinates.length === 0) return false;
  if (NON_TRAVEL_TITLE_RE.test(page.title)) return false;
  if (page.description && NON_TRAVEL_DESC_RE.test(page.description)) return false;
  if (page.title.includes(':')) return false;
  return true;
}

function mapWikiPage(
  page: WikiPageRaw,
  inrRate: number,
  fallback: { countryCode?: string; countryName?: string; stateName?: string; cityName?: string; lat?: number; lng?: number },
  medianViews: number,
  maxDistanceFilterKm?: number
): GlobalDestination | null {
  if (!isTravelRelevantWikiPage(page)) return null;
  const coord = page.coordinates![0];
  const lat = Number(coord.lat);
  const lng = Number(coord.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const dist =
    typeof fallback.lat === 'number' && typeof fallback.lng === 'number'
      ? haversineKm(fallback.lat, fallback.lng, lat, lng)
      : null;

  if (maxDistanceFilterKm !== undefined && dist !== null && dist > maxDistanceFilterKm) {
    return null;
  }

  const ccFromWiki = coord.country && /^[A-Z]{2}$/i.test(coord.country) ? coord.country.toUpperCase() : undefined;
  const effectiveCc = ccFromWiki || fallback.countryCode;
  const ctx = getFallbackCountryContext(
    effectiveCc,
    effectiveCc === fallback.countryCode ? fallback.countryName : undefined,
    effectiveCc === fallback.countryCode ? fallback.stateName : undefined,
    effectiveCc === fallback.countryCode ? fallback.cityName : undefined
  );

  const views14d = sumPageviews(page.pageviews);
  const desc = (page.description || '').trim();
  const extract = (page.extract || '').trim();
  const cleanTitle = page.title.replace(/\s*\([^)]+\)\s*$/, '').trim() || page.title;
  const isMacro = /\b(city|capital|town|municipality|state|union territory|country|hill station|island|province|prefecture|region|valley)\b/i.test(desc);

  const baseCats = classifyCategories({
    name: page.title,
    description: `${desc} ${extract.slice(0, 260)}`,
  });

  const gemFriendly = baseCats.some((c) => CATEGORY_BY_ID[c]?.hidden_gem_friendly);
  const threshold = Math.max(180, Math.min(3500, Math.round(medianViews * 0.65)));
  const isHiddenGem = !isMacro && gemFriendly && views14d > 0 && views14d <= threshold;
  const categoryIds = isHiddenGem && !baseCats.includes('hidden-gems')
    ? [...baseCats.slice(0, 4), 'hidden-gems']
    : baseCats;

  const rawThumb = safeExternalUrl(page.thumbnail?.source) ?? '';
  const thumbUrl = rawThumb && !isBadWikiImageUrl(rawThumb, page.title) ? rawThumb : '';
  const wikiUrl = safeExternalUrl(page.fullurl) ?? `https://en.wikipedia.org/?curid=${page.pageid}`;
  const images: DestinationImageRecord[] = thumbUrl
    ? [
        {
          image_url: thumbUrl,
          image_source: 'wikimedia',
          attribution: 'Image via Wikipedia / Wikimedia Commons',
          attribution_uri: wikiUrl,
        },
      ]
    : [];

  const visit = estimateVisitMeta(
    cleanTitle,
    categoryIds,
    isMacro,
    ctx.base_daily_usd,
    inrRate
  );

  const cityHint = CITIES.find(
    (c) => normalizeName(c.city_name) === normalizeName(cleanTitle) && (!ctx.country_code || c.country_code === ctx.country_code)
  );

  const primaryId = categoryIds[0] || 'city-sightseeing';
  const summary =
    extract ||
    (desc
      ? `${desc.charAt(0).toUpperCase()}${desc.slice(1)} located in ${[ctx.city_name, ctx.state_name, ctx.country_name].filter(Boolean).join(', ')}.`
      : `Point of interest in ${[ctx.city_name, ctx.state_name, ctx.country_name].filter(Boolean).join(', ')}.`);

  const item: GlobalDestination = {
    id: `wp_${page.pageid}`,
    destination_name: cleanTitle,
    country_id: ctx.country_id,
    country_name: ctx.country_name,
    country_code: ctx.country_code,
    continent: ctx.continent,
    region_name: ctx.region_name,
    state_id: ctx.state_id,
    state_name: ctx.state_name,
    city_id: cityHint?.id ?? (ctx.city_name ? makeSafeId('ct', ctx.city_name) : ''),
    city_name: isMacro ? cleanTitle : ctx.city_name || cityHint?.city_name || '',
    category_id: primaryId,
    category_name: CATEGORY_BY_ID[primaryId]?.category_name ?? 'City sightseeing',
    category_ids: categoryIds,
    category_names: categoryIds.map((c) => CATEGORY_BY_ID[c]?.category_name ?? c),
    description: summary.length > 460 ? `${summary.slice(0, 457).trim()}...` : summary,
    latitude: lat,
    longitude: lng,
    image_url: thumbUrl,
    image_source: 'wikimedia',
    image_attribution: thumbUrl ? 'Wikipedia / Wikimedia Commons' : 'Open geographic listing',
    image_attribution_uri: wikiUrl,
    images,
    estimated_visit_duration: cityHint?.suggested_days ? `${cityHint.suggested_days} days` : visit.duration,
    estimated_entry_fee_usd: visit.entryFeeUsd,
    entry_fee_note: visit.entryFeeNote,
    average_daily_budget_usd: visit.dailyUsd,
    average_daily_budget_inr: visit.dailyInr,
    currency_code: ctx.currency_code,
    best_season: cityHint?.best_season ?? ctx.best_season,
    suggested_days: cityHint?.suggested_days ?? visit.suggestedDays,
    rating: null,
    review_count: null,
    popularity_score: views14d > 0 ? Math.min(100, Math.round(Math.log10(views14d + 10) * 18)) : 32,
    is_hidden_gem: isHiddenGem,
    hidden_gem_basis: isHiddenGem
      ? `Lower recent Wikipedia reader volume (${views14d.toLocaleString('en-US')} views / 14 days vs. nearby median ${medianViews.toLocaleString('en-US')}) in an offbeat-friendly category.`
      : null,
    travel_styles: deriveTravelStyles(categoryIds),
    place_kind: isMacro ? 'destination' : isHiddenGem ? 'hidden_gem' : 'attraction',
    distance_km: dist,
    address: [ctx.city_name, ctx.state_name, ctx.country_name].filter(Boolean).join(', ') || null,
    google_maps_uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`,
    wikipedia_url: wikiUrl,
    website_url: null,
    source: 'wikipedia',
    source_place_id: String(page.pageid),
    verified_status: 'open_geo',
    updated_at: new Date().toISOString(),
  };

  return upsertOpenDestination(item);
}

async function queryWikipediaPages(params: Record<string, string>): Promise<WikiPageRaw[]> {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('format', 'json');
  url.searchParams.set('formatversion', '2');
  url.searchParams.set('prop', 'coordinates|pageimages|extracts|description|info|pageviews');
  url.searchParams.set('piprop', 'thumbnail');
  url.searchParams.set('pithumbsize', '900');
  url.searchParams.set('exintro', '1');
  url.searchParams.set('explaintext', '1');
  url.searchParams.set('exsentences', '3');
  url.searchParams.set('inprop', 'url');
  url.searchParams.set('pvipdays', '14');
  url.searchParams.set('colimit', 'max');
  url.searchParams.set('pilimit', 'max');
  url.searchParams.set('exlimit', '20');
  url.searchParams.set('redirects', '1');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetchJsonWithTimeout<{ query?: { pages?: WikiPageRaw[] } }>(
    url.toString(),
    { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } },
    7000
  );
  if (!res.ok || !res.data?.query?.pages) return [];
  return res.data.query.pages;
}

function offsetCoord(lat: number, lng: number, northKm: number, eastKm: number) {
  const dLat = northKm / 111.32;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const dLng = eastKm / (111.32 * cosLat);
  return { lat: Math.max(-85, Math.min(85, lat + dLat)), lng: ((lng + dLng + 540) % 360) - 180 };
}

async function fetchOpenGeoAround(params: {
  anchorName: string;
  lat: number;
  lng: number;
  radiusKm: number;
  keyword?: string;
  countryCode?: string;
  countryName?: string;
  stateName?: string;
  cityName?: string;
  inrRate: number;
  isBroadRegion?: boolean;
}): Promise<GlobalDestination[]> {
  const tasks: Promise<WikiPageRaw[]>[] = [];
  const primaryRadius = Math.min(10000, Math.max(1500, Math.round(params.radiusKm * 1000)));

  tasks.push(
    queryWikipediaPages({
      generator: 'geosearch',
      ggscoord: `${params.lat.toFixed(4)}|${params.lng.toFixed(4)}`,
      ggsradius: String(primaryRadius),
      ggslimit: '28',
    })
  );

  // If searching broader than Wikipedia's 10 km single-circle cap, fan out ring probes + regional text search
  if (params.radiusKm >= 22) {
    const step = Math.min(params.radiusKm * 0.52, 42);
    const probes = [
      offsetCoord(params.lat, params.lng, step, 0),
      offsetCoord(params.lat, params.lng, -step, 0),
      offsetCoord(params.lat, params.lng, 0, step),
      offsetCoord(params.lat, params.lng, 0, -step),
    ];
    for (const pt of probes) {
      tasks.push(
        queryWikipediaPages({
          generator: 'geosearch',
          ggscoord: `${pt.lat.toFixed(4)}|${pt.lng.toFixed(4)}`,
          ggsradius: '10000',
          ggslimit: '14',
        })
      );
    }
  }

  const searchTerms = params.keyword
    ? `${params.anchorName} ${params.keyword}`
    : params.isBroadRegion
      ? `${params.anchorName} lake mountain waterfall temple palace valley town`
      : `${params.anchorName}`;

  tasks.push(
    queryWikipediaPages({
      generator: 'search',
      gsrsearch: searchTerms,
      gsrlimit: '20',
      gsrnamespace: '0',
    })
  );

  if (params.anchorName.includes(',') || params.keyword) {
    tasks.push(
      queryWikipediaPages({
        generator: 'search',
        gsrsearch: params.anchorName,
        gsrlimit: '10',
        gsrnamespace: '0',
      })
    );
  }

  // Exact title lookup for the anchor itself so the main city/region always heads results
  const altTitle =
    params.anchorName.toLowerCase() === 'pondicherry'
      ? 'Puducherry'
      : params.anchorName.toLowerCase().includes('white town')
        ? 'White Town, Pondicherry|Puducherry'
        : params.anchorName;
  tasks.push(
    queryWikipediaPages({
      titles: altTitle,
    })
  );

  const settled = await Promise.all(tasks);
  const uniqueRaw = new Map<number, WikiPageRaw>();
  for (const batch of settled) {
    for (const p of batch) {
      if (p.pageid && isTravelRelevantWikiPage(p)) {
        const existing = uniqueRaw.get(p.pageid);
        if (!existing || (!existing.thumbnail && p.thumbnail)) {
          uniqueRaw.set(p.pageid, p);
        }
      }
    }
  }

  const allViews = Array.from(uniqueRaw.values())
    .map((p) => sumPageviews(p.pageviews))
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  const medianViews = allViews.length > 0 ? allViews[Math.floor(allViews.length / 2)] : 800;

  const maxDist = params.isBroadRegion ? 480 : Math.max(params.radiusKm * 1.15, 35);
  const mapped: GlobalDestination[] = [];
  for (const p of uniqueRaw.values()) {
    const item = mapWikiPage(
      p,
      params.inrRate,
      {
        countryCode: params.countryCode,
        countryName: params.countryName,
        stateName: params.stateName,
        cityName: params.cityName || params.anchorName,
        lat: params.lat,
        lng: params.lng,
      },
      medianViews,
      maxDist
    );
    if (item) mapped.push(item);
  }

  return deduplicateDestinations(mapped);
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function fetchOverpassPlaces(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  kind: 'hotels' | 'restaurants' | 'hidden_gems' | 'attractions';
  countryCode?: string;
  countryName?: string;
  stateName?: string;
  cityName?: string;
  inrRate: number;
}): Promise<GlobalDestination[]> {
  const radiusM = Math.max(1000, Math.min(30000, Math.round(params.radiusKm * 1000)));
  const around = `around:${radiusM},${params.lat.toFixed(4)},${params.lng.toFixed(4)}`;

  let selector = '';
  if (params.kind === 'hotels') {
    selector = `node["tourism"~"^(hotel|guest_house|resort|hostel|chalet)$"]["name"](${around});`;
  } else if (params.kind === 'restaurants') {
    selector = `node["amenity"~"^(restaurant|cafe|bakery)$"]["name"](${around});`;
  } else if (params.kind === 'hidden_gems') {
    selector = [
      `node["waterway"="waterfall"]["name"](${around});`,
      `node["tourism"="viewpoint"]["name"](${around});`,
      `node["natural"~"^(spring|cave_entrance|beach|peak)$"]["name"](${around});`,
      `node["place"~"^(village|hamlet)$"]["name"](${around});`,
      `node["historic"~"^(ruins|monument|wayside_shrine)$"]["name"](${around});`,
    ].join('');
  } else {
    selector = [
      `node["tourism"~"^(attraction|museum|viewpoint|gallery|theme_park|zoo)$"]["name"](${around});`,
      `node["waterway"="waterfall"]["name"](${around});`,
      `node["historic"~"^(castle|fort|palace|monument|ruins)$"]["name"](${around});`,
    ].join('');
  }

  const ql = `[out:json][timeout:5];(${selector});out center 25;`;
  const res = await fetchJsonWithTimeout<{ elements?: OverpassElement[] }>(
    'https://overpass-api.de/api/interpreter',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': USER_AGENT,
      },
      body: `data=${encodeURIComponent(ql)}`,
    },
    5500
  );

  if (!res.ok || !Array.isArray(res.data?.elements)) return [];
  const ctx = getFallbackCountryContext(params.countryCode, params.countryName, params.stateName, params.cityName);

  const mapped: GlobalDestination[] = [];
  for (const el of res.data.elements) {
    const tags = el.tags || {};
    const name = (tags['name:en'] || tags.name || '').trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!name || lat === undefined || lng === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }

    const isHotel = params.kind === 'hotels';
    const isFood = params.kind === 'restaurants';
    const isGem = params.kind === 'hidden_gems';
    const osmTagLabel = tags.waterway || tags.tourism || tags.natural || tags.historic || tags.amenity || tags.place || 'place';

    const categoryIds = isFood
      ? ['local-food']
      : classifyCategories({
          name,
          description: `${osmTagLabel} ${tags.description || ''} ${tags.cuisine || ''}`,
          osmType: osmTagLabel,
          isHiddenGem: isGem,
        });

    const primaryId = categoryIds[0] || 'city-sightseeing';
    const visit = estimateVisitMeta(name, categoryIds, false, ctx.base_daily_usd, params.inrRate);
    const cuisineNote = tags.cuisine ? ` Serving ${tags.cuisine.replace(/;/g, ', ').replace(/_/g, ' ')}.` : '';
    const eleNote = tags.ele ? ` Elevation ~${tags.ele} m.` : '';
    const desc =
      tags.description ||
      `${osmTagLabel.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())} mapped by OpenStreetMap contributors near ${ctx.city_name || ctx.state_name || ctx.country_name}.${cuisineNote}${eleNote}`;

    const osmDirectImg =
      tags.image && !isBadWikiImageUrl(tags.image, name) ? safeExternalUrl(tags.image) : null;
    const osmImages: DestinationImageRecord[] = osmDirectImg
      ? [
          {
            image_url: osmDirectImg,
            image_source: 'openstreetmap',
            attribution: '© OpenStreetMap contributors (ODbL)',
          },
        ]
      : [];

    const item: GlobalDestination = {
      id: `osm_${el.type[0]}_${el.id}`,
      destination_name: name,
      country_id: ctx.country_id,
      country_name: ctx.country_name,
      country_code: ctx.country_code,
      continent: ctx.continent,
      region_name: ctx.region_name,
      state_id: ctx.state_id,
      state_name: ctx.state_name,
      city_id: ctx.city_name ? makeSafeId('ct', ctx.city_name) : '',
      city_name: ctx.city_name,
      category_id: primaryId,
      category_name: isHotel ? 'Accommodation stay' : CATEGORY_BY_ID[primaryId]?.category_name ?? 'City sightseeing',
      category_ids: categoryIds,
      category_names: categoryIds.map((c) => CATEGORY_BY_ID[c]?.category_name ?? c),
      description: desc,
      latitude: lat,
      longitude: lng,
      image_url: osmDirectImg ?? '',
      image_source: 'openstreetmap',
      image_attribution: '© OpenStreetMap contributors (ODbL)',
      image_attribution_uri: undefined,
      images: osmImages,
      estimated_visit_duration: isHotel ? 'Overnight stay' : isFood ? '1–1.5 hours' : visit.duration,
      estimated_entry_fee_usd: isHotel || isFood ? null : visit.entryFeeUsd,
      entry_fee_note: isHotel
        ? 'Check hotel site for current nightly room tariffs'
        : isFood
          ? 'Menu prices vary locally'
          : visit.entryFeeNote,
      average_daily_budget_usd: visit.dailyUsd,
      average_daily_budget_inr: visit.dailyInr,
      currency_code: ctx.currency_code,
      best_season: ctx.best_season,
      suggested_days: 1,
      rating: null,
      review_count: null,
      popularity_score: tags.wikipedia || tags.wikidata ? 55 : 28,
      is_hidden_gem: isGem,
      hidden_gem_basis: isGem
        ? `OpenStreetMap ${osmTagLabel.replace(/_/g, ' ')} record located ${haversineKm(params.lat, params.lng, lat, lng)} km from the hub without major tourist-hub tagging.`
        : null,
      travel_styles: deriveTravelStyles(categoryIds),
      place_kind: isHotel ? 'hotel' : isFood ? 'restaurant' : isGem ? 'hidden_gem' : 'attraction',
      distance_km: haversineKm(params.lat, params.lng, lat, lng),
      address:
        [tags['addr:street'], tags['addr:suburb'], tags['addr:city'] || ctx.city_name, ctx.country_name]
          .filter(Boolean)
          .join(', ') || null,
      google_maps_uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`,
      wikipedia_url: null,
      website_url: safeExternalUrl(tags.website),
      source: 'openstreetmap',
      source_place_id: `${el.type}/${el.id}`,
      verified_status: 'open_geo',
      updated_at: new Date().toISOString(),
    } as GlobalDestination;

    mapped.push(upsertOpenDestination(item));
  }

  return deduplicateDestinations(mapped);
}

function deduplicateDestinations(items: GlobalDestination[]): GlobalDestination[] {
  const seenKey = new Set<string>();
  const kept: GlobalDestination[] = [];

  for (const item of items) {
    const srcKey = `${item.source}:${item.source_place_id}`;
    if (seenKey.has(srcKey)) continue;
    const norm = normalizeName(item.destination_name);
    if (!norm) continue;

    const dupIndex = kept.findIndex((k) => {
      const kNorm = normalizeName(k.destination_name);
      if (kNorm !== norm) return false;
      return haversineKm(k.latitude, k.longitude, item.latitude, item.longitude) < 12;
    });

    if (dupIndex >= 0) {
      // Keep the richer entry (prefer one with image & longer description)
      const prev = kept[dupIndex];
      const prevScore = (prev.image_url ? 2 : 0) + (prev.description.length > 100 ? 1 : 0);
      const nextScore = (item.image_url ? 2 : 0) + (item.description.length > 100 ? 1 : 0);
      if (nextScore > prevScore) {
        kept[dupIndex] = item;
      }
      continue;
    }

    seenKey.add(srcKey);
    kept.push(item);
  }
  return kept;
}

// =========================================================================
// Featured Global Browse Showcase (lazily enriched from Wikipedia)
// =========================================================================

const HUB_WIKI_TITLE: Record<string, string> = {
  'city-ooty': 'Ooty',
  'city-manali': 'Manali, Himachal Pradesh',
  'city-srinagar': 'Srinagar',
  'city-jaipur': 'Jaipur',
  'city-shillong': 'Shillong',
  'city-panaji': 'Goa',
  'city-munnar': 'Munnar',
  'city-paris': 'Paris',
  'city-tokyo': 'Tokyo',
  'city-ubud': 'Bali',
  'city-interlaken': 'Interlaken',
  'city-nyc': 'New York City',
  'city-dubai': 'Dubai',
  'city-cusco': 'Cusco',
  'city-capetown': 'Cape Town',
  'city-hallstatt': 'Hallstatt',
  'city-santorini': 'Santorini',
  'city-kyoto': 'Kyoto',
  'city-leh': 'Leh',
  'city-darjeeling': 'Darjeeling',
  'city-portblair': 'Andaman and Nicobar Islands',
  'city-queenstown': 'Queenstown, New Zealand',
  'city-chefchaouen': 'Chefchaouen',
  'city-banff': 'Banff, Alberta',
};

const HUB_COMMONS_FALLBACK_QUERY: Record<string, string> = {
  'city-ubud': 'Bali Indonesia landscape',
  'city-santorini': 'Santorini Oia Greece',
  'city-interlaken': 'Lauterbrunnen Switzerland Alps',
  'city-srinagar': 'Dal Lake Srinagar Kashmir',
  'city-panaji': 'Goa beach palm trees',
};

let browseBootstrapped = false;

async function ensureBrowseHubsEnriched(inrRate: number) {
  ensureOpenCatalogLoaded();
  const hubIds = Object.keys(HUB_WIKI_TITLE);
  const missingHubIds = hubIds.filter((id) => {
    const existing = openCatalog.get(`hub_${id}`);
    return !existing || !existing.image_url || isBadWikiImageUrl(existing.image_url);
  });

  if (browseBootstrapped && missingHubIds.length === 0) return;

  if (missingHubIds.length > 0) {
    const missingTitles = missingHubIds.map((id) => HUB_WIKI_TITLE[id]);
    const chunks: string[][] = [];
    for (let i = 0; i < missingTitles.length; i += 12) {
      chunks.push(missingTitles.slice(i, i + 12));
    }
    const pageLists = await Promise.all(
      chunks.map((chunk) => queryWikipediaPages({ titles: chunk.join('|') }))
    );
    const byTitle = new Map<string, WikiPageRaw>();
    for (const list of pageLists) {
      for (const p of list) {
        if (p.title) byTitle.set(p.title.toLowerCase(), p);
      }
    }

    for (const city of CITIES) {
      const wikiTitle = HUB_WIKI_TITLE[city.id];
      if (!wikiTitle) continue;
      if (!missingHubIds.includes(city.id)) continue;

      const page =
        byTitle.get(wikiTitle.toLowerCase()) ||
        byTitle.get(city.city_name.toLowerCase());
      const ctx = getFallbackCountryContext(city.country_code, city.country_name, city.state_name, city.city_name);
      const cats = city.categories && city.categories.length > 0 ? city.categories : ['city-sightseeing'];
      const rawThumb = safeExternalUrl(page?.thumbnail?.source) ?? '';
      let thumb = rawThumb && !isBadWikiImageUrl(rawThumb, wikiTitle) ? rawThumb : '';
      let attr = 'Wikipedia / Wikimedia Commons';
      const wikiUrl = safeExternalUrl(page?.fullurl) ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle)}`;
      let attrUri: string | undefined = wikiUrl;
      let imagesList: DestinationImageRecord[] = thumb
        ? [{ image_url: thumb, image_source: 'wikimedia', attribution: attr, attribution_uri: wikiUrl }]
        : [];

      if (!thumb) {
        const commonsQuery =
          HUB_COMMONS_FALLBACK_QUERY[city.id] || `${city.city_name} ${city.country_name}`;
        const commonsPhotos = await searchWikimediaCommonsPhotos(commonsQuery, 3);
        if (commonsPhotos.length > 0) {
          thumb = commonsPhotos[0].image_url;
          attr = commonsPhotos[0].attribution;
          attrUri = commonsPhotos[0].attribution_uri ?? wikiUrl;
          imagesList = commonsPhotos;
        }
      }

      const dailyUsd = ctx.base_daily_usd;
      const dailyInr = Math.round((dailyUsd * inrRate) / 50) * 50;
      const views14d = sumPageviews(page?.pageviews);
      const isHidden = Boolean(city.is_hidden_hub);

      const hubItem: GlobalDestination = {
        id: `hub_${city.id}`,
        destination_name: city.city_name,
        country_id: ctx.country_id,
        country_name: ctx.country_name,
        country_code: ctx.country_code,
        continent: ctx.continent,
        region_name: ctx.region_name,
        state_id: city.state_id,
        state_name: city.state_name,
        city_id: city.id,
        city_name: city.city_name,
        category_id: cats[0],
        category_name: CATEGORY_BY_ID[cats[0]]?.category_name ?? 'City sightseeing',
        category_ids: cats,
        category_names: cats.map((c) => CATEGORY_BY_ID[c]?.category_name ?? c),
        description:
          page?.extract?.trim().slice(0, 440) ||
          `${city.city_name} is a travel gateway in ${city.state_name ? `${city.state_name}, ` : ''}${city.country_name}. Open to explore nearby landmarks, hidden gems, maps, weather, and budgets.`,
        latitude: city.latitude,
        longitude: city.longitude,
        image_url: thumb,
        image_source: thumb ? 'wikimedia' : 'openstreetmap',
        image_attribution: thumb ? attr : 'TravelLite global gateway index',
        image_attribution_uri: attrUri,
        images: imagesList,
        estimated_visit_duration: `${city.suggested_days ?? 3} days`,
        estimated_entry_fee_usd: null,
        entry_fee_note: 'Destination gateway — individual attraction entries vary',
        average_daily_budget_usd: dailyUsd,
        average_daily_budget_inr: dailyInr,
        currency_code: ctx.currency_code,
        best_season: city.best_season ?? ctx.best_season,
        suggested_days: city.suggested_days ?? 3,
        rating: null,
        review_count: null,
        popularity_score: views14d > 0 ? Math.min(100, Math.round(Math.log10(views14d + 10) * 18)) : city.featured ? 80 : 62,
        is_hidden_gem: isHidden,
        hidden_gem_basis: isHidden
          ? 'Regional gateway well known for offbeat trails, waterfalls, or quieter alpine/mountain villages nearby.'
          : null,
        travel_styles: deriveTravelStyles(cats),
        place_kind: 'destination',
        distance_km: null,
        address: [city.state_name, city.country_name].filter(Boolean).join(', '),
        google_maps_uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${city.city_name}, ${city.country_name}`)}`,
        wikipedia_url: wikiUrl,
        website_url: null,
        source: page ? 'wikipedia' : 'catalog',
        source_place_id: page ? String(page.pageid) : city.id,
        verified_status: page ? 'open_geo' : 'hub_reference',
        updated_at: new Date().toISOString(),
      };
      openCatalog.set(hubItem.id, hubItem);
    }
    scheduleOpenCatalogSave();
  }
  browseBootstrapped = true;
}

// Enrich visible page items lacking a valid photograph using Wikimedia Commons (Priority 2)
async function enrichItemsMissingImages(items: GlobalDestination[], maxLookups = 5): Promise<GlobalDestination[]> {
  let lookups = 0;
  const out: GlobalDestination[] = [];
  for (const item of items) {
    const hasValidImage =
      Boolean(item.image_url) &&
      (item.image_source === 'google_places' || !isBadWikiImageUrl(item.image_url, item.destination_name));
    if (hasValidImage) {
      out.push(item);
      continue;
    }
    if (lookups >= maxLookups) {
      out.push({ ...item, image_url: '', images: sanitizeImageRecordList(item.images) });
      continue;
    }
    lookups += 1;
    const contextPart =
      item.city_name && item.city_name.toLowerCase() !== item.destination_name.toLowerCase()
        ? item.city_name
        : item.country_name !== 'Global'
          ? item.country_name
          : '';
    let photos = await searchWikimediaCommonsPhotos(
      [item.destination_name, contextPart].filter(Boolean).join(' '),
      3
    );
    if (photos.length === 0 && contextPart) {
      photos = await searchWikimediaCommonsPhotos(item.destination_name, 3);
    }
    if (photos.length > 0) {
      const enriched: GlobalDestination = {
        ...item,
        image_url: photos[0].image_url,
        image_source: photos[0].image_source,
        image_attribution: photos[0].attribution,
        image_attribution_uri: photos[0].attribution_uri,
        images: photos,
      };
      if (item.source !== 'google_places') {
        upsertOpenDestination(enriched);
      }
      out.push(enriched);
    } else {
      out.push({ ...item, image_url: '', images: sanitizeImageRecordList(item.images) });
    }
  }
  return out;
}

// =========================================================================
// Public Service Operations (used by Express API routes)
// =========================================================================

function applyFiltersAndSort(
  items: GlobalDestination[],
  filters: SearchFilters,
  anchorName?: string
): GlobalDestination[] {
  const catFilter = (filters.categories || []).filter(Boolean);
  const styleFilter = (filters.travelStyle || '').trim().toLowerCase();
  const continentFilter = (filters.continent || '').trim().toLowerCase();
  const countryFilter = (filters.country || '').trim().toLowerCase();
  const regionFilter = (filters.region || '').trim().toLowerCase();
  const stateFilter = (filters.state || '').trim().toLowerCase();
  const cityFilter = (filters.city || '').trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (continentFilter && item.continent.toLowerCase() !== continentFilter) return false;
    if (
      countryFilter &&
      item.country_code.toLowerCase() !== countryFilter &&
      item.country_name.toLowerCase() !== countryFilter
    ) {
      return false;
    }
    if (regionFilter && item.region_name.toLowerCase() !== regionFilter) {
      // Allow matching state records inside the region
      const matchingRegion = REGIONS.find(
        (r) => r.id.toLowerCase() === regionFilter || r.region_name.toLowerCase() === regionFilter
      );
      if (matchingRegion) {
        const statesInReg = STATES.filter((s) => s.region_id === matchingRegion.id).map((s) =>
          s.state_name.toLowerCase()
        );
        if (
          statesInReg.length > 0 &&
          !statesInReg.includes(item.state_name.toLowerCase()) &&
          item.region_name.toLowerCase() !== matchingRegion.region_name.toLowerCase()
        ) {
          return false;
        }
      }
    }
    if (stateFilter && !item.state_name.toLowerCase().includes(stateFilter)) {
      if (!(item.address || '').toLowerCase().includes(stateFilter)) return false;
    }
    if (cityFilter) {
      const matchesCity =
        item.city_name.toLowerCase().includes(cityFilter) ||
        item.destination_name.toLowerCase().includes(cityFilter) ||
        (item.address || '').toLowerCase().includes(cityFilter);
      if (!matchesCity && (item.distance_km === null || item.distance_km > 60)) return false;
    }
    if (catFilter.length > 0) {
      const hasCat = catFilter.some((c) => item.category_ids.includes(c));
      if (!hasCat) return false;
    }
    if (typeof filters.minBudgetUsd === 'number' && item.average_daily_budget_usd < filters.minBudgetUsd) {
      return false;
    }
    if (typeof filters.maxBudgetUsd === 'number' && item.average_daily_budget_usd > filters.maxBudgetUsd) {
      return false;
    }
    if (
      typeof filters.maxDistanceKm === 'number' &&
      item.distance_km !== null &&
      item.distance_km > filters.maxDistanceKm
    ) {
      return false;
    }
    if (filters.duration) {
      const dur = item.estimated_visit_duration.toLowerCase();
      if (filters.duration === 'short' && !dur.includes('1–2') && !dur.includes('1–1.5')) return false;
      if (filters.duration === 'half-day' && !dur.includes('half') && !dur.includes('2–3') && !dur.includes('1–3')) return false;
      if (filters.duration === 'full-day' && item.suggested_days !== 1) return false;
      if (filters.duration === 'multi-day' && item.suggested_days < 2) return false;
    }
    if (styleFilter && !item.travel_styles.includes(styleFilter)) {
      return false;
    }
    if (filters.hiddenGemsOnly && !item.is_hidden_gem && !item.category_ids.includes('hidden-gems')) {
      return false;
    }
    return true;
  });

  const normAnchor = anchorName ? normalizeName(anchorName) : '';
  const normQuery = filters.q ? normalizeName(filters.q) : '';
  const sort = filters.sort || 'relevant';

  const scoreRelevance = (d: GlobalDestination) => {
    const n = normalizeName(d.destination_name);
    let score = d.popularity_score;
    if (d.image_url) score += 28;
    if (normQuery && n === normQuery) score += 160;
    else if (normAnchor && n === normAnchor) score += 140;
    else if (normQuery && n.startsWith(normQuery)) score += 75;
    else if (normQuery && n.includes(normQuery)) score += 40;
    if (d.place_kind === 'destination') score += 25;
    if (d.distance_km !== null && d.distance_km <= 30) score += 18;
    return score;
  };

  filtered.sort((a, b) => {
    if (sort === 'popularity') return b.popularity_score - a.popularity_score;
    if (sort === 'budget-asc') return a.average_daily_budget_usd - b.average_daily_budget_usd;
    if (sort === 'budget-desc') return b.average_daily_budget_usd - a.average_daily_budget_usd;
    if (sort === 'nearest') return (a.distance_km ?? 99999) - (b.distance_km ?? 99999);
    if (sort === 'alpha') return a.destination_name.localeCompare(b.destination_name);
    return scoreRelevance(b) - scoreRelevance(a);
  });

  return filtered;
}

export async function browseOrSearchDestinations(filters: SearchFilters, isSearchEndpoint: boolean) {
  ensureOpenCatalogLoaded();
  const fx = await getExchangeRates();
  const inrRate = fx.rates.INR ?? 84.5;
  const page = Math.max(1, Math.min(20, filters.page ?? 1));
  const limit = Math.max(1, Math.min(30, filters.limit ?? 12));

  const qRaw = (filters.q || '').trim();
  const regionObj = filters.region
    ? REGIONS.find(
        (r) =>
          r.id.toLowerCase() === filters.region!.toLowerCase() ||
          r.region_name.toLowerCase() === filters.region!.toLowerCase()
      )
    : undefined;
  const countryObj = getCountryByCodeOrName(filters.country, filters.country);
  const stateObj = filters.state
    ? STATES.find(
        (s) =>
          s.id.toLowerCase() === filters.state!.toLowerCase() ||
          s.state_name.toLowerCase() === filters.state!.toLowerCase()
      )
    : undefined;
  const catKeywords = (filters.categories || [])
    .map((id) => CATEGORY_BY_ID[id]?.search_term)
    .filter(Boolean)
    .slice(0, 2)
    .join(' ');

  const locationQuery = [
    qRaw,
    filters.city?.trim(),
    stateObj?.state_name || filters.state?.trim(),
    !qRaw && !filters.city && !filters.state && regionObj ? regionObj.region_name : '',
    !qRaw && !filters.city && !filters.state && countryObj ? countryObj.country_name : '',
  ]
    .filter(Boolean)
    .join(', ');

  const hasDynamicTarget = Boolean(locationQuery || filters.categories?.length);

  // Empty browse screen: return global enriched gateway hubs spanning all continents & all regions of India
  if (!hasDynamicTarget && !isSearchEndpoint) {
    await ensureBrowseHubsEnriched(inrRate);
    let pool = Array.from(openCatalog.values()).filter((d) => d.id.startsWith('hub_'));
    if (pool.length === 0) {
      pool = Array.from(openCatalog.values());
    }
    const filtered = applyFiltersAndSort(pool, {
      ...filters,
      country: countryObj?.country_code ?? filters.country,
      state: stateObj?.state_name ?? filters.state,
    });
    const total = filtered.length;
    const start = (page - 1) * limit;
    return {
      results: filtered.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total,
        hasMore: start + limit < total,
      },
      anchor: null,
      providersUsed: ['wikipedia', 'openstreetmap'],
      googleConfigured: Boolean(getGoogleMapsApiKey()),
      quotaExceeded: false,
      providerError: false,
      notice:
        'Showing global gateway destinations across all regions of India and worldwide. Search any city, state, country, island, or landmark for live dynamic discovery.',
    };
  }

  // Handle pure browse with continent or empty search endpoint
  if (!locationQuery && !catKeywords) {
    await ensureBrowseHubsEnriched(inrRate);
    const pool = Array.from(openCatalog.values()).filter((d) => d.id.startsWith('hub_'));
    const filtered = applyFiltersAndSort(pool, filters);
    const total = filtered.length;
    const start = (page - 1) * limit;
    return {
      results: filtered.slice(start, start + limit),
      pagination: { page, limit, total, hasMore: start + limit < total },
      anchor: null,
      providersUsed: ['wikipedia', 'openstreetmap'],
      googleConfigured: Boolean(getGoogleMapsApiKey()),
      quotaExceeded: false,
      providerError: false,
      notice: 'Browse global gateways or enter any destination worldwide.',
    };
  }

  const googleKeyAvailable = Boolean(getGoogleMapsApiKey());
  const useGoogle =
    googleKeyAvailable &&
    filters.provider !== 'open' &&
    !filters.hiddenGemsOnly &&
    (filters.provider === 'google' ||
      (isSearchEndpoint && Boolean(locationQuery) && Date.now() >= googleQuotaBlockedUntil));
  let quotaExceeded = false;
  let notice = '';

  // Priority 1: Google Places API (New) when available on active searches or explicit Google mode
  // Ephemeral session cache ONLY — never mixed into openCatalog or persisted to disk
  if (useGoogle) {
    const textQuery = [locationQuery || filters.continent || 'scenic travel destinations', catKeywords]
      .filter(Boolean)
      .join(' ');
    const singleCatType =
      filters.categories?.length === 1
        ? CATEGORY_BY_ID[filters.categories[0]]?.google_types[0]
        : undefined;
    const gRes = await googleTextSearch({
      textQuery,
      regionCode: countryObj?.country_code,
      includedType: singleCatType,
      pageSize: 20,
      pageToken: filters.pageToken,
      inrRate,
    });
    if (gRes.quotaExceeded) {
      googleQuotaBlockedUntil = Date.now() + 5 * 60_000;
    }
    quotaExceeded = filters.provider === 'google' ? gRes.quotaExceeded : false;

    if (gRes.items.length > 0) {
      const filtered = applyFiltersAndSort(
        gRes.items,
        {
          ...filters,
          // Keep Google relevance results without over-pruning state formatting differences
          state: '',
          city: '',
          region: '',
        },
        qRaw
      );
      const start = (page - 1) * limit;
      const pageResults = await enrichItemsMissingImages(filtered.slice(start, start + limit), 4);
      return {
        results: pageResults,
        pagination: {
          page,
          limit,
          total: filtered.length,
          hasMore: Boolean(gRes.nextPageToken) || start + limit < filtered.length,
          nextPageToken: gRes.nextPageToken,
        },
        anchor: gRes.items[0]
          ? {
              name: qRaw || gRes.items[0].city_name || gRes.items[0].destination_name,
              latitude: gRes.items[0].latitude,
              longitude: gRes.items[0].longitude,
              countryName: gRes.items[0].country_name,
              countryCode: gRes.items[0].country_code,
              stateName: gRes.items[0].state_name,
            }
          : null,
        providersUsed: ['google_places'],
        googleConfigured: true,
        quotaExceeded: false,
        providerError: false,
        notice: 'Live worldwide results retrieved via Google Places API (New) with verified photography.',
      };
    }
    notice = gRes.quotaExceeded
      ? 'Google Places quota was reached. Showing open geographic discovery results from Wikimedia Commons, Wikipedia & OpenStreetMap instead.'
      : 'Google Places returned no direct matches for this query. Showing open geographic discovery results from Wikimedia Commons, Wikipedia & OpenStreetMap.';
  }

  // Option B: Dynamic Open Geographic Discovery (Nominatim + Wikipedia + cached open catalog)
  const cacheKey = JSON.stringify({
    loc: locationQuery.toLowerCase(),
    cc: countryObj?.country_code || '',
    cat: (filters.categories || []).slice().sort().join(','),
    cont: (filters.continent || '').toLowerCase(),
    gem: Boolean(filters.hiddenGemsOnly),
  });

  const cachedQuery = queryResultCache.get(cacheKey);
  let rawPool: GlobalDestination[] = [];
  let anchorMeta: {
    name: string;
    lat: number;
    lng: number;
    countryCode: string;
    countryName: string;
    stateName: string;
  } | null = null;
  let providersUsed = ['openstreetmap', 'wikipedia'];
  let providerError = false;

  if (cachedQuery && cachedQuery.expiresAt > Date.now()) {
    rawPool = cachedQuery.ids
      .map((id) => openCatalog.get(id))
      .filter((d): d is GlobalDestination => Boolean(d));
    anchorMeta = cachedQuery.anchor ?? null;
    providersUsed = cachedQuery.providersUsed;
  } else {
    const anchorTarget = locationQuery || (countryObj?.country_name ?? filters.continent ?? '');
    const anchor = anchorTarget
      ? await geocodeLocation(anchorTarget, countryObj?.country_code)
      : null;

    if (anchor) {
      anchorMeta = {
        name: anchor.name,
        lat: anchor.lat,
        lng: anchor.lng,
        countryCode: anchor.countryCode,
        countryName: anchor.countryName,
        stateName: anchor.stateName,
      };
      const isBroad = Boolean(
        countryObj?.country_name.toLowerCase() === qRaw.toLowerCase() ||
          stateObj?.state_name.toLowerCase() === qRaw.toLowerCase() ||
          regionObj ||
          /^(kashmir|meghalaya|goa|bali|switzerland|kerala|rajasthan|himachal|uttarakhand|ladakh|sikkim|andaman|europe|japan|france|italy|spain|thailand|indonesia|india)$/i.test(
            qRaw
          )
      );
      const discovered = await fetchOpenGeoAround({
        anchorName: anchor.name,
        lat: anchor.lat,
        lng: anchor.lng,
        radiusKm: isBroad ? 48 : filters.hiddenGemsOnly ? 35 : 22,
        keyword: catKeywords || (filters.hiddenGemsOnly ? 'waterfall viewpoint lake village fort temple' : undefined),
        countryCode: anchor.countryCode,
        countryName: anchor.countryName,
        stateName: anchor.stateName,
        cityName: anchor.isMacro ? anchor.name : filters.city || anchor.name,
        inrRate,
        isBroadRegion: isBroad,
      });
      rawPool = discovered;
      if (discovered.length > 0) {
        recordRelationships(discovered[0].id, discovered, anchor.lat, anchor.lng);
      }
    } else if (anchorTarget) {
      // Fallback Wikipedia full-text search when Nominatim has no direct geocode
      const searchPages = await queryWikipediaPages({
        generator: 'search',
        gsrsearch: `${anchorTarget} ${catKeywords}`.trim(),
        gsrlimit: '20',
      });
      const views = searchPages.map((p) => sumPageviews(p.pageviews)).filter((v) => v > 0).sort((a, b) => a - b);
      const med = views[Math.floor(views.length / 2)] ?? 600;
      rawPool = deduplicateDestinations(
        searchPages
          .map((p) => mapWikiPage(p, inrRate, { countryCode: countryObj?.country_code }, med))
          .filter((d): d is GlobalDestination => d !== null)
      );
    }

    if (rawPool.length > 0) {
      queryResultCache.set(cacheKey, {
        ids: rawPool.map((r) => r.id),
        anchor: anchorMeta ?? undefined,
        providersUsed,
        expiresAt: Date.now() + OPEN_QUERY_TTL_MS,
      });
    } else {
      // Only return genuinely matching cached open records — NEVER unrelated South India sample records
      const needle = normalizeName(qRaw || locationQuery);
      const matchingCached = Array.from(openCatalog.values()).filter((d) => {
        if (!needle) return true;
        const hay = normalizeName(
          `${d.destination_name} ${d.city_name} ${d.state_name} ${d.country_name} ${d.continent} ${d.region_name}`
        );
        return hay.includes(needle);
      });
      if (matchingCached.length > 0) {
        rawPool = matchingCached;
        providersUsed = ['catalog'];
        notice =
          'Live external search returned no new places. Showing matching records previously indexed in the open catalog.';
      } else if (!anchor && anchorTarget) {
        // Distinguish unreachable provider vs genuinely unknown query cleanly
        const ping = await fetchJsonWithTimeout('https://en.wikipedia.org/w/api.php?action=query&meta=siteinfo&format=json', {}, 3000);
        providerError = !ping.ok;
      }
    }
  }

  // Recompute distance from explicit lat/lng if supplied
  if (typeof filters.lat === 'number' && typeof filters.lng === 'number') {
    rawPool = rawPool.map((d) => ({
      ...d,
      distance_km: haversineKm(filters.lat!, filters.lng!, d.latitude, d.longitude),
    }));
  }

  const effectiveFilters: SearchFilters = {
    ...filters,
    // Do not accidentally filter out geospatially verified results around an anchor due to spelling variants
    state: anchorMeta && qRaw ? '' : stateObj?.state_name ?? filters.state,
    city: anchorMeta && qRaw ? '' : filters.city,
    country: countryObj?.country_code ?? (anchorMeta && !qRaw ? anchorMeta.countryCode : ''),
    region: anchorMeta && qRaw ? '' : filters.region,
  };

  let filtered = applyFiltersAndSort(rawPool, effectiveFilters, anchorMeta?.name || qRaw);
  // If multi-category filter produced 0 from general pool, keep transparent empty list (do NOT substitute unrelated cities!)
  if (filtered.length === 0 && catKeywords && anchorMeta && rawPool.length > 0 && page === 1) {
    const extra = await queryWikipediaPages({
      generator: 'search',
      gsrsearch: `${anchorMeta.name} ${catKeywords}`,
      gsrlimit: '16',
    });
    const extraMapped = extra
      .map((p) =>
        mapWikiPage(
          p,
          inrRate,
          {
            countryCode: anchorMeta!.countryCode,
            countryName: anchorMeta!.countryName,
            stateName: anchorMeta!.stateName,
            cityName: anchorMeta!.name,
            lat: anchorMeta!.lat,
            lng: anchorMeta!.lng,
          },
          500,
          180
        )
      )
      .filter((d): d is GlobalDestination => d !== null);
    filtered = applyFiltersAndSort(deduplicateDestinations(extraMapped), effectiveFilters, anchorMeta.name);
  }

  const total = filtered.length;
  const start = (page - 1) * limit;
  const pageSlice = await enrichItemsMissingImages(filtered.slice(start, start + limit), 5);

  return {
    results: pageSlice,
    pagination: {
      page,
      limit,
      total,
      hasMore: start + limit < total,
    },
    anchor: anchorMeta
      ? {
          name: anchorMeta.name,
          latitude: anchorMeta.lat,
          longitude: anchorMeta.lng,
          countryName: anchorMeta.countryName,
          countryCode: anchorMeta.countryCode,
          stateName: anchorMeta.stateName,
        }
      : null,
    providersUsed,
    googleConfigured: googleKeyAvailable,
    quotaExceeded,
    providerError,
    notice:
      notice ||
      (providerError
        ? 'External geographic services are temporarily unreachable. Please retry in a moment.'
        : 'Discovered dynamically using Wikimedia Commons, Wikipedia & OpenStreetMap open geographic data.'),
  };
}

export async function autocompleteLocations(query: string): Promise<{
  suggestions: AutocompleteSuggestionItem[];
  quotaExceeded: boolean;
}> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return { suggestions: [], quotaExceeded: false };
  const lower = cleaned.toLowerCase();

  const suggestions: AutocompleteSuggestionItem[] = [];
  const seen = new Set<string>();

  for (const c of CITIES) {
    if (
      c.city_name.toLowerCase().includes(lower) ||
      c.state_name.toLowerCase().includes(lower) ||
      c.country_name.toLowerCase().includes(lower)
    ) {
      const key = `${c.city_name.toLowerCase()}:${c.country_code}`;
      if (!seen.has(key)) {
        seen.add(key);
        suggestions.push({
          id: c.id,
          label: c.city_name,
          secondaryText: [c.state_name, c.country_name].filter(Boolean).join(', '),
          countryCode: c.country_code,
          latitude: c.latitude,
          longitude: c.longitude,
          source: 'taxonomy',
        });
      }
    }
    if (suggestions.length >= 4) break;
  }

  for (const s of STATES) {
    if (s.state_name.toLowerCase().includes(lower)) {
      const country = getCountryByCodeOrName(s.country_code);
      const key = `${s.state_name.toLowerCase()}:${s.country_code}`;
      if (!seen.has(key)) {
        seen.add(key);
        suggestions.push({
          id: s.id,
          label: s.state_name,
          secondaryText: `${s.region_name ? `${s.region_name}, ` : ''}${country?.country_name ?? s.country_code}`,
          countryCode: s.country_code,
          source: 'taxonomy',
        });
      }
    }
    if (suggestions.length >= 6) break;
  }

  for (const co of COUNTRIES) {
    if (co.country_name.toLowerCase().includes(lower)) {
      const key = `country:${co.country_code}`;
      if (!seen.has(key)) {
        seen.add(key);
        suggestions.push({
          id: co.id,
          label: co.country_name,
          secondaryText: co.continent,
          countryCode: co.country_code,
          latitude: co.hub_lat,
          longitude: co.hub_lng,
          source: 'taxonomy',
        });
      }
    }
    if (suggestions.length >= 7) break;
  }

  // Augment with live OpenStreetMap Nominatim for worldwide towns/landmarks/islands
  if (cleaned.length >= 3) {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', cleaned);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('accept-language', 'en');
    url.searchParams.set('limit', '5');
    const res = await fetchJsonWithTimeout<NominatimItem[]>(
      url.toString(),
      { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } },
      3500
    );
    if (res.ok && Array.isArray(res.data)) {
      for (const hit of res.data) {
        const label = (hit.name || hit.display_name.split(',')[0]).trim();
        const cc = (hit.address?.country_code || '').toUpperCase();
        const key = `${label.toLowerCase()}:${cc}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const secondary = [
          hit.address?.state || hit.address?.region || hit.address?.county,
          hit.address?.country,
        ]
          .filter(Boolean)
          .join(', ');
        suggestions.push({
          id: `nom_${hit.place_id}`,
          label,
          secondaryText: secondary || hit.display_name,
          countryCode: cc,
          latitude: Number(hit.lat),
          longitude: Number(hit.lon),
          source: 'openstreetmap',
        });
        if (suggestions.length >= 9) break;
      }
    }
  }

  return { suggestions: suggestions.slice(0, 8), quotaExceeded: false };
}

export async function getDestinationById(id: string): Promise<{
  destination: GlobalDestination | null;
  quotaExceeded: boolean;
}> {
  ensureOpenCatalogLoaded();
  if (!SAFE_PLACE_ID_REGEX.test(id)) {
    return { destination: null, quotaExceeded: false };
  }

  const fx = await getExchangeRates();
  const inrRate = fx.rates.INR ?? 84.5;

  // Ephemeral Google Places session lookup or live Place Details (New) fetch
  if (id.startsWith('gp_')) {
    const cached = googleSessionPlaces.get(id);
    if (cached && cached.expiresAt > Date.now()) {
      return { destination: cached.item, quotaExceeded: false };
    }
    const placeId = id.slice(3);
    const apiKey = getGoogleMapsApiKey();
    if (!apiKey || !SAFE_PLACE_ID_REGEX.test(placeId)) {
      return { destination: null, quotaExceeded: false };
    }
    const res = await fetchJsonWithTimeout<GooglePlaceRaw & { error?: { status?: string } }>(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': GOOGLE_SINGLE_PLACE_FIELDS,
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
        },
      },
      7000
    );
    if (!res.ok || !res.data) {
      return { destination: null, quotaExceeded: isGoogleQuotaPayload(res.status, res.data) };
    }
    return { destination: mapGooglePlace(res.data, inrRate), quotaExceeded: false };
  }

  // Open catalog hub or cached place
  if (id.startsWith('hub_')) {
    await ensureBrowseHubsEnriched(inrRate);
  }
  const found = openCatalog.get(id);
  if (found) {
    return { destination: found, quotaExceeded: false };
  }

  // Hydrate directly by Wikipedia page ID if server restarted without disk cache
  if (/^wp_\d+$/.test(id)) {
    const pageId = id.slice(3);
    const pages = await queryWikipediaPages({ pageids: pageId });
    if (pages[0]) {
      const mapped = mapWikiPage(pages[0], inrRate, {}, 800);
      return { destination: mapped, quotaExceeded: false };
    }
  }

  return { destination: null, quotaExceeded: false };
}

export async function getNearbyDestinations(params: {
  id: string;
  lat?: number;
  lng?: number;
  name?: string;
  countryCode?: string;
  kind?: 'all' | 'attractions' | 'hotels' | 'restaurants';
  radiusKm?: number;
  page?: number;
  limit?: number;
  provider?: 'auto' | 'google' | 'open';
}) {
  const fx = await getExchangeRates();
  const inrRate = fx.rates.INR ?? 84.5;
  const resolved = params.id !== 'coords' ? await getDestinationById(params.id) : { destination: null, quotaExceeded: false };
  const parent = resolved.destination;

  const lat = parent?.latitude ?? params.lat;
  const lng = parent?.longitude ?? params.lng;
  const name = parent?.destination_name ?? params.name ?? 'Selected area';
  const countryCode = parent?.country_code ?? params.countryCode;
  const countryName = parent?.country_name;
  const stateName = parent?.state_name;
  const cityName = parent?.city_name || name;

  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      results: [],
      pagination: { page: 1, limit: 12, total: 0, hasMore: false },
      radiusKm: params.radiusKm ?? 25,
      providersUsed: [],
      quotaExceeded: resolved.quotaExceeded,
      notice: 'Valid destination coordinates are required for nearby discovery.',
    };
  }

  const radiusKm = Math.max(5, Math.min(100, params.radiusKm ?? 25));
  const kind = params.kind ?? 'all';
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, Math.min(30, params.limit ?? 12));

  // If the user explicitly asks for Google Places or opened a live Google place
  if ((params.provider === 'google' || parent?.source === 'google_places') && getGoogleMapsApiKey() && params.provider !== 'open') {
    const typeMap: Record<typeof kind, string[]> = {
      all: ['tourist_attraction', 'park', 'museum', 'historical_landmark', 'restaurant', 'hotel'],
      attractions: ['tourist_attraction', 'park', 'museum', 'historical_landmark', 'hiking_area', 'botanical_garden'],
      hotels: ['hotel', 'resort_hotel', 'guest_house', 'bed_and_breakfast', 'hostel'],
      restaurants: ['restaurant', 'cafe', 'bakery'],
    };
    const gNearby = await googleNearbySearch({
      lat,
      lng,
      radiusKm,
      includedTypes: typeMap[kind],
      rankPreference: 'POPULARITY',
      inrRate,
    });
    if (gNearby.items.length > 0) {
      const cleaned = gNearby.items.filter((i) => i.id !== params.id);
      const start = (page - 1) * limit;
      return {
        results: cleaned.slice(start, start + limit),
        pagination: { page, limit, total: cleaned.length, hasMore: start + limit < cleaned.length },
        radiusKm: Math.min(50, radiusKm),
        providersUsed: ['google_places'],
        quotaExceeded: false,
        notice:
          radiusKm > 50
            ? 'Google Places Nearby Search caps radius at 50 km. Showing results within 50 km.'
            : 'Nearby places retrieved live via Google Places API (New).',
      };
    }
    if (gNearby.quotaExceeded) {
      return {
        results: [],
        pagination: { page, limit, total: 0, hasMore: false },
        radiusKm,
        providersUsed: [],
        quotaExceeded: true,
        notice: 'Google Places quota reached. Switch to open geographic data to keep exploring nearby places.',
      };
    }
  }

  let items: GlobalDestination[] = [];
  if (kind === 'hotels' || kind === 'restaurants') {
    items = await fetchOverpassPlaces({
      lat,
      lng,
      radiusKm: Math.min(radiusKm, 25),
      kind,
      countryCode,
      countryName,
      stateName,
      cityName,
      inrRate,
    });
  } else if (kind === 'attractions') {
    items = await fetchOpenGeoAround({
      anchorName: name,
      lat,
      lng,
      radiusKm,
      countryCode,
      countryName,
      stateName,
      cityName,
      inrRate,
    });
  } else {
    const [wikiItems, hotelItems, foodItems] = await Promise.all([
      fetchOpenGeoAround({
        anchorName: name,
        lat,
        lng,
        radiusKm,
        countryCode,
        countryName,
        stateName,
        cityName,
        inrRate,
      }),
      fetchOverpassPlaces({
        lat,
        lng,
        radiusKm: Math.min(radiusKm, 15),
        kind: 'hotels',
        countryCode,
        countryName,
        stateName,
        cityName,
        inrRate,
      }),
      fetchOverpassPlaces({
        lat,
        lng,
        radiusKm: Math.min(radiusKm, 15),
        kind: 'restaurants',
        countryCode,
        countryName,
        stateName,
        cityName,
        inrRate,
      }),
    ]);
    items = deduplicateDestinations([...wikiItems, ...hotelItems.slice(0, 6), ...foodItems.slice(0, 6)]);
  }

  const filtered = items
    .filter((i) => i.id !== params.id && normalizeName(i.destination_name) !== normalizeName(name))
    .map((i) => ({ ...i, distance_km: haversineKm(lat, lng, i.latitude, i.longitude) }))
    .filter((i) => (i.distance_km ?? 0) <= radiusKm)
    .sort((a, b) => (a.distance_km ?? 999) - (b.distance_km ?? 999));

  if (parent) {
    recordRelationships(parent.id, filtered, lat, lng);
  }

  const start = (page - 1) * limit;
  const pageSlice = await enrichItemsMissingImages(filtered.slice(start, start + limit), 4);
  return {
    results: pageSlice,
    pagination: { page, limit, total: filtered.length, hasMore: start + limit < filtered.length },
    radiusKm,
    providersUsed: ['wikipedia', 'openstreetmap'],
    quotaExceeded: false,
    notice:
      filtered.length === 0 && (kind === 'hotels' || kind === 'restaurants')
        ? 'No OpenStreetMap stays/eateries responded within this radius right now. Retry or try Google Places live mode.'
        : `Nearby ${kind} within ${radiusKm} km sourced from OpenStreetMap, Wikipedia & Wikimedia Commons.`,
  };
}

export async function getHiddenGemsNear(params: {
  id?: string;
  query?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  category?: string;
  page?: number;
  limit?: number;
}) {
  const fx = await getExchangeRates();
  const inrRate = fx.rates.INR ?? 84.5;
  const radiusKm = [5, 10, 25, 50, 100].includes(Number(params.radiusKm))
    ? Number(params.radiusKm)
    : Math.max(5, Math.min(100, params.radiusKm ?? 25));
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, Math.min(24, params.limit ?? 12));

  let anchorName = params.query?.trim() || '';
  let lat = params.lat;
  let lng = params.lng;
  let countryCode = '';
  let countryName = '';
  let stateName = '';

  if (params.id && params.id !== 'search') {
    const resolved = await getDestinationById(params.id);
    if (resolved.destination) {
      anchorName = resolved.destination.destination_name;
      lat = resolved.destination.latitude;
      lng = resolved.destination.longitude;
      countryCode = resolved.destination.country_code;
      countryName = resolved.destination.country_name;
      stateName = resolved.destination.state_name;
    }
  } else if ((lat === undefined || lng === undefined) && anchorName) {
    const geo = await geocodeLocation(anchorName);
    if (geo) {
      anchorName = geo.name;
      lat = geo.lat;
      lng = geo.lng;
      countryCode = geo.countryCode;
      countryName = geo.countryName;
      stateName = geo.stateName;
    }
  }

  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      anchor: null,
      radiusKm,
      results: [],
      pagination: { page, limit, total: 0, hasMore: false },
      providersUsed: [],
      methodology: 'Choose a destination or coordinates to discover lesser-known surrounding spots.',
    };
  }

  const catRecord = params.category ? CATEGORY_BY_ID[params.category] : undefined;
  const gemKeyword = catRecord
    ? catRecord.search_term
    : 'waterfall viewpoint village trail lake cave ruins temple spring forest beach';

  const [wikiPool, osmPool] = await Promise.all([
    fetchOpenGeoAround({
      anchorName,
      lat,
      lng,
      radiusKm,
      keyword: gemKeyword,
      countryCode,
      countryName,
      stateName,
      cityName: anchorName,
      inrRate,
    }),
    fetchOverpassPlaces({
      lat,
      lng,
      radiusKm: Math.min(radiusKm, 30),
      kind: 'hidden_gems',
      countryCode,
      countryName,
      stateName,
      cityName: anchorName,
      inrRate,
    }),
  ]);

  const combined = deduplicateDestinations([...wikiPool, ...osmPool])
    .filter((d) => normalizeName(d.destination_name) !== normalizeName(anchorName) && d.place_kind !== 'hotel')
    .map((d) => ({ ...d, distance_km: haversineKm(lat!, lng!, d.latitude, d.longitude) }))
    .filter((d) => (d.distance_km ?? 999) <= radiusKm && (d.distance_km ?? 0) >= 0.2);

  // Classify strictly by transparent signals: prefer flagged hidden gems or lower-popularity nature/heritage/village spots
  const scored = combined
    .filter((d) => {
      if (catRecord && !d.category_ids.includes(catRecord.id)) {
        const hay = `${d.destination_name} ${d.description}`.toLowerCase();
        if (!catRecord.keywords.some((kw) => hay.includes(kw))) return false;
      }
      return d.is_hidden_gem || d.popularity_score <= 62 || d.source === 'openstreetmap';
    })
    .map((d) => {
      if (!d.is_hidden_gem) {
        return {
          ...d,
          is_hidden_gem: true,
          hidden_gem_basis:
            d.hidden_gem_basis ||
            `Surfaced within ${d.distance_km} km with modest public visibility score (${d.popularity_score}/100) in ${d.category_name.toLowerCase()}.`,
        };
      }
      return d;
    })
    .sort((a, b) => {
      // Prioritize illustrated lesser-known places first, then quieter visibility, then proximity
      const imgDiff = (b.image_url ? 1 : 0) - (a.image_url ? 1 : 0);
      if (imgDiff !== 0) return imgDiff;
      const popDiff = a.popularity_score - b.popularity_score;
      if (Math.abs(popDiff) > 8) return popDiff;
      return (a.distance_km ?? 999) - (b.distance_km ?? 999);
    });

  const start = (page - 1) * limit;
  const pageSlice = await enrichItemsMissingImages(scored.slice(start, start + limit), 5);
  return {
    anchor: {
      name: anchorName,
      latitude: lat,
      longitude: lng,
      countryCode,
      countryName,
      stateName,
    },
    radiusKm,
    results: pageSlice,
    pagination: {
      page,
      limit,
      total: scored.length,
      hasMore: start + limit < scored.length,
    },
    providersUsed: ['wikipedia', 'openstreetmap'],
    methodology:
      'Ranked transparently by excluding the main hub and surfacing natural features, viewpoints, villages, trails, and heritage spots within your selected radius that have lower recent Wikipedia reader volume or OpenStreetMap off-mainstream tags.',
  };
}

export async function getDestinationImages(id: string): Promise<{
  images: DestinationImageRecord[];
  quotaExceeded: boolean;
}> {
  const { destination, quotaExceeded } = await getDestinationById(id);
  if (!destination) return { images: [], quotaExceeded };

  const list: DestinationImageRecord[] = sanitizeImageRecordList(destination.images);
  const existingUrls = new Set(list.map((i) => i.image_url));

  // For Google Places entries, keep verified Google photos first and add Wikimedia Commons fallback options
  if (destination.source === 'google_places') {
    const commonsFallback = await searchWikimediaCommonsPhotos(
      [destination.destination_name, destination.city_name || destination.country_name].filter(Boolean).join(' '),
      3
    );
    for (const img of commonsFallback) {
      if (!existingUrls.has(img.image_url)) {
        existingUrls.add(img.image_url);
        list.push(img);
      }
    }
    return { images: list.slice(0, 6), quotaExceeded };
  }

  // Enrich Wikipedia / catalog / OpenStreetMap destination with verified Wikipedia + Wikimedia Commons photographs
  if (destination.source === 'wikipedia' && /^\d+$/.test(destination.source_place_id) && Date.now() >= wikimediaBlockedUntil) {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.searchParams.set('action', 'query');
    url.searchParams.set('format', 'json');
    url.searchParams.set('formatversion', '2');
    url.searchParams.set('generator', 'images');
    url.searchParams.set('pageids', destination.source_place_id);
    url.searchParams.set('gimlimit', '10');
    url.searchParams.set('prop', 'imageinfo');
    url.searchParams.set('iiprop', 'url|size|mime|extmetadata');
    url.searchParams.set('iiurlwidth', '960');

    const res = await fetchJsonWithTimeout<{
      query?: {
        pages?: Array<{
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            width?: number;
            height?: number;
            mime?: string;
            descriptionurl?: string;
            extmetadata?: { Artist?: { value?: string }; LicenseShortName?: { value?: string } };
          }>;
        }>;
      };
    }>(url.toString(), { headers: { 'User-Agent': USER_AGENT } }, 5000);

    if (res.ok && res.data?.query?.pages) {
      for (const p of res.data.query.pages) {
        const title = p.title || '';
        const info = p.imageinfo?.[0];
        if (!info || (info.mime !== 'image/jpeg' && info.mime !== 'image/webp')) continue;
        if ((info.width ?? 0) < 480 || (info.height ?? 0) < 260) continue;
        const imgUrl = safeExternalUrl(info.thumburl || info.url);
        if (!imgUrl || existingUrls.has(imgUrl) || isBadWikiImageUrl(imgUrl, title)) continue;
        existingUrls.add(imgUrl);
        const rawArtist = (info.extmetadata?.Artist?.value || '').replace(/<[^>]*>/g, '').trim().slice(0, 60);
        const license = (info.extmetadata?.LicenseShortName?.value || 'CC license').replace(/<[^>]*>/g, '').trim().slice(0, 32);
        list.push({
          image_url: imgUrl,
          image_source: 'wikimedia',
          attribution: rawArtist ? `${rawArtist} · ${license} (Wikimedia Commons)` : `Wikimedia Commons (${license})`,
          attribution_uri: safeExternalUrl(info.descriptionurl) ?? destination.wikipedia_url ?? undefined,
        });
        if (list.length >= 6) break;
      }
    }
  }

  if (list.length < 3) {
    const context =
      destination.city_name && destination.city_name.toLowerCase() !== destination.destination_name.toLowerCase()
        ? destination.city_name
        : destination.country_name !== 'Global'
          ? destination.country_name
          : '';
    const extraCommons = await searchWikimediaCommonsPhotos(
      [destination.destination_name, context].filter(Boolean).join(' '),
      4
    );
    for (const img of extraCommons) {
      if (!existingUrls.has(img.image_url)) {
        existingUrls.add(img.image_url);
        list.push(img);
        if (list.length >= 6) break;
      }
    }
  }

  return { images: list, quotaExceeded };
}

export async function resolvePhotosByQuery(params: {
  name: string;
  location?: string;
  preferGoogle?: boolean;
}): Promise<{ images: DestinationImageRecord[]; quotaExceeded: boolean }> {
  const cleanName = params.name.trim();
  const cleanLoc = (params.location || '').trim();
  if (!cleanName) return { images: [], quotaExceeded: false };

  const collected: DestinationImageRecord[] = [];
  const seen = new Set<string>();
  let quotaExceeded = false;

  // Priority 1: Verified Google Places photos (strictly ephemeral session memory, never persisted to disk)
  const googleKey = getGoogleMapsApiKey();
  if (params.preferGoogle !== false && googleKey && Date.now() >= googleQuotaBlockedUntil) {
    const fx = await getExchangeRates();
    const inrRate = fx.rates.INR ?? 84.5;
    const textQuery = [cleanName, cleanLoc].filter(Boolean).join(', ');
    const gRes = await googleTextSearch({ textQuery, pageSize: 3, inrRate });
    if (gRes.quotaExceeded) {
      quotaExceeded = true;
      googleQuotaBlockedUntil = Date.now() + 5 * 60_000;
    } else if (gRes.items.length > 0) {
      const needle = normalizeName(cleanName);
      const best =
        gRes.items.find((item) => {
          const itemNorm = normalizeName(item.destination_name);
          return itemNorm.includes(needle) || needle.includes(itemNorm);
        }) || gRes.items[0];
      for (const img of best.images) {
        if (img.image_url && !seen.has(img.image_url)) {
          seen.add(img.image_url);
          collected.push(img);
        }
      }
    }
  }

  // Priority 2: Relevant Wikimedia Commons photographs with attribution
  if (collected.length < 3) {
    const primaryQuery = [cleanName, cleanLoc].filter(Boolean).join(' ');
    let commons = await searchWikimediaCommonsPhotos(primaryQuery, 4);
    if (commons.length === 0 && cleanLoc) {
      commons = await searchWikimediaCommonsPhotos(cleanName, 4);
    }
    for (const img of commons) {
      if (!seen.has(img.image_url)) {
        seen.add(img.image_url);
        collected.push(img);
        if (collected.length >= 6) break;
      }
    }
  }

  return { images: collected, quotaExceeded };
}

export function getTaxonomyCategories() {
  return DESTINATION_CATEGORIES.map(({ id, category_name, description, hidden_gem_friendly }) => ({
    id,
    category_name,
    description,
    hidden_gem_friendly,
  }));
}
