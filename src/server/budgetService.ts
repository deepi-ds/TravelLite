import { getCountryByCodeOrName, haversineKm } from './taxonomy.ts';

export type TravelType = 'solo' | 'couple' | 'family' | 'friends' | 'backpacker' | 'luxury';
export type AccommodationTier = 'hostel' | 'budget' | 'mid-range' | 'boutique' | 'luxury';
export type FoodTier = 'street-local' | 'casual' | 'mixed' | 'fine-dining';
export type ActivityTier = 'minimal' | 'balanced' | 'packed' | 'adventure';

export interface BudgetCalculateRequest {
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
  travelType: TravelType;
  accommodation: AccommodationTier;
  food: FoodTier;
  activities: ActivityTier;
  currency: string;
}

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  rateFromUsd: number;
}

export const SUPPORTED_CURRENCIES: Array<{ code: string; name: string; symbol: string; fallbackRate: number }> = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', fallbackRate: 84.5 },
  { code: 'USD', name: 'US Dollar', symbol: '$', fallbackRate: 1 },
  { code: 'EUR', name: 'Euro', symbol: '€', fallbackRate: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', fallbackRate: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', fallbackRate: 153 },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', fallbackRate: 15850 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ', fallbackRate: 0.88 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', fallbackRate: 3.67 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', fallbackRate: 34.5 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', fallbackRate: 1.34 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', fallbackRate: 1.54 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', fallbackRate: 1.4 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', fallbackRate: 1.69 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', fallbackRate: 4.45 },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs ', fallbackRate: 292 },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: 'NPR ', fallbackRate: 135 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', fallbackRate: 1395 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', fallbackRate: 34.8 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', fallbackRate: 18.1 },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD ', fallbackRate: 9.95 },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', fallbackRate: 49.5 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', fallbackRate: 5.85 },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/', fallbackRate: 3.76 },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$', fallbackRate: 20.1 },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr ', fallbackRate: 11.05 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr ', fallbackRate: 10.9 },
];

interface FxCache {
  rates: Record<string, number>;
  source: 'live' | 'indicative-fallback';
  provider: string;
  fetchedAt: string;
  expiresAt: number;
}

const FALLBACK_RATES: Record<string, number> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c.fallbackRate])
);

let fxCache: FxCache | null = null;
const FX_TTL_MS = 6 * 60 * 60 * 1000;

export async function getExchangeRates(): Promise<{
  rates: Record<string, number>;
  source: 'live' | 'cached' | 'indicative-fallback';
  provider: string;
  updatedAt: string;
}> {
  const now = Date.now();
  if (fxCache && fxCache.expiresAt > now) {
    return {
      rates: fxCache.rates,
      source: fxCache.source === 'live' ? 'cached' : 'indicative-fallback',
      provider: fxCache.provider,
      updatedAt: fxCache.fetchedAt,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    // Allowlisted public HTTPS FX endpoint (open.er-api.com)
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);

    if (response.ok) {
      const data = (await response.json()) as { result?: string; rates?: Record<string, unknown> };
      if (data.result === 'success' && data.rates && typeof data.rates.INR === 'number') {
        const sanitized: Record<string, number> = { ...FALLBACK_RATES, USD: 1 };
        for (const [k, v] of Object.entries(data.rates)) {
          if (/^[A-Z]{3}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
            sanitized[k] = v;
          }
        }
        fxCache = {
          rates: sanitized,
          source: 'live',
          provider: 'ExchangeRate-API (open.er-api.com)',
          fetchedAt: new Date().toISOString(),
          expiresAt: now + FX_TTL_MS,
        };
        return {
          rates: sanitized,
          source: 'live',
          provider: fxCache.provider,
          updatedAt: fxCache.fetchedAt,
        };
      }
    }
  } catch {
    // Fall through to indicative baseline rates with explicit disclosure
  }

  return {
    rates: fxCache?.rates ?? FALLBACK_RATES,
    source: 'indicative-fallback',
    provider: 'Offline baseline table',
    updatedAt: fxCache?.fetchedAt ?? new Date().toISOString(),
  };
}

