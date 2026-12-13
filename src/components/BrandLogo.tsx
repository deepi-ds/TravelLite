import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  size?: 'compact' | 'default' | 'hero';
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  size,
  onClick,
}) => {
  const resolvedSize = size ?? (compact ? 'compact' : 'default');

  const sizeClasses =
    resolvedSize === 'hero'
      ? 'h-20 sm:h-24 w-auto max-w-full'
      : resolvedSize === 'compact'
        ? 'h-10 sm:h-11 w-auto'
        : 'h-16 w-auto max-w-[198px]';

  const inner = (
    <span className="inline-flex items-center whitespace-nowrap shrink-0">
      <img
        src="/brand-logo.png"
        alt="TravelLite — Plan Smarter. Travel Better. Remember Forever."
        className={`${sizeClasses} object-contain object-left select-none`}
        decoding="async"
      />
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center rounded-lg py-0.5 text-left transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Go to TravelLite Home"
      >
        {inner}
      </button>
    );
  }

  return inner;
};
