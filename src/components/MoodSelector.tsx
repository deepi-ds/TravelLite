import React from 'react';
import { Camera, Compass, Feather, Heart, PartyPopper, Utensils } from 'lucide-react';
import type { TravelMood } from '../types';

interface MoodSelectorProps {
  selected: TravelMood | '';
  onChange: (mood: TravelMood) => void;
  compact?: boolean;
}

const MOOD_ITEMS: Array<{
  mood: TravelMood;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { mood: 'Peaceful', hint: 'Quiet ridges & lakes', icon: Feather },
  { mood: 'Adventure', hint: 'Trails & cascades', icon: Compass },
  { mood: 'Romantic', hint: 'Scenic slow retreats', icon: Heart },
  { mood: 'Fun', hint: 'Lively group outings', icon: PartyPopper },
  { mood: 'Photography', hint: 'Light & architecture', icon: Camera },
  { mood: 'Food Exploration', hint: 'Heirloom local eats', icon: Utensils },
];

export const MoodSelector: React.FC<MoodSelectorProps> = ({
  selected,
  onChange,
  compact = false,
}) => {
  return (
    <div
      className={
        compact
          ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5'
          : 'grid grid-cols-2 sm:grid-cols-3 gap-3'
      }
      role="radiogroup"
      aria-label="Select travel mood"
    >
      {MOOD_ITEMS.map(({ mood, hint, icon: Icon }) => {
        const active = selected === mood;
        return (
          <button
            key={mood}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(mood)}
            className={`flex flex-col items-start text-left rounded-2xl border transition-colors cursor-pointer ${
              compact ? 'p-3.5 min-h-[76px]' : 'p-4 min-h-[92px]'
            } ${
              active
                ? 'bg-[#087F8C] border-[#087F8C] text-white'
                : 'bg-white border-[#18323B]/10 text-[#18323B] hover:bg-[#DDF3ED]/45'
            }`}
          >
            <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#DDF3ED]' : 'text-[#087F8C]'}`} />
            <span className="mt-2.5 text-sm font-semibold leading-tight">{mood}</span>
            {!compact && (
              <span className={`mt-0.5 text-xs ${active ? 'text-white/80' : 'text-[#5E7680]'}`}>
                {hint}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
