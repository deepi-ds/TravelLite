import React from 'react';
import { ArrowRight, Cloud, CloudDrizzle, CloudRain, Sun, Wind } from 'lucide-react';
import type { WeatherData } from '../types';

interface WeatherCardProps {
  weather: WeatherData | null;
  loading?: boolean;
  onOpenAssistant?: () => void;
}

export function renderWeatherIcon(condition: string, className = 'w-7 h-7') {
  const c = condition.toLowerCase();
  if (c.includes('rain')) return <CloudRain className={`${className} text-[#087F8C]`} />;
  if (c.includes('drizzle')) return <CloudDrizzle className={`${className} text-[#087F8C]`} />;
  if (c.includes('wind')) return <Wind className={`${className} text-[#087F8C]`} />;
  if (c.includes('cloud') || c.includes('mist') || c.includes('fog')) {
    return <Cloud className={`${className} text-[#087F8C]`} />;
  }
  return <Sun className={`${className} text-[#C4462E]`} />;
}

export const WeatherCard: React.FC<WeatherCardProps> = ({
  weather,
  loading = false,
  onOpenAssistant,
}) => {
  if (loading || !weather) {
    return (
      <div className="bg-white rounded-2xl border border-[#18323B]/8 p-5 animate-pulse">
        <div className="h-3.5 w-28 bg-[#DDF3ED] rounded" />
        <div className="mt-4 h-9 w-24 bg-[#FAF9F4] rounded" />
        <div className="mt-3 h-3.5 w-48 bg-[#FAF9F4] rounded" />
      </div>
    );
  }

  const sourceLabel =
    weather.source === 'live'
      ? 'Live weather'
      : weather.source === 'offline-unavailable'
        ? 'Offline reference'
        : 'Sample weather';

  return (
    <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#5E7680]">
              {sourceLabel}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {weather.city}
            </p>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-display text-3xl font-semibold text-[#18323B] tabular-nums">
                {weather.temperatureC}°C
              </span>
              <span className="text-sm text-[#4A636C] capitalize">{weather.condition}</span>
            </div>
          </div>
          <span className="w-12 h-12 rounded-2xl bg-[#DDF3ED]/75 flex items-center justify-center shrink-0">
            {renderWeatherIcon(weather.condition, 'w-6 h-6')}
          </span>
        </div>

        <p className="mt-2.5 text-sm text-[#4A636C] leading-snug">{weather.description}.</p>

        <div className="mt-3 pt-3 border-t border-[#18323B]/8 grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="block text-[#5E7680]">Rain chance</span>
            <span className="font-semibold text-[#18323B] tabular-nums">{weather.rainChance}%</span>
          </div>
          <div>
            <span className="block text-[#5E7680]">Humidity</span>
            <span className="font-semibold text-[#18323B] tabular-nums">{weather.humidity}%</span>
          </div>
          <div>
            <span className="block text-[#5E7680]">Wind</span>
            <span className="font-semibold text-[#18323B] tabular-nums">{weather.windKmh} km/h</span>
          </div>
        </div>
      </div>

      {onOpenAssistant && (
        <button
          type="button"
          onClick={onOpenAssistant}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#087F8C] hover:text-[#06636E] min-h-[40px] cursor-pointer whitespace-nowrap"
        >
          <span>Outfit & packing assistant</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </section>
  );
};
