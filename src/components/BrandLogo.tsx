import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, onClick }) => {
  const inner = (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width={compact ? 28 : 32}
        height={compact ? 28 : 32}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="#087F8C" />
        <circle cx="32" cy="32" r="20" stroke="#DDF3ED" strokeWidth="2.8" />
        <path d="M42.5 21.5L35.4 35.4L21.5 42.5L28.6 28.6L42.5 21.5Z" fill="#FAF9F4" />
        <path d="M42.5 21.5L35.4 35.4L28.6 28.6L42.5 21.5Z" fill="#FF8066" />
        <circle cx="32" cy="32" r="2.4" fill="#18323B" />
      </svg>
      <span className="font-display text-lg font-semibold tracking-tight text-[#18323B]">
        Travel<span className="text-[#087F8C]">Lite</span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center rounded-lg py-1 text-left transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Go to TravelLite Home"
      >
        {inner}
      </button>
    );
  }

  return inner;
};
