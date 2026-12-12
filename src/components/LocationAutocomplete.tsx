import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import {
  fetchAutocomplete,
  type AutocompleteSuggestion,
} from '../services/globalDestinationService';

interface LocationAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelectSuggestion?: (suggestion: AutocompleteSuggestion) => void;
  onSubmit?: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  inputClassName?: string;
  id?: string;
  showSearchIcon?: boolean;
}

export const LocationAutocomplete: React.FC<LocationAutocompleteProps> = ({
  value,
  onChange,
  onSelectSuggestion,
  onSubmit,
  placeholder = 'Search any city, state, country, or landmark...',
  ariaLabel = 'Search location',
  disabled = false,
  inputClassName = '',
  id,
  showSearchIcon = true,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastFetchedRef = useRef('');

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();
    if (disabled || !open || trimmed.length < 2) {
      if (trimmed.length < 2) setSuggestions([]);
      setLoading(false);
      return;
    }
    if (trimmed.toLowerCase() === lastFetchedRef.current) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetchAutocomplete(trimmed, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            lastFetchedRef.current = trimmed.toLowerCase();
            setSuggestions(res.suggestions || []);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            lastFetchedRef.current = trimmed.toLowerCase();
            setLoading(false);
          }
        });
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open, disabled]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter' && onSubmit) {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      {showSearchIcon && (
        <Search className="w-4 h-4 text-[#5E7680] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      )}
      <input
        id={id}
        type="text"
        value={value}
        disabled={disabled}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          lastFetchedRef.current = '';
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full min-h-[44px] ${showSearchIcon ? 'pl-10' : 'pl-3.5'} pr-9 rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] text-sm text-[#18323B] placeholder:text-[#5E7680] focus:outline-none focus:border-[#087F8C] ${inputClassName}`}
      />
      {loading ? (
        <Loader2 className="w-4 h-4 text-[#087F8C] animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      ) : value ? (
        <button
          type="button"
          onClick={() => {
            lastFetchedRef.current = '';
            onChange('');
            setSuggestions([]);
            setOpen(false);
          }}
          aria-label="Clear location input"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#5E7680] hover:text-[#18323B] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      ) : null}

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          aria-label="Location suggestions"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-2xl bg-white border border-[#18323B]/12 shadow-xl overflow-hidden max-h-72 overflow-y-auto divide-y divide-[#18323B]/6"
        >
          {suggestions.map((s) => (
            <li key={s.id} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  lastFetchedRef.current = s.label.toLowerCase();
                  onChange(s.label);
                  setOpen(false);
                  if (onSelectSuggestion) {
                    onSelectSuggestion(s);
                  } else if (onSubmit) {
                    onSubmit(s.label);
                  }
                }}
                className="w-full flex items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-[#DDF3ED]/45 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-[#18323B] truncate">
                    {s.label}
                  </span>
                  {s.secondaryText && (
                    <span className="block text-xs text-[#5E7680] truncate">
                      {s.secondaryText}
                    </span>
                  )}
                </span>
                {s.countryCode && (
                  <span className="text-[11px] font-medium text-[#5E7680] shrink-0 mt-0.5 tabular-nums">
                    {s.countryCode}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
