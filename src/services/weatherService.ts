import { SAMPLE_WEATHER_BY_CITY } from '../data/destinations';
import type { OutfitSuggestion, WeatherData } from '../types';

function matchSampleCity(city: string) {
  const normalized = city.trim().toLowerCase();
  const keys = Object.keys(SAMPLE_WEATHER_BY_CITY);
  const found = keys.find(
    (k) => normalized.includes(k.toLowerCase()) || k.toLowerCase().includes(normalized)
  );
  if (found) return SAMPLE_WEATHER_BY_CITY[found];
  return {
    city: city.trim() || 'Regional forecast',
    temperatureC: 27,
    feelsLikeC: 29,
    condition: 'Partly Cloudy',
    description: 'Mild regional weather profile',
    humidity: 68,
    windKmh: 12,
    rainChance: 25,
    rainNote: 'Check a local forecast close to departure',
  };
}

export async function fetchWeatherForCity(
  city: string,
  isOffline: boolean,
  options?: { countryCode?: string; lat?: number; lon?: number }
): Promise<WeatherData> {
  const cleanCity = city.split(',')[0].split('&')[0].trim() || 'Kodaikanal';
  const fallback = matchSampleCity(cleanCity);

  if (isOffline) {
    return {
      ...fallback,
      city: cleanCity,
      source: 'offline-unavailable',
      notice:
        'You are offline. Live weather is not updated without internet access; showing offline reference values.',
      fetchedAt: new Date().toISOString(),
    };
  }

  try {
    const sp = new URLSearchParams({ city: cleanCity });
    if (options?.countryCode) sp.set('countryCode', options.countryCode);
    if (typeof options?.lat === 'number' && Number.isFinite(options.lat)) {
      sp.set('lat', String(options.lat));
    }
    if (typeof options?.lon === 'number' && Number.isFinite(options.lon)) {
      sp.set('lon', String(options.lon));
    }
    const response = await fetch(`/api/weather?${sp.toString()}`);
    if (!response.ok) {
      throw new Error(`Status ${response.status}`);
    }
    const payload = await response.json();
    if (payload && payload.source === 'live') {
      const providerLabel = typeof payload.provider === 'string' ? payload.provider : 'live weather API';
      return {
        city: payload.city || cleanCity,
        temperatureC: payload.temperatureC,
        feelsLikeC: payload.feelsLikeC,
        condition: payload.condition,
        description: payload.description,
        humidity: payload.humidity,
        windKmh: payload.windKmh,
        rainChance: payload.rainChance,
        rainNote: payload.rainNote,
        source: 'live',
        notice: `Live weather via ${providerLabel}.`,
        fetchedAt: payload.fetchedAt || new Date().toISOString(),
      };
    }

    return {
      ...fallback,
      city: cleanCity,
      source: 'sample',
      notice:
        'Sample weather data shown (live weather API key not configured). Verify forecast before departing.',
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return {
      ...fallback,
      city: cleanCity,
      source: 'sample',
      notice:
        'Live weather could not be reached. Displaying clearly labelled sample weather guidance.',
      fetchedAt: new Date().toISOString(),
    };
  }
}

export function buildOutfitSuggestion(weather: WeatherData): OutfitSuggestion {
  const isCool = weather.temperatureC <= 21;
  const isWarm = weather.temperatureC >= 28;
  const isRainLikely =
    weather.rainChance >= 45 ||
    weather.condition.toLowerCase().includes('rain') ||
    weather.condition.toLowerCase().includes('drizzle');
  const isWindy = weather.windKmh >= 22;

  const layers: string[] = [];
  const footwear: string[] = [];
  const accessories: string[] = [];
  const quickPackItems: OutfitSuggestion['quickPackItems'] = [];

  if (isCool) {
    layers.push('Breathable cotton base tee paired with a warm mid-layer fleece or knit sweater');
    layers.push('Packable wind-resistant outer jacket for misty dawn and dusk hours');
    layers.push('Full-length stretch trousers or comfortable walking jeans');
    footwear.push('Closed walking shoes or light trail sneakers with warm socks');
    accessories.push('Light scarf or beanie for ridge viewpoints');
    quickPackItems.push(
      { name: 'Mid-layer fleece or sweater', category: 'Clothing' },
      { name: 'Packable wind-resistant jacket', category: 'Weather Gear' },
      { name: 'Extra pair of warm socks', category: 'Footwear' }
    );
  } else if (isWarm) {
    layers.push('Loose linen or lightweight cotton shirts in pale shades');
    layers.push('Airy cotton trousers, midi skirt, or breathable travel shorts');
    layers.push('Light shawl or overshirt for air-conditioned transit and temple visits');
    footwear.push('Ventilated walking sneakers or cushioned slip-on sandals');
    accessories.push('Wide-brim cap or hat, polarized sunglasses, and SPF 50 sunscreen');
    quickPackItems.push(
      { name: 'Breathable linen or cotton shirts', category: 'Clothing' },
      { name: 'Broad-spectrum sunscreen (SPF 50)', category: 'Health' },
      { name: 'Sunglasses & sun cap', category: 'Weather Gear' }
    );
  } else {
    layers.push('Soft cotton shirt with a light open overshirt or cardigan');
    layers.push('Comfortable chinos or relaxed travel joggers');
    footwear.push('All-day cushioned sneakers suitable for mixed streets and trails');
    accessories.push('Daypack with reusable bottle and lip balm');
    quickPackItems.push(
      { name: 'Light layering cardigan or overshirt', category: 'Clothing' },
      { name: 'Cushioned all-day walking sneakers', category: 'Footwear' }
    );
  }

  if (isRainLikely) {
    layers.push('Quick-dry fabrics instead of heavy denim');
    footwear.push('High-grip water-resistant shoes or travel floaters');
    accessories.push('Compact foldable umbrella, poncho, and zip pouch for phone & electronics');
    quickPackItems.push(
      { name: 'Compact poncho or rain shell', category: 'Weather Gear' },
      { name: 'Waterproof phone & charger zip pouch', category: 'Essentials' }
    );
  }

  if (isWindy) {
    accessories.push('Secure sunglasses strap and light windproof layer for coastal gusts');
    quickPackItems.push({ name: 'Windproof light shell', category: 'Weather Gear' });
  }

  const summary = isCool && isRainLikely
    ? 'Cool, damp highland conditions call for warm insulating layers under water-repellent outerwear.'
    : isCool
      ? 'Crisp, cool temperatures are best handled with easy-to-remove layers between misty mornings and sunny midday.'
      : isWarm && isRainLikely
        ? 'Warm humid air with passing showers — wear quick-dry cottons and keep compact rain protection within reach.'
        : isWarm
          ? 'Bright warm weather favours lightweight natural fabrics, sun protection, and steady hydration.'
          : 'Comfortable temperate weather — light casual layers keep you ready from morning walks to breezy evenings.';

  return {
    summary,
    layers,
    footwear,
    accessories,
    quickPackItems,
  };
}