export async function listCurrencies(): Promise<{
  currencies: CurrencyInfo[];
  source: 'live' | 'cached' | 'indicative-fallback';
  provider: string;
  updatedAt: string;
}> {
  const fx = await getExchangeRates();
  return {
    currencies: SUPPORTED_CURRENCIES.map((c) => ({
      code: c.code,
      name: c.name,
      symbol: c.symbol,
      rateFromUsd: Math.round((fx.rates[c.code] ?? c.fallbackRate) * 10000) / 10000,
    })),
    source: fx.source,
    provider: fx.provider,
    updatedAt: fx.updatedAt,
  };
}

const ACCOM_MULTIPLIER: Record<AccommodationTier, number> = {
  hostel: 0.42,
  budget: 0.72,
  'mid-range': 1.0,
  boutique: 1.58,
  luxury: 2.85,
};

const FOOD_MULTIPLIER: Record<FoodTier, number> = {
  'street-local': 0.58,
  casual: 0.88,
  mixed: 1.0,
  'fine-dining': 2.15,
};

const ACTIVITY_MULTIPLIER: Record<ActivityTier, number> = {
  minimal: 0.5,
  balanced: 1.0,
  packed: 1.55,
  adventure: 1.9,
};

const TRAVEL_TYPE_FACTOR: Record<TravelType, { roomDivisor: number; transitFactor: number }> = {
  solo: { roomDivisor: 1, transitFactor: 1.0 },
  couple: { roomDivisor: 1.85, transitFactor: 0.82 },
  family: { roomDivisor: 2.15, transitFactor: 0.85 },
  friends: { roomDivisor: 1.95, transitFactor: 0.8 },
  backpacker: { roomDivisor: 1.0, transitFactor: 0.62 },
  luxury: { roomDivisor: 1.75, transitFactor: 1.65 },
};

function getSeasonalFactor(travelDate?: string): { factor: number; note: string } {
  if (!travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    return { factor: 1.0, note: 'Standard year-round planning factor applied.' };
  }
  const month = Number(travelDate.slice(5, 7));
  if (month === 12 || month === 7 || month === 8) {
    return { factor: 1.15, note: 'Peak-month seasonal uplift (+15% indicative) applied for holiday demand.' };
  }
  if (month === 4 || month === 5 || month === 10 || month === 11) {
    return { factor: 1.06, note: 'Popular travel-window uplift (+6% indicative) applied.' };
  }
  return { factor: 0.94, note: 'Shoulder/off-peak planning adjustment (-6% indicative) applied.' };
}

function estimateRoundTripTransportPerPersonUsd(
  distanceKm: number | null,
  isInternational: boolean,
  originIsLowCost: boolean,
  destIsLowCost: boolean,
  travelType: TravelType
): { usd: number; modeNote: string } {
  const cabinMult = travelType === 'luxury' ? 2.4 : travelType === 'backpacker' ? 0.78 : 1.0;

  if (distanceKm === null) {
    const base = isInternational ? 680 : originIsLowCost && destIsLowCost ? 95 : 220;
    return {
      usd: base * cabinMult,
      modeNote: isInternational
        ? 'Indicative international round-trip estimate (distance unresolved).'
        : 'Indicative domestic intercity estimate (distance unresolved).',
    };
  }

  if (distanceKm < 60) {
    return {
      usd: (originIsLowCost ? 14 : 36) * cabinMult,
      modeNote: `Short regional round trip (~${Math.round(distanceKm)} km each way, bus/train/car estimate).`,
    };
  }
  if (distanceKm <= 450 && !isInternational) {
    const perKm = originIsLowCost ? 0.085 : 0.18;
    return {
      usd: Math.max(originIsLowCost ? 24 : 65, distanceKm * perKm) * cabinMult,
      modeNote: `Regional rail, coach, or road round trip (~${Math.round(distanceKm)} km each way).`,
    };
  }
  if (distanceKm <= 1600) {
    const base = isInternational
      ? 240 + distanceKm * 0.14
      : (originIsLowCost ? 85 : 165) + distanceKm * (originIsLowCost ? 0.055 : 0.11);
    return {
      usd: base * cabinMult,
      modeNote: `Short-haul flight or overnight rail round trip (~${Math.round(distanceKm)} km each way).`,
    };
  }
  if (distanceKm <= 5000) {
    return {
      usd: (320 + distanceKm * 0.095) * cabinMult,
      modeNote: `Medium-haul international round-trip flight estimate (~${Math.round(distanceKm).toLocaleString('en-US')} km each way).`,
    };
  }
  return {
    usd: Math.min(1850, 520 + distanceKm * 0.072) * cabinMult,
    modeNote: `Long-haul international round-trip flight estimate (~${Math.round(distanceKm).toLocaleString('en-US')} km each way).`,
  };
}

