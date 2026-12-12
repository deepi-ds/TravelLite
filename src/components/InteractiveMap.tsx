import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ArrowRight, ExternalLink, MapPin, WifiOff } from 'lucide-react';
import {
  formatLocationLine,
  safeHref,
  type GlobalDestination,
} from '../services/globalDestinationService';

export type MapLayerFilter = 'all' | 'destination' | 'attraction' | 'hidden_gem' | 'hotel' | 'restaurant';

interface InteractiveMapProps {
  primaryPlace?: GlobalDestination | null;
  places: GlobalDestination[];
  center?: { lat: number; lng: number };
  zoom?: number;
  heightClassName?: string;
  isOffline?: boolean;
  onOpenDetails: (place: GlobalDestination) => void;
  showLayerFilter?: boolean;
}

const PIN_STYLES: Record<
  GlobalDestination['place_kind'] | 'primary',
  { bg: string; border: string; glyph: string; label: string; dotClass: string }
> = {
  primary: { bg: '#087F8C', border: '#054E56', glyph: '#FFFFFF', label: 'Selected', dotClass: 'bg-[#087F8C]' },
  destination: { bg: '#087F8C', border: '#06636E', glyph: '#FFFFFF', label: 'Destinations', dotClass: 'bg-[#087F8C]' },
  attraction: { bg: '#18323B', border: '#0D1E24', glyph: '#DDF3ED', label: 'Attractions', dotClass: 'bg-[#18323B]' },
  hidden_gem: { bg: '#C4462E', border: '#8E2E1C', glyph: '#FFFFFF', label: 'Hidden gems', dotClass: 'bg-[#C4462E]' },
  hotel: { bg: '#3B5998', border: '#263C6B', glyph: '#FFFFFF', label: 'Hotels', dotClass: 'bg-[#3B5998]' },
  restaurant: { bg: '#B45309', border: '#78350F', glyph: '#FFFFFF', label: 'Restaurants', dotClass: 'bg-[#B45309]' },
};

