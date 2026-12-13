import React, { useMemo, useState } from 'react';
import { Clock, Info, WifiOff } from 'lucide-react';
import { CrowdIndicator } from '../components/CrowdIndicator';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { getCrowdProfileFor } from '../data/destinations';
import type { CrowdLevel, Destination } from '../types';

interface CrowdPredictorProps {
  destinations: Destination[];
  isOffline: boolean;
  onSelectDestination: (destination: Destination) => void;
}

const BAR_COLOR: Record<CrowdLevel, string> = {
  low: 'bg-emerald-600',
  medium: 'bg-amber-500',
  high: 'bg-red-600',
};

export const CrowdPredictor: React.FC<CrowdPredictorProps> = ({
  destinations,
  isOffline,
  onSelectDestination,
}) => {
  const [levelFilter, setLevelFilter] = useState<CrowdLevel | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(destinations[0]?.id ?? 'kodaikanal');

  const filtered = useMemo(() => {
    if (levelFilter === 'all') return destinations;
    return destinations.filter((d) => d.crowdLevel === levelFilter);
  }, [destinations, levelFilter]);

  const activeDestination =
    destinations.find((d) => d.id === selectedId) ?? filtered[0] ?? destinations[0];
  const profile = activeDestination ? getCrowdProfileFor(activeDestination) : null;

  return (
    <div className="space-y-6 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
          Crowd guide & quieter hours
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Plan around midday tour-bus peaks and discover calmer nearby alternatives.
        </p>
      </div>

      {/* Honest disclaimer */}
      <div className="rounded-2xl bg-[#DDF3ED]/65 border border-[#087F8C]/15 px-4 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-[#18323B]">
        {isOffline ? (
          <WifiOff className="w-4 h-4 text-[#C4462E] shrink-0 mt-0.5" />
        ) : (
          <Info className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
        )}
        <p className="leading-relaxed">
          {isOffline
            ? 'Offline mode is active. Live crowd updates are unavailable offline — showing saved demonstration visitor patterns only.'
            : 'Demonstration data notice: All crowd indicators below represent typical sample seasonal patterns for prototype illustration, not live footfall tracking or scientific predictions.'}
        </p>
      </div>

      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#18323B]/8" role="tablist">
        {(
          [
            { id: 'all', label: `All (${destinations.length})` },
            { id: 'low', label: 'Low crowd' },
            { id: 'medium', label: 'Medium crowd' },
            { id: 'high', label: 'High crowd' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={levelFilter === tab.id}
            onClick={() => setLevelFilter(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              levelFilter === tab.id
                ? 'bg-[#087F8C] text-white'
                : 'text-[#5E7680] hover:text-[#18323B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#18323B]/8 divide-y divide-[#18323B]/8 overflow-hidden">
          {filtered.map((dest) => {
            const active = dest.id === activeDestination?.id;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => setSelectedId(dest.id)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer min-h-[62px] ${
                  active ? 'bg-[#DDF3ED]/55' : 'hover:bg-[#FAF9F4]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#18323B] truncate">{dest.name}</p>
                  <p className="text-xs text-[#5E7680] truncate">{dest.location}, {dest.state}</p>
                </div>
                <CrowdIndicator level={dest.crowdLevel} compact />
              </button>
            );
          })}
        </div>

        {activeDestination && profile && (
          <section className="lg:col-span-7 bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden">
            <div className="aspect-[16/8] w-full overflow-hidden">
              <DestinationArtwork
                src={activeDestination.image}
                alt={activeDestination.name}
                variant={activeDestination.artworkVariant}
                subtitle={activeDestination.location}
                resolveQuery={activeDestination.name.split('&')[0].trim()}
                resolveLocation={activeDestination.state}
                enableLiveResolve={!isOffline}
                className="w-full h-full"
              />
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#5E7680]">
                    Sample pattern · {activeDestination.state}
                  </p>
                  <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-semibold text-[#18323B]">
                    {activeDestination.name}
                  </h2>
                </div>
                <CrowdIndicator level={profile.currentDemoLevel} showSampleTag />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#18323B]/8 text-sm">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs text-[#5E7680]">Suggested quieter window</span>
                    <span className="font-semibold text-[#18323B]">{profile.quietWindow}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="block text-xs text-[#5E7680]">Typical busiest hours</span>
                    <span className="font-semibold text-[#18323B]">{profile.peakWindow}</span>
                  </div>
                </div>
                <div>
                  <span className="block text-xs text-[#5E7680] mb-1">Weekdays (sample)</span>
                  <CrowdIndicator level={profile.weekdayPattern} compact />
                </div>
                <div>
                  <span className="block text-xs text-[#5E7680] mb-1">Weekends & holidays (sample)</span>
                  <CrowdIndicator level={profile.weekendPattern} compact />
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#18323B] mb-3">
                  Illustrative time-of-day visitor pattern
                </h3>
                <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-36 pt-3">
                  {profile.hourlyScores.map((slot) => (
                    <div key={slot.label} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div className="w-full max-w-[44px] h-24 rounded-lg bg-[#FAF9F4] flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-md transition-all duration-300 ${BAR_COLOR[slot.level]}`}
                          style={{ height: `${slot.fill}%` }}
                          title={`${slot.label}: ${slot.level} crowd (sample)`}
                        />
                      </div>
                      <span className="text-[11px] text-[#5E7680] tabular-nums whitespace-nowrap">
                        {slot.label}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-sm text-[#4A636C]">{profile.tip}</p>
              </div>

              <div className="pt-4 border-t border-[#18323B]/8">
                <h3 className="text-sm font-semibold text-[#18323B] mb-2.5">
                  Less-crowded nearby alternatives
                </h3>
                <ul className="divide-y divide-[#18323B]/8">
                  {profile.nearbyAlternatives.map((alt) => (
                    <li key={alt.name} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <span className="font-medium text-[#18323B]">{alt.name}</span>
                        <span className="ml-2 text-xs text-[#5E7680] tabular-nums">
                          ~{alt.distanceKm} km away
                        </span>
                      </div>
                      <CrowdIndicator level={alt.typicalLevel} compact />
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectDestination(activeDestination)}
                className="min-h-[42px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-sm font-semibold hover:bg-[#087F8C] hover:text-white transition-colors cursor-pointer"
              >
                Open destination guide
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
