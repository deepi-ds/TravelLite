import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import {
  resolveDestinationPhotos,
  type DestinationImageRecord,
} from '../services/globalDestinationService';
import type { ArtworkVariant } from '../types';

export interface DestinationArtworkProps {
  src?: string;
  fallbackSrcs?: string[];
  imageRecords?: DestinationImageRecord[];
  alt: string;
  variant?: ArtworkVariant;
  subtitle?: string;
  className?: string;
  imgClassName?: string;
  resolveQuery?: string;
  resolveLocation?: string;
  enableLiveResolve?: boolean;
  attribution?: string;
  showAttribution?: boolean;
  heroMode?: boolean;
  eager?: boolean;
  onActiveAttributionChange?: (attribution: string) => void;
}

interface CandidateItem {
  url: string;
  attribution: string;
}

export const DestinationArtwork: React.FC<DestinationArtworkProps> = ({
  src,
  fallbackSrcs,
  imageRecords,
  alt,
  subtitle,
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover',
  resolveQuery,
  resolveLocation,
  enableLiveResolve = false,
  attribution,
  showAttribution = false,
  heroMode = false,
  eager = false,
  onActiveAttributionChange,
}) => {
  const initialCandidates = useMemo<CandidateItem[]>(() => {
    const out: CandidateItem[] = [];
    const seen = new Set<string>();
    const push = (url?: string, attr?: string) => {
      const clean = (url || '').trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push({ url: clean, attribution: (attr || '').trim() });
    };
    if (src) push(src, attribution);
    if (Array.isArray(imageRecords)) {
      for (const rec of imageRecords) {
        push(rec.image_url, rec.attribution);
      }
    }
    if (Array.isArray(fallbackSrcs)) {
      for (const f of fallbackSrcs) {
        push(f, attribution);
      }
    }
    return out;
  }, [src, fallbackSrcs, imageRecords, attribution]);

  const resetSignature = useMemo(
    () =>
      [
        src || '',
        ...(fallbackSrcs || []),
        ...(imageRecords || []).map((r) => r.image_url),
        resolveQuery || '',
        resolveLocation || '',
        enableLiveResolve ? '1' : '0',
      ].join('|'),
    [src, fallbackSrcs, imageRecords, resolveQuery, resolveLocation, enableLiveResolve]
  );

  const [resolvedCandidates, setResolvedCandidates] = useState<CandidateItem[]>([]);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [triedLiveResolve, setTriedLiveResolve] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const allCandidates = useMemo<CandidateItem[]>(() => {
    if (resolvedCandidates.length === 0) return initialCandidates;
    const seen = new Set(initialCandidates.map((c) => c.url));
    return [
      ...initialCandidates,
      ...resolvedCandidates.filter((c) => !seen.has(c.url)),
    ];
  }, [initialCandidates, resolvedCandidates]);

  // Reset state whenever the target destination or candidate list changes
  useEffect(() => {
    setResolvedCandidates([]);
    setCandidateIdx(0);
    setLoaded(false);
    setResolving(false);
    setTriedLiveResolve(false);
    setExhausted(false);
  }, [resetSignature]);

  // Auto-resolve real destination photographs if no initial image exists
  useEffect(() => {
    if (
      initialCandidates.length > 0 ||
      !enableLiveResolve ||
      !resolveQuery ||
      triedLiveResolve ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    ) {
      if (initialCandidates.length === 0 && (!enableLiveResolve || !resolveQuery)) {
        setExhausted(true);
      }
      return;
    }

    const controller = new AbortController();
    setResolving(true);
    setTriedLiveResolve(true);

    resolveDestinationPhotos(
      { name: resolveQuery, location: resolveLocation },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        const found = (res.images || [])
          .filter((img) => Boolean(img.image_url))
          .map((img) => ({
            url: img.image_url,
            attribution: img.attribution || '',
          }));
        setResolving(false);
        if (found.length > 0) {
          setResolvedCandidates(found);
          setCandidateIdx(0);
          setExhausted(false);
        } else {
          setExhausted(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResolving(false);
          setExhausted(true);
        }
      });

    return () => {
      controller.abort();
    };
  }, [initialCandidates.length, enableLiveResolve, resolveQuery, resolveLocation, triedLiveResolve]);

  const currentCandidate = !exhausted ? allCandidates[candidateIdx] ?? null : null;

  // Handle cached synchronous completion immediately
  useEffect(() => {
    if (!currentCandidate) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [currentCandidate?.url]);

  useEffect(() => {
    if (!onActiveAttributionChange) return;
    onActiveAttributionChange(currentCandidate && loaded ? currentCandidate.attribution : '');
  }, [currentCandidate?.url, currentCandidate?.attribution, loaded, onActiveAttributionChange]);

  const handleImageError = () => {
    setLoaded(false);
    if (candidateIdx + 1 < allCandidates.length) {
      setCandidateIdx((idx) => idx + 1);
      return;
    }

    if (
      enableLiveResolve &&
      resolveQuery &&
      !triedLiveResolve &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      setResolving(true);
      setTriedLiveResolve(true);
      resolveDestinationPhotos({ name: resolveQuery, location: resolveLocation })
        .then((res) => {
          const existing = new Set(allCandidates.map((c) => c.url));
          const fresh = (res.images || [])
            .filter((img) => Boolean(img.image_url) && !existing.has(img.image_url))
            .map((img) => ({
              url: img.image_url,
              attribution: img.attribution || '',
            }));
          setResolving(false);
          if (fresh.length > 0) {
            const nextIndex = allCandidates.length;
            setResolvedCandidates((prev) => [...prev, ...fresh]);
            setCandidateIdx(nextIndex);
            setExhausted(false);
          } else {
            setExhausted(true);
          }
        })
        .catch(() => {
          setResolving(false);
          setExhausted(true);
        });
      return;
    }

    setExhausted(true);
  };

  if (currentCandidate && !exhausted) {
    return (
      <div className={`relative overflow-hidden ${heroMode ? 'bg-[#18323B]' : 'bg-[#E7EEF0]'} ${className}`}>
        {!loaded && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 animate-pulse ${
              heroMode ? 'bg-[#22434E]' : 'bg-[#DFE8EB]'
            }`}
          />
        )}
        <img
          ref={imgRef}
          src={currentCandidate.url}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={handleImageError}
          className={`${imgClassName} transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {showAttribution && loaded && currentCandidate.attribution && (
          <span className="absolute bottom-2 left-2.5 right-2.5 text-[10px] text-white/90 drop-shadow-xs truncate pointer-events-none">
            {currentCandidate.attribution}
          </span>
        )}
      </div>
    );
  }

  if (resolving) {
    return (
      <div
        aria-busy="true"
        aria-label={`Loading photograph for ${alt}`}
        className={`relative overflow-hidden animate-pulse ${
          heroMode ? 'bg-[#22434E]' : 'bg-[#DFE8EB]'
        } ${className}`}
      />
    );
  }

  const displayTitle = alt.replace(/\s+in\s+.+$/i, '').trim() || subtitle || 'Destination';

  return (
    <div
      className={`relative overflow-hidden select-none flex flex-col items-center justify-center text-center px-4 py-5 ${
        heroMode
          ? 'bg-[#1D3942] text-[#D7E3E7]'
          : 'bg-[#EEF2F4] text-[#4A636C] border-b border-[#18323B]/6'
      } ${className}`}
      role="img"
      aria-label={`${displayTitle} — photo unavailable`}
    >
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
          heroMode ? 'bg-white/10 text-white/75' : 'bg-white/80 text-[#5E7680]'
        }`}
      >
        <ImageOff className="w-5 h-5" />
      </div>
      <p
        className={`text-xs font-semibold line-clamp-1 max-w-[240px] ${
          heroMode ? 'text-white' : 'text-[#18323B]'
        }`}
      >
        {displayTitle}
      </p>
      <p
        className={`mt-0.5 text-[11px] font-medium ${
          heroMode ? 'text-white/70' : 'text-[#5E7680]'
        }`}
      >
        Photo unavailable
      </p>
    </div>
  );
};