const BoundsController: React.FC<{
  boundsKey: string;
  points: Array<{ lat: number; lng: number }>;
  fallbackCenter: { lat: number; lng: number };
  fallbackZoom: number;
}> = ({ boundsKey, points, fallbackCenter, fallbackZoom }) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map) return;
    if (points.length >= 2 && coreLib?.LatLngBounds) {
      const bounds = new coreLib.LatLngBounds();
      for (const pt of points.slice(0, 40)) {
        bounds.extend(pt);
      }
      map.fitBounds(bounds, { top: 44, right: 36, bottom: 44, left: 36 });
    } else {
      map.setCenter(fallbackCenter);
      map.setZoom(fallbackZoom);
    }
    // Depend only on primitive serialized boundsKey and coreLib readiness to prevent camera reset jitter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, coreLib, boundsKey]);

  return null;
};

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  primaryPlace,
  places,
  center,
  zoom = 11,
  heightClassName = 'h-[380px] sm:h-[440px]',
  isOffline = false,
  onOpenDetails,
  showLayerFilter = true,
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [layer, setLayer] = useState<MapLayerFilter>('all');
  const [activeMarker, setActiveMarker] = useState<GlobalDestination | null>(null);

  const combined = useMemo(() => {
    const dict: Record<string, GlobalDestination> = {};
    if (primaryPlace) dict[primaryPlace.id] = primaryPlace;
    for (const p of places) {
      if (Number.isFinite(p.latitude) && Number.isFinite(p.longitude)) {
        dict[p.id] = p;
      }
    }
    return Object.values(dict);
  }, [primaryPlace, places]);

  const visiblePlaces = useMemo(() => {
    return combined.filter((p) => {
      if (primaryPlace && p.id === primaryPlace.id) return true;
      if (layer === 'all') return true;
      if (layer === 'hidden_gem') return p.is_hidden_gem || p.place_kind === 'hidden_gem';
      return p.place_kind === layer;
    });
  }, [combined, primaryPlace, layer]);

  const counts = useMemo(() => {
    const c: Record<MapLayerFilter, number> = {
      all: combined.length,
      destination: 0,
      attraction: 0,
      hidden_gem: 0,
      hotel: 0,
      restaurant: 0,
    };
    for (const p of combined) {
      if (p.place_kind === 'destination') c.destination += 1;
      else if (p.place_kind === 'hotel') c.hotel += 1;
      else if (p.place_kind === 'restaurant') c.restaurant += 1;
      else if (p.is_hidden_gem || p.place_kind === 'hidden_gem') c.hidden_gem += 1;
      else c.attraction += 1;
    }
    return c;
  }, [combined]);

  const resolvedCenter = useMemo(() => {
    if (primaryPlace) return { lat: primaryPlace.latitude, lng: primaryPlace.longitude };
    if (center) return center;
    if (visiblePlaces[0]) return { lat: visiblePlaces[0].latitude, lng: visiblePlaces[0].longitude };
    return { lat: 20.5937, lng: 78.9629 };
  }, [primaryPlace, center, visiblePlaces]);

  const points = useMemo(
    () => visiblePlaces.map((p) => ({ lat: p.latitude, lng: p.longitude })),
    [visiblePlaces]
  );

  const boundsKey = useMemo(
    () =>
      `${primaryPlace?.id || ''}|${layer}|${visiblePlaces
        .slice(0, 30)
        .map((p) => p.id)
        .join(',')}|${resolvedCenter.lat.toFixed(3)},${resolvedCenter.lng.toFixed(3)}`,
    [primaryPlace?.id, layer, visiblePlaces, resolvedCenter.lat, resolvedCenter.lng]
  );

  const layerTabs: Array<{ key: MapLayerFilter; label: string }> = [
    { key: 'all', label: `All (${counts.all})` },
    ...(counts.attraction > 0 ? [{ key: 'attraction' as const, label: `Attractions (${counts.attraction})` }] : []),
    ...(counts.hidden_gem > 0 ? [{ key: 'hidden_gem' as const, label: `Hidden gems (${counts.hidden_gem})` }] : []),
    ...(counts.hotel > 0 ? [{ key: 'hotel' as const, label: `Hotels (${counts.hotel})` }] : []),
    ...(counts.restaurant > 0 ? [{ key: 'restaurant' as const, label: `Restaurants (${counts.restaurant})` }] : []),
  ];

  const externalMapUrl = safeHref(
    primaryPlace?.google_maps_uri ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${resolvedCenter.lat},${resolvedCenter.lng}`
      )}`
  );

  return (
    <div className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden">
      {showLayerFilter && layerTabs.length > 1 && (
        <div className="px-4 py-3 border-b border-[#18323B]/8 flex flex-wrap items-center justify-between gap-2.5 bg-[#FAF9F4]/60">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="Filter map pins">
            {layerTabs.map((tab) => {
              const active = layer === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setLayer(tab.key);
                    setActiveMarker(null);
                  }}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#087F8C] text-white'
                      : 'bg-white text-[#4A636C] border border-[#18323B]/10 hover:text-[#18323B]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {externalMapUrl && (
            <a
              href={externalMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#087F8C] hover:underline whitespace-nowrap"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {isOffline ? (
        <div className={`${heightClassName} w-full bg-[#FAF9F4] flex flex-col items-center justify-center p-6 text-center`}>
          <WifiOff className="w-7 h-7 text-[#5E7680] mb-2" />
          <p className="font-display text-base font-semibold text-[#18323B]">
            Interactive map paused while offline
          </p>
          <p className="mt-1 text-xs text-[#5E7680] max-w-sm">
            Reconnect to browse live Google Maps tiles and click markers around {primaryPlace?.destination_name || 'your search'}.
          </p>
        </div>
      ) : !apiKey ? (
        <div className={`${heightClassName} w-full bg-[#FAF9F4] flex flex-col items-center justify-center p-6 text-center`}>
          <MapPin className="w-7 h-7 text-[#087F8C] mb-2" />
          <p className="font-display text-base font-semibold text-[#18323B]">
            Google Maps display key pending
          </p>
          <p className="mt-1 text-xs text-[#4A636C] max-w-md tabular-nums">
            Coordinates ready at {resolvedCenter.lat.toFixed(4)}°, {resolvedCenter.lng.toFixed(4)}° ({visiblePlaces.length}{' '}
            {visiblePlaces.length === 1 ? 'location' : 'locations'}). Open the map directly in Google Maps below to inspect pins and directions.
          </p>
          {externalMapUrl && (
            <a
              href={externalMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E]"
            >
              <span>View coordinates on Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      ) : (
        <div className={`${heightClassName} w-full relative`}>
          <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="US">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={resolvedCenter}
              defaultZoom={zoom}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
              onClick={() => setActiveMarker(null)}
            >
              <BoundsController
                boundsKey={boundsKey}
                points={points}
                fallbackCenter={resolvedCenter}
                fallbackZoom={zoom}
              />

              {visiblePlaces.map((place) => {
                const isPrimary = Boolean(primaryPlace && place.id === primaryPlace.id);
                const styleKey = isPrimary
                  ? 'primary'
                  : place.is_hidden_gem && place.place_kind !== 'hotel' && place.place_kind !== 'restaurant'
                    ? 'hidden_gem'
                    : place.place_kind;
                const pin = PIN_STYLES[styleKey] || PIN_STYLES.attraction;
                return (
                  <AdvancedMarker
                    key={place.id}
                    position={{ lat: place.latitude, lng: place.longitude }}
                    title={place.destination_name}
                    zIndex={isPrimary ? 40 : activeMarker?.id === place.id ? 35 : 10}
                    onClick={() => setActiveMarker(place)}
                  >
                    <Pin
                      background={pin.bg}
                      borderColor={pin.border}
                      glyphColor={pin.glyph}
                      scale={isPrimary ? 1.25 : 0.95}
                    />
                  </AdvancedMarker>
                );
              })}

              {activeMarker && (
                <InfoWindow
                  position={{ lat: activeMarker.latitude, lng: activeMarker.longitude }}
                  onCloseClick={() => setActiveMarker(null)}
                  pixelOffset={[0, -34]}
                >
                  <div className="max-w-[230px] p-0.5 text-[#18323B] space-y-1.5">
                    <p className="font-semibold text-sm leading-snug">
                      {activeMarker.destination_name}
                    </p>
                    <p className="text-xs text-[#4A636C]">
                      {activeMarker.category_name}
                      {activeMarker.distance_km !== null && (
                        <>
                          <span className="mx-1">·</span>
                          <span className="tabular-nums">{activeMarker.distance_km} km away</span>
                        </>
                      )}
                    </p>
                    <p className="text-[11px] text-[#5E7680] line-clamp-2">
                      {formatLocationLine(activeMarker)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenDetails(activeMarker)}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#087F8C] hover:text-[#06636E] cursor-pointer"
                    >
                      <span>View details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>
        </div>
      )}

      {/* Compact Color Legend */}
      <div className="px-4 py-2.5 border-t border-[#18323B]/8 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5E7680]">
        {(['destination', 'attraction', 'hidden_gem', 'hotel', 'restaurant'] as const).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${PIN_STYLES[k].dotClass}`} aria-hidden="true" />
            <span>{PIN_STYLES[k].label}</span>
          </span>
        ))}
        <span className="ml-auto hidden sm:inline">Click any pin for quick preview & details</span>
      </div>
    </div>
  );
};
