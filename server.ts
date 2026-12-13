import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  calculateSmartBudget,
  listCurrencies,
} from './src/server/budgetService.ts';
import {
  autocompleteLocations,
  browseOrSearchDestinations,
  geocodeLocation,
  getDestinationById,
  getDestinationImages,
  getGoogleMapsApiKey,
  getHiddenGemsNear,
  getNearbyDestinations,
  getTaxonomyCategories,
  resolveGooglePhotoUri,
  resolvePhotosByQuery,
} from './src/server/placesService.ts';
import {
  CITIES,
  CONTINENTS,
  COUNTRIES,
  REGIONS,
  STATES,
} from './src/server/taxonomy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
function readCliFlag(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  const prefix = `${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

const isProduction = process.env.NODE_ENV === 'production';
const rawPort =
  readCliFlag('--port') ||
  (!isProduction && process.env.PORT && process.env.PORT === process.env.NGINX_PORT
    ? process.env.DEFAULT_APP_PORT || '3000'
    : process.env.PORT || process.env.DEFAULT_APP_PORT || '3000');
const PORT = Number(rawPort) || 3000;
const HOST = readCliFlag('--host') || '0.0.0.0';

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled server promise rejection:', reason);
});

// Lightweight per-IP sliding window rate limiter for external-provider discovery endpoints
const rateWindow = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMinute: number): express.RequestHandler {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'local';
    const key = `${ip}:${req.baseUrl}${req.path.split('/').slice(0, 3).join('/')}`;
    const now = Date.now();
    const entry = rateWindow.get(key);
    if (!entry || entry.resetAt <= now) {
      if (rateWindow.size > 500) rateWindow.clear();
      rateWindow.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({
        error: 'Too many requests. Please pause briefly and try again.',
        canRetry: true,
      });
      return;
    }
    entry.count += 1;
    next();
  };
}

function queryString(val: unknown, maxLen = 120): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function queryNumber(val: unknown): number | undefined {
  if (typeof val !== 'string' || val.trim() === '') return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

const budgetRequestSchema = z.object({
  origin: z.string().trim().min(1).max(140),
  originLat: z.number().min(-90).max(90).optional(),
  originLng: z.number().min(-180).max(180).optional(),
  originCountryCode: z.string().trim().max(4).optional(),
  destination: z.string().trim().min(1).max(160),
  destinationCountryCode: z.string().trim().max(4).optional(),
  destinationLat: z.number().min(-90).max(90).optional(),
  destinationLng: z.number().min(-180).max(180).optional(),
  averageDailyUsd: z.number().positive().max(10000).optional(),
  travelDate: z.string().trim().max(20).optional(),
  days: z.coerce.number().int().min(1).max(60),
  travellers: z.coerce.number().int().min(1).max(30),
  travelType: z.enum(['solo', 'couple', 'family', 'friends', 'backpacker', 'luxury']),
  accommodation: z.enum(['hostel', 'budget', 'mid-range', 'boutique', 'luxury']),
  food: z.enum(['street-local', 'casual', 'mixed', 'fine-dining']),
  activities: z.enum(['minimal', 'balanced', 'packed', 'adventure']),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).default('INR'),
});

function describeWmoCode(code: number): { condition: string; description: string; rainChance: number } {
  if (code === 0) return { condition: 'Clear', description: 'Clear sky', rainChance: 5 };
  if (code <= 3) return { condition: 'Partly Cloudy', description: code === 3 ? 'Overcast cloud cover' : 'Partly cloudy', rainChance: code === 3 ? 25 : 15 };
  if (code === 45 || code === 48) return { condition: 'Mist', description: 'Fog or hillside mist', rainChance: 25 };
  if (code >= 51 && code <= 57) return { condition: 'Drizzle', description: 'Light passing drizzle', rainChance: 55 };
  if (code >= 61 && code <= 67) return { condition: 'Rain', description: code >= 65 ? 'Heavy rain' : 'Steady rainfall', rainChance: 80 };
  if (code >= 71 && code <= 77) return { condition: 'Snow', description: 'Snowfall or mountain flurries', rainChance: 70 };
  if (code >= 80 && code <= 82) return { condition: 'Rain', description: 'Passing rain showers', rainChance: 75 };
  if (code >= 85 && code <= 86) return { condition: 'Snow', description: 'Snow showers', rainChance: 70 };
  if (code >= 95) return { condition: 'Thunderstorm', description: 'Thunderstorm activity reported', rainChance: 90 };
  return { condition: 'Partly Cloudy', description: 'Variable sky conditions', rainChance: 20 };
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // =======================================================================
  // Global Geographic Taxonomy Endpoints
  // =======================================================================

  app.get('/api/countries', (req, res) => {
    const continent = queryString(req.query.continent, 60).toLowerCase();
    const q = queryString(req.query.q, 80).toLowerCase();
    const countries = COUNTRIES.filter((c) => {
      if (continent && c.continent.toLowerCase() !== continent) return false;
      if (q && !c.country_name.toLowerCase().includes(q) && c.country_code.toLowerCase() !== q) {
        return false;
      }
      return true;
    }).sort((a, b) => a.country_name.localeCompare(b.country_name));

    res.json({ continents: CONTINENTS, countries, total: countries.length });
  });

  app.get('/api/regions', (req, res) => {
    const continent = queryString(req.query.continent, 60).toLowerCase();
    const country = queryString(req.query.country, 60).toLowerCase();
    const regions = REGIONS.filter((r) => {
      if (continent && r.continent.toLowerCase() !== continent) return false;
      if (country && r.country_code.toLowerCase() !== country && r.country_id !== country) return false;
      return true;
    });
    res.json({ continents: CONTINENTS, regions, total: regions.length });
  });

  app.get('/api/states', (req, res) => {
    const country = queryString(req.query.country, 60).toLowerCase();
    const region = queryString(req.query.region, 60).toLowerCase();
    const states = STATES.filter((s) => {
      if (country && s.country_code.toLowerCase() !== country && s.country_id !== country) return false;
      if (
        region &&
        (s.region_id || '').toLowerCase() !== region &&
        (s.region_name || '').toLowerCase() !== region
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => a.state_name.localeCompare(b.state_name));

    res.json({ states, total: states.length });
  });

  app.get('/api/cities', (req, res) => {
    const country = queryString(req.query.country, 60).toLowerCase();
    const state = queryString(req.query.state, 80).toLowerCase();
    const continent = queryString(req.query.continent, 60).toLowerCase();
    const q = queryString(req.query.q, 80).toLowerCase();
    const cities = CITIES.filter((c) => {
      if (continent && c.continent.toLowerCase() !== continent) return false;
      if (country && c.country_code.toLowerCase() !== country && c.country_id !== country) return false;
      if (state && c.state_id.toLowerCase() !== state && !c.state_name.toLowerCase().includes(state)) return false;
      if (q && !c.city_name.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => a.city_name.localeCompare(b.city_name));

    res.json({ cities, total: cities.length });
  });

  app.get('/api/categories', (_req, res) => {
    const categories = getTaxonomyCategories();
    res.json({ categories, total: categories.length });
  });

  // =======================================================================
  // Dynamic Global Destination Discovery Endpoints
  // =======================================================================

  const parseFilters = (query: express.Request['query']) => {
    const rawCats = queryString(query.categories || query.category, 400);
    const categories = rawCats
      ? rawCats
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8)
      : [];
    const durationRaw = queryString(query.duration, 20);
    const duration = (
      ['short', 'half-day', 'full-day', 'multi-day'].includes(durationRaw) ? durationRaw : ''
    ) as 'short' | 'half-day' | 'full-day' | 'multi-day' | '';
    const sortRaw = queryString(query.sort, 20);
    const sort = (
      ['relevant', 'popularity', 'budget-asc', 'budget-desc', 'nearest', 'alpha'].includes(sortRaw)
        ? sortRaw
        : 'relevant'
    ) as 'relevant' | 'popularity' | 'budget-asc' | 'budget-desc' | 'nearest' | 'alpha';
    const providerRaw = queryString(query.provider, 16);
    const provider = (
      ['auto', 'google', 'open'].includes(providerRaw) ? providerRaw : 'auto'
    ) as 'auto' | 'google' | 'open';

    return {
      q: queryString(query.q, 140),
      continent: queryString(query.continent, 60),
      country: queryString(query.country, 60),
      region: queryString(query.region, 80),
      state: queryString(query.state, 80),
      city: queryString(query.city, 80),
      categories,
      minBudgetUsd: queryNumber(query.minBudgetUsd),
      maxBudgetUsd: queryNumber(query.maxBudgetUsd),
      maxDistanceKm: queryNumber(query.maxDistanceKm),
      duration,
      travelStyle: queryString(query.travelStyle, 40),
      hiddenGemsOnly: query.hiddenGems === 'true' || query.hiddenGemsOnly === 'true',
      sort,
      page: queryNumber(query.page) ?? 1,
      limit: queryNumber(query.limit) ?? 12,
      lat: queryNumber(query.lat),
      lng: queryNumber(query.lng),
      pageToken: queryString(query.pageToken, 500) || undefined,
      provider,
    };
  };

  app.get('/api/destinations/autocomplete', rateLimit(90), async (req, res) => {
    try {
      const q = queryString(req.query.q, 100);
      const payload = await autocompleteLocations(q);
      res.json(payload);
    } catch {
      res.status(500).json({ suggestions: [], quotaExceeded: false, error: 'Unable to fetch suggestions.' });
    }
  });

  app.get('/api/destinations/search', rateLimit(60), async (req, res) => {
    try {
      const filters = parseFilters(req.query);
      const payload = await browseOrSearchDestinations(filters, true);
      res.json(payload);
    } catch {
      res.status(500).json({
        results: [],
        pagination: { page: 1, limit: 12, total: 0, hasMore: false },
        providerError: true,
        error: 'Destination search failed unexpectedly. Please retry.',
      });
    }
  });

  app.get('/api/destinations/hidden-gems', rateLimit(60), async (req, res) => {
    try {
      const payload = await getHiddenGemsNear({
        id: 'search',
        query: queryString(req.query.q, 140),
        lat: queryNumber(req.query.lat),
        lng: queryNumber(req.query.lng),
        radiusKm: queryNumber(req.query.radiusKm ?? req.query.radius) ?? 25,
        category: queryString(req.query.category, 60),
        page: queryNumber(req.query.page) ?? 1,
        limit: queryNumber(req.query.limit) ?? 12,
      });
      res.json(payload);
    } catch {
      res.status(500).json({
        anchor: null,
        radiusKm: 25,
        results: [],
        pagination: { page: 1, limit: 12, total: 0, hasMore: false },
        error: 'Unable to load hidden gems right now. Please retry.',
      });
    }
  });

  app.get('/api/destinations/photo-resolve', rateLimit(80), async (req, res) => {
    try {
      const name = queryString(req.query.name, 140);
      const location = queryString(req.query.location, 140);
      const preferGoogle = req.query.preferGoogle !== 'false';
      if (!name) {
        res.status(400).json({ images: [], quotaExceeded: false, error: 'Destination name is required.' });
        return;
      }
      const payload = await resolvePhotosByQuery({ name, location, preferGoogle });
      res.json(payload);
    } catch {
      res.status(500).json({ images: [], quotaExceeded: false, error: 'Unable to resolve destination photos.' });
    }
  });

  app.get('/api/destinations', rateLimit(60), async (req, res) => {
    try {
      const filters = parseFilters(req.query);
      const payload = await browseOrSearchDestinations(filters, false);
      res.json(payload);
    } catch {
      res.status(500).json({
        results: [],
        pagination: { page: 1, limit: 12, total: 0, hasMore: false },
        providerError: true,
        error: 'Unable to load global destinations right now.',
      });
    }
  });

  app.get('/api/destinations/:id/nearby', rateLimit(60), async (req, res) => {
    try {
      const id = queryString(req.params.id, 180);
      const kindRaw = queryString(req.query.kind, 24);
      const kind = (
        ['all', 'attractions', 'hotels', 'restaurants'].includes(kindRaw) ? kindRaw : 'all'
      ) as 'all' | 'attractions' | 'hotels' | 'restaurants';
      const providerRaw = queryString(req.query.provider, 16);
      const provider = (
        ['auto', 'google', 'open'].includes(providerRaw) ? providerRaw : 'auto'
      ) as 'auto' | 'google' | 'open';

      const payload = await getNearbyDestinations({
        id,
        lat: queryNumber(req.query.lat),
        lng: queryNumber(req.query.lng),
        name: queryString(req.query.name, 140) || undefined,
        countryCode: queryString(req.query.countryCode, 4) || undefined,
        kind,
        radiusKm: queryNumber(req.query.radiusKm ?? req.query.radius) ?? 25,
        page: queryNumber(req.query.page) ?? 1,
        limit: queryNumber(req.query.limit) ?? 12,
        provider,
      });
      res.json(payload);
    } catch {
      res.status(500).json({
        results: [],
        pagination: { page: 1, limit: 12, total: 0, hasMore: false },
        error: 'Unable to load nearby places right now.',
      });
    }
  });

  app.get('/api/destinations/:id/hidden-gems', rateLimit(60), async (req, res) => {
    try {
      const id = queryString(req.params.id, 180);
      const payload = await getHiddenGemsNear({
        id,
        lat: queryNumber(req.query.lat),
        lng: queryNumber(req.query.lng),
        radiusKm: queryNumber(req.query.radiusKm ?? req.query.radius) ?? 25,
        category: queryString(req.query.category, 60),
        page: queryNumber(req.query.page) ?? 1,
        limit: queryNumber(req.query.limit) ?? 12,
      });
      res.json(payload);
    } catch {
      res.status(500).json({
        anchor: null,
        radiusKm: 25,
        results: [],
        pagination: { page: 1, limit: 12, total: 0, hasMore: false },
        error: 'Unable to load hidden gems for this destination.',
      });
    }
  });

  app.get('/api/destinations/:id/images', rateLimit(60), async (req, res) => {
    try {
      const id = queryString(req.params.id, 180);
      const payload = await getDestinationImages(id);
      res.json(payload);
    } catch {
      res.status(500).json({ images: [], quotaExceeded: false, error: 'Unable to load destination images.' });
    }
  });

  app.get('/api/destinations/:id', rateLimit(80), async (req, res) => {
    try {
      const id = queryString(req.params.id, 180);
      const { destination, quotaExceeded } = await getDestinationById(id);
      if (!destination) {
        res.status(404).json({ error: 'Destination not found.', quotaExceeded });
        return;
      }
      res.json({ destination, quotaExceeded });
    } catch {
      res.status(500).json({ error: 'Unable to load destination details.' });
    }
  });

  // Server-side proxy for Google Places Photo (New) so API keys never appear in client <img> tags
  app.get('/api/places/photo', rateLimit(90), async (req, res) => {
    const photoName = queryString(req.query.name, 820);
    const maxWidthPx = queryNumber(req.query.maxWidthPx) ?? 900;
    const result = await resolveGooglePhotoUri(photoName, maxWidthPx);
    if (!result.photoUri) {
      res.status(result.status).json({
        error: result.quotaExceeded ? 'Google Places photo quota reached.' : 'Photo unavailable.',
        quotaExceeded: result.quotaExceeded,
      });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.redirect(302, result.photoUri);
  });

  // =======================================================================
  // Smart Travel Budget & Multi-Currency Exchange Rate Endpoints
  // =======================================================================

  app.get('/api/currencies', async (_req, res) => {
    try {
      const payload = await listCurrencies();
      res.json(payload);
    } catch {
      res.status(500).json({ error: 'Unable to load currency exchange rates.' });
    }
  });

  app.post('/api/budget/calculate', rateLimit(80), async (req, res) => {
    const parsed = budgetRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your budget calculator inputs (origin, destination, days 1–60, travellers 1–30).',
      });
      return;
    }

    try {
      const input = { ...parsed.data };
      const [originGeo, destGeo] = await Promise.all([
        input.originLat === undefined ? geocodeLocation(input.origin, input.originCountryCode) : null,
        input.destinationLat === undefined
          ? geocodeLocation(input.destination, input.destinationCountryCode)
          : null,
      ]);

      if (originGeo) {
        input.originLat = originGeo.lat;
        input.originLng = originGeo.lng;
        input.originCountryCode = input.originCountryCode || originGeo.countryCode;
      }
      if (destGeo) {
        input.destinationLat = destGeo.lat;
        input.destinationLng = destGeo.lng;
        input.destinationCountryCode = input.destinationCountryCode || destGeo.countryCode;
      }

      const estimate = await calculateSmartBudget(input);
      res.json(estimate);
    } catch {
      res.status(500).json({ error: 'Unable to compute budget estimate right now.' });
    }
  });

  // =======================================================================
  // Global Weather Proxy (supports ANY city or lat/lon worldwide — no ",IN" lock)
  // =======================================================================

  app.get('/api/weather', rateLimit(80), async (req, res) => {
    const city = queryString(req.query.city, 100);
    const countryCode = queryString(req.query.countryCode, 4).toUpperCase();
    let lat = queryNumber(req.query.lat);
    let lon = queryNumber(req.query.lon ?? req.query.lng);

    if (!city && (lat === undefined || lon === undefined)) {
      res.status(400).json({ source: 'error', message: 'City or coordinates parameter is required.' });
      return;
    }

    const apiKey = (process.env.OPENWEATHER_API_KEY || '').trim();
    if (apiKey) {
      try {
        const url = new URL('https://api.openweathermap.org/data/2.5/weather');
        if (lat !== undefined && lon !== undefined) {
          url.searchParams.set('lat', String(lat));
          url.searchParams.set('lon', String(lon));
        } else {
          url.searchParams.set('q', countryCode ? `${city},${countryCode}` : city);
        }
        url.searchParams.set('units', 'metric');
        url.searchParams.set('appid', apiKey);

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const upstream = await fetch(url.toString(), { signal: controller.signal });
        clearTimeout(timer);

        if (upstream.ok) {
          const data = await upstream.json();
          const weatherEntry = Array.isArray(data.weather) && data.weather[0] ? data.weather[0] : {};
          const rainMm =
            data.rain && typeof data.rain['1h'] === 'number'
              ? data.rain['1h']
              : data.rain && typeof data.rain['3h'] === 'number'
                ? data.rain['3h']
                : 0;

          res.json({
            source: 'live',
            provider: 'OpenWeatherMap',
            city: typeof data.name === 'string' ? data.name : city,
            temperatureC: Math.round(Number(data.main?.temp ?? 22)),
            feelsLikeC: Math.round(Number(data.main?.feels_like ?? 22)),
            condition: typeof weatherEntry.main === 'string' ? weatherEntry.main : 'Clear',
            description:
              typeof weatherEntry.description === 'string' ? weatherEntry.description : 'Clear sky',
            humidity: Math.round(Number(data.main?.humidity ?? 58)),
            windKmh: Math.round(Number(data.wind?.speed ?? 3) * 3.6),
            rainChance:
              rainMm > 0
                ? Math.min(95, Math.round(45 + rainMm * 10))
                : Number(data.clouds?.all ?? 20) > 75
                  ? 45
                  : 15,
            rainNote: rainMm > 0 ? `${rainMm.toFixed(1)} mm recent rainfall` : 'No active rain reported',
            fetchedAt: new Date().toISOString(),
          });
          return;
        }
      } catch {
        // Fall through to live global Open-Meteo API
      }
    }

    // Live keyless global forecast via allowlisted Open-Meteo API
    try {
      let resolvedName = city;
      if (lat === undefined || lon === undefined) {
        const geo = await geocodeLocation(city, countryCode || undefined);
        if (geo) {
          lat = geo.lat;
          lon = geo.lng;
          resolvedName = geo.name;
        }
      }
      if (lat !== undefined && lon !== undefined) {
        const meteoUrl = new URL('https://api.open-meteo.com/v1/forecast');
        meteoUrl.searchParams.set('latitude', lat.toFixed(4));
        meteoUrl.searchParams.set('longitude', lon.toFixed(4));
        meteoUrl.searchParams.set(
          'current',
          'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m'
        );
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const meteoRes = await fetch(meteoUrl.toString(), { signal: controller.signal });
        clearTimeout(timer);
        if (meteoRes.ok) {
          const data = (await meteoRes.json()) as {
            current?: {
              temperature_2m?: number;
              apparent_temperature?: number;
              relative_humidity_2m?: number;
              precipitation?: number;
              weather_code?: number;
              wind_speed_10m?: number;
            };
          };
          if (data.current) {
            const wmo = describeWmoCode(Number(data.current.weather_code ?? 1));
            const precip = Number(data.current.precipitation ?? 0);
            res.json({
              source: 'live',
              provider: 'Open-Meteo',
              city: resolvedName || city,
              temperatureC: Math.round(Number(data.current.temperature_2m ?? 20)),
              feelsLikeC: Math.round(Number(data.current.apparent_temperature ?? 20)),
              condition: wmo.condition,
              description: wmo.description,
              humidity: Math.round(Number(data.current.relative_humidity_2m ?? 55)),
              windKmh: Math.round(Number(data.current.wind_speed_10m ?? 10)),
              rainChance: precip > 0 ? Math.max(65, wmo.rainChance) : wmo.rainChance,
              rainNote:
                precip > 0 ? `${precip.toFixed(1)} mm current precipitation` : 'No active rain reported',
              fetchedAt: new Date().toISOString(),
            });
            return;
          }
        }
      }
    } catch {
      // Return explicit fallback status below
    }

    res.json({
      source: 'sample',
      reason: 'Live weather provider is currently unreachable for this location.',
      city,
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      googlePlacesConfigured: Boolean(getGoogleMapsApiKey()),
      weatherConfigured: true,
      countriesCount: COUNTRIES.length,
      statesCount: STATES.length,
      categoriesCount: getTaxonomyCategories().length,
    });
  });

  const httpServer = http.createServer(app);
  let closeVite: (() => Promise<void>) | null = null;

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.get('/sw.js', (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      next();
    });
    app.use(express.static(distDir, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
        return;
      }
      res.status(404).send('Build output missing. Run npm run build.');
    });
  } else {
    // Purge any previously installed service worker & caches in dev preview so
    // stale cached loading shells can never loop on navigation reloads.
    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.send(`self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .then(async (clients) => {
        await self.registration.unregister();
        await Promise.all(
          clients.map((client) =>
            'navigate' in client ? client.navigate(client.url).catch(() => {}) : undefined
          )
        );
      })
  );
});
`);
    });

    const disableHmr = process.env.DISABLE_HMR === 'true';
    let viteMiddleware: express.RequestHandler | null = null;
    const viteReady = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            ws: { server: httpServer },
            hmr: disableHmr ? false : true,
            watch: disableHmr
              ? null
              : { ignored: ['**/.cache/**', '**/.gmp_cache/**', '**/.playwright-cli/**'] },
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        closeVite = () => vite.close();
        viteMiddleware = vite.middlewares;
        return vite.middlewares;
      })
      .catch((err) => {
        console.error('Failed to initialize Vite dev middleware:', err);
        throw err;
      });

    app.use((req, res, next) => {
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      viteReady.then((mw) => mw(req, res, next)).catch(next);
    });
  }

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    httpServer.close(() => {
      Promise.resolve(closeVite ? closeVite() : undefined).finally(() => process.exit(0));
    });
    httpServer.closeIdleConnections?.();
    httpServer.closeAllConnections?.();
    setTimeout(() => process.exit(0), 1500).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  httpServer.on('error', (err) => {
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, HOST, () => {
    console.log(`TravelLite listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start TravelLite server:', err);
  process.exit(1);
});