function roundForCurrency(amount: number, currency: string): number {
  if (currency === 'JPY' || currency === 'IDR' || currency === 'KRW' || currency === 'INR' || currency === 'LKR' || currency === 'NPR') {
    return Math.round(amount / 10) * 10;
  }
  return Math.round(amount);
}

export async function calculateSmartBudget(input: BudgetCalculateRequest) {
  const days = Math.max(1, Math.min(60, Math.round(input.days)));
  const nights = Math.max(1, days - 1);
  const travellers = Math.max(1, Math.min(30, Math.round(input.travellers)));
  const currency = /^[A-Z]{3}$/.test(input.currency.toUpperCase())
    ? input.currency.toUpperCase()
    : 'INR';

  const fx = await getExchangeRates();
  const rate = fx.rates[currency] ?? FALLBACK_RATES[currency] ?? 1;
  const inrRate = fx.rates.INR ?? 84.5;

  const destCountry = getCountryByCodeOrName(input.destinationCountryCode, input.destination);
  const originCountry = getCountryByCodeOrName(input.originCountryCode, input.origin);
  const baseDailyUsd =
    typeof input.averageDailyUsd === 'number' && input.averageDailyUsd > 10 && input.averageDailyUsd < 1000
      ? input.averageDailyUsd
      : destCountry?.base_daily_usd ?? 98;

  const hasOriginCoords =
    typeof input.originLat === 'number' &&
    typeof input.originLng === 'number' &&
    Number.isFinite(input.originLat) &&
    Number.isFinite(input.originLng);
  const hasDestCoords =
    typeof input.destinationLat === 'number' &&
    typeof input.destinationLng === 'number' &&
    Number.isFinite(input.destinationLat) &&
    Number.isFinite(input.destinationLng);

  const distanceKm =
    hasOriginCoords && hasDestCoords
      ? haversineKm(input.originLat!, input.originLng!, input.destinationLat!, input.destinationLng!)
      : null;

  const isInternational =
    Boolean(originCountry && destCountry && originCountry.country_code !== destCountry.country_code) ||
    (distanceKm !== null && distanceKm > 2400);

  const originIsLowCost = (originCountry?.base_daily_usd ?? 60) <= 68;
  const destIsLowCost = baseDailyUsd <= 68;

  const seasonal = getSeasonalFactor(input.travelDate);
  const typeFactor = TRAVEL_TYPE_FACTOR[input.travelType];
  const roomsNeeded =
    input.accommodation === 'hostel'
      ? travellers
      : Math.max(1, Math.ceil(travellers / typeFactor.roomDivisor));

  const transport = estimateRoundTripTransportPerPersonUsd(
    distanceKm,
    isInternational,
    originIsLowCost,
    destIsLowCost,
    input.travelType
  );

  const accomPerRoomNightUsd = baseDailyUsd * 0.44 * ACCOM_MULTIPLIER[input.accommodation] * seasonal.factor;
  const foodPerPersonDayUsd = baseDailyUsd * 0.24 * FOOD_MULTIPLIER[input.food];
  const entryPerPersonDayUsd = baseDailyUsd * 0.1 * (input.activities === 'minimal' ? 0.6 : 1.05);
  const localTransitPerPersonDayUsd = baseDailyUsd * 0.11 * typeFactor.transitFactor;
  const activitiesPerPersonDayUsd = baseDailyUsd * 0.14 * ACTIVITY_MULTIPLIER[input.activities];

  const buildBreakdown = (scale: number, transportScale: number) => {
    const transportationUsd = transport.usd * travellers * transportScale * seasonal.factor;
    const accommodationUsd = accomPerRoomNightUsd * nights * roomsNeeded * scale;
    const foodUsd = foodPerPersonDayUsd * days * travellers * scale;
    const entryTicketsUsd = entryPerPersonDayUsd * days * travellers * scale;
    const localTransportUsd = localTransitPerPersonDayUsd * days * travellers * scale;
    const activitiesSightseeingUsd = activitiesPerPersonDayUsd * days * travellers * scale;
    const subtotalUsd =
      transportationUsd +
      accommodationUsd +
      foodUsd +
      entryTicketsUsd +
      localTransportUsd +
      activitiesSightseeingUsd;
    const additionalExpensesUsd = subtotalUsd * 0.1;
    const totalUsd = subtotalUsd + additionalExpensesUsd;

    const convert = (usd: number) => roundForCurrency(usd * rate, currency);
    const items = {
      transportation: convert(transportationUsd),
      accommodation: convert(accommodationUsd),
      food: convert(foodUsd),
      entryTickets: convert(entryTicketsUsd),
      localTransport: convert(localTransportUsd),
      activitiesSightseeing: convert(activitiesSightseeingUsd),
      additionalExpenses: convert(additionalExpensesUsd),
    };
    const totalGroup =
      items.transportation +
      items.accommodation +
      items.food +
      items.entryTickets +
      items.localTransport +
      items.activitiesSightseeing +
      items.additionalExpenses;

    return {
      items,
      totalGroup,
      perPerson: roundForCurrency(totalGroup / travellers, currency),
      dailyGroup: roundForCurrency(totalGroup / days, currency),
      dailyPerPerson: roundForCurrency(totalGroup / travellers / days, currency),
      totalUsd: Math.round(totalUsd),
      totalInr: roundForCurrency(totalUsd * inrRate, 'INR'),
    };
  };

  const selected = buildBreakdown(1.0, 1.0);
  const tiers = {
    minimum: buildBreakdown(0.68, 0.8),
    comfortable: buildBreakdown(1.08, 1.0),
    premium: buildBreakdown(1.82, 1.48),
  };

  const localCurrencyCode = destCountry?.currency_code ?? currency;
  const localRate = fx.rates[localCurrencyCode] ?? rate;
  const symbol = SUPPORTED_CURRENCIES.find((c) => c.code === currency)?.symbol ?? `${currency} `;

  return {
    origin: input.origin,
    destination: input.destination,
    destinationCountry: destCountry?.country_name ?? input.destinationCountryCode ?? 'International',
    destinationCountryCode: destCountry?.country_code ?? input.destinationCountryCode ?? '',
    localCurrencyCode,
    localCurrencyEquivalentTotal: roundForCurrency(selected.totalUsd * localRate, localCurrencyCode),
    days,
    nights,
    travellers,
    roomsEstimated: roomsNeeded,
    distanceKm,
    isInternational,
    transportModeNote: transport.modeNote,
    seasonalNote: seasonal.note,
    currency,
    symbol,
    selected,
    tiers,
    exchangeRate: {
      base: 'USD',
      target: currency,
      rate: Math.round(rate * 10000) / 10000,
      source: fx.source,
      provider: fx.provider,
      updatedAt: fx.updatedAt,
    },
    disclaimer:
      'All amounts are indicative planning estimates modeled from regional daily cost baselines and distance — not confirmed live airline, train, hotel, or attraction ticket fares. Verify actual prices before booking.',
  };
}
