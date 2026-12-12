import React, { useEffect, useState } from 'react';
import { Info, Plus, RefreshCw, Search, WifiOff } from 'lucide-react';
import { PackingChecklist } from '../components/PackingChecklist';
import { renderWeatherIcon } from '../components/WeatherCard';
import { SAMPLE_WEATHER_BY_CITY } from '../data/destinations';
import { buildOutfitSuggestion, fetchWeatherForCity } from '../services/weatherService';
import type { PackingItem, WeatherData } from '../types';

interface WeatherAssistantProps {
  initialCity: string;
  isOffline: boolean;
  packingItems: PackingItem[];
  onAddPackingItem: (name: string, category: PackingItem['category']) => void;
  onTogglePackingItem: (id: string) => void;
  onRemovePackingItem: (id: string) => void;
  onClearPacked: () => void;
  onNotify: (text: string) => void;
}

const PRESET_CITIES = Object.keys(SAMPLE_WEATHER_BY_CITY);

export const WeatherAssistant: React.FC<WeatherAssistantProps> = ({
  initialCity,
  isOffline,
  packingItems,
  onAddPackingItem,
  onTogglePackingItem,
  onRemovePackingItem,
  onClearPacked,
  onNotify,
}) => {
  const [city, setCity] = useState(initialCity || 'Kodaikanal');
  const [customInput, setCustomInput] = useState('');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (target: string) => {
    setLoading(true);
    const data = await fetchWeatherForCity(target, isOffline);
    setWeather(data);
    setLoading(false);
  };

  useEffect(() => {
    void load(city);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, isOffline]);

  const outfit = weather ? buildOutfitSuggestion(weather) : null;
  const existingNames = new Set(packingItems.map((i) => i.name.toLowerCase()));

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim();
    if (!cleaned) return;
    setCity(cleaned);
    setCustomInput('');
  };

  const handleAddAllSuggested = () => {
    if (!outfit) return;
    let added = 0;
    for (const item of outfit.quickPackItems) {
      if (!existingNames.has(item.name.toLowerCase())) {
        onAddPackingItem(item.name, item.category);
        added++;
      }
    }
    onNotify(
      added > 0
        ? `Added ${added} suggested ${added === 1 ? 'item' : 'items'} to your checklist.`
        : 'All suggested items are already on your checklist.'
    );
  };

  return (
    <div className="space-y-6 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
          Weather & outfit assistant
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Check conditions for your stop, review tailored clothing notes, and check off your offline packing list.
        </p>
      </div>

      {/* City Picker */}
      <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 space-y-3">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5E7680] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="Check another Indian city (e.g., Ooty, Jaipur, Kochi)..."
              aria-label="Search city weather"
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] text-sm text-[#18323B]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] cursor-pointer whitespace-nowrap"
          >
            Check weather
          </button>
          <button
            type="button"
            onClick={() => void load(city)}
            aria-label="Refresh weather"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[#18323B]/15 text-sm text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="sm:hidden lg:inline">Refresh</span>
          </button>
        </form>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {PRESET_CITIES.map((preset) => {
            const active = preset.toLowerCase() === city.toLowerCase();
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setCity(preset)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#DDF3ED] text-[#06636E]'
                    : 'bg-[#FAF9F4] text-[#4A636C] hover:text-[#18323B]'
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-5">
          {weather && (
            <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#5E7680]">
                    {weather.source === 'live'
                      ? 'Live weather API'
                      : weather.source === 'offline-unavailable'
                        ? 'Offline sample reference'
                        : 'Sample demonstration weather'}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-[#18323B]">
                    {weather.city}
                  </h2>
                  <p className="text-sm text-[#4A636C] mt-0.5 capitalize">{weather.description}</p>
                </div>
                <span className="w-14 h-14 rounded-2xl bg-[#DDF3ED]/75 flex items-center justify-center shrink-0">
                  {renderWeatherIcon(weather.condition, 'w-7 h-7')}
                </span>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="font-display text-5xl font-semibold text-[#18323B] tabular-nums">
                  {weather.temperatureC}°C
                </span>
                <span className="text-sm text-[#5E7680] tabular-nums">
                  Feels like {weather.feelsLikeC}°C
                </span>
              </div>

              <dl className="grid grid-cols-3 gap-4 pt-4 border-t border-[#18323B]/8 text-sm">
                <div>
                  <dt className="text-xs text-[#5E7680]">Rain chance</dt>
                  <dd className="font-semibold text-[#18323B] tabular-nums mt-0.5">
                    {weather.rainChance}%
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5E7680]">Humidity</dt>
                  <dd className="font-semibold text-[#18323B] tabular-nums mt-0.5">
                    {weather.humidity}%
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5E7680]">Wind speed</dt>
                  <dd className="font-semibold text-[#18323B] tabular-nums mt-0.5">
                    {weather.windKmh} km/h
                  </dd>
                </div>
              </dl>

              <p className="text-sm text-[#18323B]">{weather.rainNote}.</p>

              <div className="rounded-xl bg-[#FAF9F4] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#4A636C]">
                {weather.source === 'offline-unavailable' ? (
                  <WifiOff className="w-4 h-4 text-[#C4462E] shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
                )}
                <span>{weather.notice}</span>
              </div>
            </section>
          )}

          {outfit && (
            <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-semibold text-[#18323B]">
                  Suggested outfit for {city}
                </h2>
                <button
                  type="button"
                  onClick={handleAddAllSuggested}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F8C] hover:underline min-h-[36px] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add all to checklist</span>
                </button>
              </div>
              <p className="text-sm text-[#4A636C] leading-relaxed">{outfit.summary}</p>

              <div className="space-y-4 pt-2 border-t border-[#18323B]/8 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-[#18323B]">Clothing layers</h3>
                  <ul className="mt-1.5 space-y-1 text-[#4A636C]">
                    {outfit.layers.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span className="text-[#087F8C]" aria-hidden="true">·</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#18323B]">Footwear</h3>
                  <ul className="mt-1.5 space-y-1 text-[#4A636C]">
                    {outfit.footwear.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span className="text-[#087F8C]" aria-hidden="true">·</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#18323B]">Accessories & rain gear</h3>
                  <ul className="mt-1.5 space-y-1 text-[#4A636C]">
                    {outfit.accessories.map((line) => (
                      <li key={line} className="flex gap-2">
                        <span className="text-[#087F8C]" aria-hidden="true">·</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-3 border-t border-[#18323B]/8 flex flex-wrap gap-2">
                {outfit.quickPackItems.map((item) => {
                  const exists = existingNames.has(item.name.toLowerCase());
                  return (
                    <button
                      key={item.name}
                      type="button"
                      disabled={exists}
                      onClick={() => {
                        onAddPackingItem(item.name, item.category);
                        onNotify(`Added "${item.name}" to packing list.`);
                      }}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                        exists
                          ? 'bg-[#FAF9F4] text-[#5E7680] cursor-default'
                          : 'bg-[#DDF3ED] text-[#06636E] hover:bg-[#087F8C] hover:text-white cursor-pointer'
                      }`}
                    >
                      {!exists && <Plus className="w-3.5 h-3.5" />}
                      <span>{exists ? `Added: ${item.name}` : item.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <div className="lg:col-span-6">
          <PackingChecklist
            items={packingItems}
            onAdd={onAddPackingItem}
            onToggle={onTogglePackingItem}
            onRemove={onRemovePackingItem}
            onClearPacked={onClearPacked}
          />
        </div>
      </div>
    </div>
  );
};
