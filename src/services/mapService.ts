const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  chennai: { lat: 13.0827, lng: 80.2707 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  coimbatore: { lat: 11.0168, lng: 76.9558 },
  madurai: { lat: 9.9252, lng: 78.1198 },
  trichy: { lat: 10.7905, lng: 78.7047 },
  salem: { lat: 11.6643, lng: 78.146 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  pondicherry: { lat: 11.9416, lng: 79.8083 },
};

export function getConfiguredMapProvider(): 'openstreetmap' | 'google' {
  const configured = (import.meta.env.VITE_MAP_PROVIDER || 'openstreetmap').toLowerCase();
  return configured === 'google' ? 'google' : 'openstreetmap';
}

export function buildExternalMapUrl(label: string, lat?: number, lng?: number): string {
  const provider = getConfiguredMapProvider();
  if (typeof lat === 'number' && typeof lng === 'number') {
    if (provider === 'google') {
      return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=13/${lat}/${lng}`;
  }
  const encoded = encodeURIComponent(`${label}, India`);
  if (provider === 'google') {
    return `https://www.google.com/maps/search/?api=1&query=${encoded}`;
  }
  return `https://www.openstreetmap.org/search?query=${encoded}`;
}

export function estimateDistanceKm(
  fromCity: string,
  target: { lat: number; lng: number }
): number | null {
  const key = fromCity.trim().toLowerCase();
  const origin = Object.entries(CITY_COORDS).find(([city]) => key.includes(city))?.[1];
  if (!origin) return null;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(target.lat - origin.lat);
  const dLng = toRad(target.lng - origin.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(origin.lat)) * Math.cos(toRad(target.lat)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Multiply great-circle distance by ~1.22 for approximate Indian road distance estimate
  return Math.round(R * c * 1.22);
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
