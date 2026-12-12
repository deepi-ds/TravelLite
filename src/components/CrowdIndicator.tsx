import React from 'react';
import type { CrowdLevel } from '../types';

interface CrowdIndicatorProps {
  level: CrowdLevel;
  showSampleTag?: boolean;
  compact?: boolean;
}

const META: Record<CrowdLevel, { label: string; bars: number; activeClass: string; textClass: string }> = {
  low: {
    label: 'Low crowd',
    bars: 1,
    activeClass: 'bg-emerald-600',
    textClass: 'text-emerald-800',
  },
  medium: {
    label: 'Medium crowd',
    bars: 2,
    activeClass: 'bg-amber-500',
    textClass: 'text-amber-800',
  },
  high: {
    label: 'High crowd',
    bars: 3,
    activeClass: 'bg-red-600',
    textClass: 'text-red-800',
  },
};

export const CrowdIndicator: React.FC<CrowdIndicatorProps> = ({
  level,
  showSampleTag = false,
  compact = false,
}) => {
  const info = META[level];

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${compact ? 'text-xs' : 'text-[13px]'}`}
      aria-label={`${info.label}${showSampleTag ? ' (sample pattern)' : ''}`}
    >
      <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
        {[1, 2, 3].map((step) => {
          const height = step === 1 ? 'h-1.5' : step === 2 ? 'h-2.5' : 'h-3';
          return (
            <span
              key={step}
              className={`w-[3px] rounded-xs ${height} ${
                step <= info.bars ? info.activeClass : 'bg-[#18323B]/15'
              }`}
            />
          );
        })}
      </span>
      <span className={`font-medium ${info.textClass}`}>{info.label}</span>
      {showSampleTag && <span className="text-[#5E7680]">(sample)</span>}
    </span>
  );
};
