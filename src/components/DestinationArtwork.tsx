import React, { useState } from 'react';
import type { ArtworkVariant } from '../types';

interface DestinationArtworkProps {
  src?: string;
  alt: string;
  variant?: ArtworkVariant;
  subtitle?: string;
  className?: string;
  imgClassName?: string;
}

const PALETTES: Record<
  ArtworkVariant,
  { skyTop: string; skyBottom: string; sun: string; back: string; mid: string; front: string; detail: string }
> = {
  'mist-hills': {
    skyTop: '#DDF3ED',
    skyBottom: '#F7E7CE',
    sun: '#FF8066',
    back: '#5B9AA0',
    mid: '#236B74',
    front: '#18323B',
    detail: '#FAF9F4',
  },
  'coastal-temple': {
    skyTop: '#CFE8EC',
    skyBottom: '#FADBC8',
    sun: '#FF8066',
    back: '#6BA7AF',
    mid: '#087F8C',
    front: '#9C7352',
    detail: '#FAF9F4',
  },
  'tea-terraces': {
    skyTop: '#E1F2EE',
    skyBottom: '#F4F7EF',
    sun: '#F6BD60',
    back: '#55968F',
    mid: '#1E756B',
    front: '#144B48',
    detail: '#DDF3ED',
  },
  'forest-falls': {
    skyTop: '#D6EFEA',
    skyBottom: '#EFF7F4',
    sun: '#FF9E7D',
    back: '#2E6F73',
    mid: '#1F4B52',
    front: '#087F8C',
    detail: '#FAF9F4',
  },
  'heritage-quarter': {
    skyTop: '#D8EDF2',
    skyBottom: '#FCE8D5',
    sun: '#FF8066',
    back: '#E3B25C',
    mid: '#C98A3A',
    front: '#18323B',
    detail: '#C84B6B',
  },
  'boutique-suite': {
    skyTop: '#E5EFEA',
    skyBottom: '#F4EFE4',
    sun: '#E7B98A',
    back: '#69978E',
    mid: '#8C6239',
    front: '#3A4A4F',
    detail: '#FAF9F4',
  },
  'sandbar-ocean': {
    skyTop: '#CBE8EE',
    skyBottom: '#F9E7D2',
    sun: '#FF8066',
    back: '#0E6E7A',
    mid: '#087F8C',
    front: '#E5D3B3',
    detail: '#FAF9F4',
  },
  'chettinad-arches': {
    skyTop: '#F3E5D0',
    skyBottom: '#FAF3E7',
    sun: '#FF8066',
    back: '#B86B4B',
    mid: '#7C4332',
    front: '#18323B',
    detail: '#DDF3ED',
  },
  'cloud-ridge': {
    skyTop: '#D4EAE7',
    skyBottom: '#F1F5F2',
    sun: '#F4A261',
    back: '#648E96',
    mid: '#2E626B',
    front: '#18323B',
    detail: '#FFFFFF',
  },
  'hairpin-valley': {
    skyTop: '#D8EFE9',
    skyBottom: '#F5EBD6',
    sun: '#FF8066',
    back: '#4E8C84',
    mid: '#246664',
    front: '#173E44',
    detail: '#FAF9F4',
  },
  'temple-gopuram': {
    skyTop: '#F6DFC9',
    skyBottom: '#FCEFE0',
    sun: '#FF8066',
    back: '#C97B59',
    mid: '#087F8C',
    front: '#18323B',
    detail: '#FAF9F4',
  },
  'boulder-ruins': {
    skyTop: '#D9E9EC',
    skyBottom: '#F7DFC2',
    sun: '#FF8066',
    back: '#B6835B',
    mid: '#87593C',
    front: '#27444C',
    detail: '#FAF9F4',
  },
  'backwater-palms': {
    skyTop: '#D3ECE8',
    skyBottom: '#F6E7CC',
    sun: '#FF8D72',
    back: '#3D8989',
    mid: '#087F8C',
    front: '#163B40',
    detail: '#FAF9F4',
  },
  'coffee-slopes': {
    skyTop: '#DAEBE5',
    skyBottom: '#EEF3EA',
    sun: '#E9B872',
    back: '#4A7C72',
    mid: '#255C54',
    front: '#18323B',
    detail: '#DDF3ED',
  },
};

export const DestinationArtwork: React.FC<DestinationArtworkProps> = ({
  src,
  alt,
  variant = 'mist-hills',
  subtitle,
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#DDF3ED]/50 ${className}`}>
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={imgClassName}
        />
      </div>
    );
  }

  const p = PALETTES[variant] ?? PALETTES['mist-hills'];
  const gradId = `sky-${variant}-${alt.replace(/[^a-z0-9]/gi, '').slice(0, 10)}`;

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      role="img"
      aria-label={alt}
    >
      <svg
        viewBox="0 0 640 420"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.skyTop} />
            <stop offset="100%" stopColor={p.skyBottom} />
          </linearGradient>
        </defs>
        <rect width="640" height="420" fill={`url(#${gradId})`} />
        <circle cx="486" cy="118" r="46" fill={p.sun} fillOpacity="0.88" />
        <circle cx="486" cy="118" r="70" fill={p.sun} fillOpacity="0.18" />

        {variant === 'sandbar-ocean' && (
          <>
            <rect x="0" y="216" width="640" height="204" fill={p.back} />
            <path d="M0 246 Q180 228 360 250 T640 242 L640 420 L0 420 Z" fill={p.mid} />
            <path d="M90 420 L312 222 L338 222 L530 420 Z" fill={p.front} />
            <path d="M274 420 L322 222 L329 222 L370 420 Z" fill="#18323B" fillOpacity="0.72" />
            <line x1="325" y1="234" x2="322" y2="412" stroke={p.detail} strokeWidth="3" strokeDasharray="10 12" />
            <path d="M36 286 Q96 276 156 286 M460 302 Q530 292 604 302" stroke={p.detail} strokeWidth="2.5" strokeOpacity="0.55" fill="none" />
          </>
        )}

        {variant === 'chettinad-arches' && (
          <>
            <rect x="0" y="286" width="640" height="134" fill={p.front} />
            <rect x="52" y="138" width="536" height="152" fill={p.back} />
            <rect x="40" y="120" width="560" height="24" fill={p.mid} />
            {[110, 230, 350, 470].map((x) => (
              <g key={x}>
                <path d={`M${x} 290 L${x} 206 A42 42 0 0 1 ${x + 84} 206 L${x + 84} 290 Z`} fill={p.skyBottom} />
                <rect x={x - 14} y="168" width="14" height="122" fill={p.detail} fillOpacity="0.88" />
              </g>
            ))}
            <rect x="554" y="168" width="14" height="122" fill={p.detail} fillOpacity="0.88" />
            <path d="M0 330 L640 330 M0 374 L640 374" stroke={p.detail} strokeOpacity="0.18" strokeWidth="2" />
            {[80, 160, 240, 320, 400, 480, 560].map((x) => (
              <polygon key={x} points={`${x},330 ${x + 18},352 ${x},374 ${x - 18},352`} fill={p.sun} fillOpacity="0.28" />
            ))}
          </>
        )}

        {variant === 'temple-gopuram' && (
          <>
            <path d="M0 320 Q160 296 320 314 T640 308 L640 420 L0 420 Z" fill={p.front} />
            <polygon points="210,330 264,116 376,116 430,330" fill={p.mid} />
            {[146, 178, 210, 242, 274, 304].map((y, i) => (
              <rect
                key={y}
                x={256 - i * 8}
                y={y}
                width={128 + i * 16}
                height="9"
                fill={i % 2 === 0 ? p.back : p.detail}
                fillOpacity="0.82"
              />
            ))}
            <rect x="278" y="96" width="84" height="20" rx="8" fill={p.back} />
            {[292, 306, 320, 334, 348].map((cx) => (
              <circle key={cx} cx={cx} cy="90" r="4.5" fill={p.sun} />
            ))}
            <rect x="294" y="256" width="52" height="74" fill={p.skyBottom} />
          </>
        )}

        {variant === 'boulder-ruins' && (
          <>
            <path d="M-20 318 C70 218 190 218 270 318 Z" fill={p.back} />
            <path d="M350 326 C420 198 565 202 660 326 Z" fill={p.back} />
            <ellipse cx="146" cy="212" rx="54" ry="42" fill={p.mid} />
            <ellipse cx="484" cy="204" rx="68" ry="46" fill={p.mid} />
            <ellipse cx="520" cy="158" rx="34" ry="26" fill={p.back} />
            <rect x="256" y="242" width="128" height="72" fill={p.front} />
            <polygon points="282,242 320,178 358,242" fill={p.mid} />
            <rect x="0" y="310" width="640" height="110" fill={p.front} />
            <circle cx="288" cy="316" r="18" stroke={p.detail} strokeWidth="4" fill="none" />
            <circle cx="352" cy="316" r="18" stroke={p.detail} strokeWidth="4" fill="none" />
          </>
        )}

        {variant === 'backwater-palms' && (
          <>
            <path d="M0 244 Q180 228 320 240 T640 232 L640 278 L0 278 Z" fill={p.back} />
            <rect x="0" y="266" width="640" height="154" fill={p.mid} />
            <path d="M180 338 Q320 364 468 334 L434 362 Q320 378 214 362 Z" fill={p.front} />
            <path d="M250 342 Q324 292 396 340 Z" fill="#C99862" />
            <path d="M112 420 Q126 270 162 152" stroke={p.front} strokeWidth="10" fill="none" strokeLinecap="round" />
            <path d="M162 152 Q108 134 68 172 M162 152 Q128 108 82 118 M162 152 Q212 116 254 146 M162 152 Q208 158 242 198" stroke={p.front} strokeWidth="7" fill="none" strokeLinecap="round" />
            <line x1="110" y1="312" x2="210" y2="312" stroke={p.detail} strokeWidth="2.5" strokeOpacity="0.45" />
            <line x1="420" y1="300" x2="540" y2="300" stroke={p.detail} strokeWidth="2.5" strokeOpacity="0.45" />
          </>
        )}

        {variant === 'hairpin-valley' && (
          <>
            <path d="M0 210 Q150 130 310 198 T640 164 L640 420 L0 420 Z" fill={p.back} />
            <path d="M0 258 Q210 176 410 248 T640 220 L640 420 L0 420 Z" fill={p.mid} />
            <path d="M0 322 Q190 258 380 318 T640 296 L640 420 L0 420 Z" fill={p.front} />
            <rect x="448" y="196" width="22" height="128" rx="11" fill={p.detail} fillOpacity="0.82" />
            <rect x="476" y="210" width="10" height="114" rx="5" fill={p.detail} fillOpacity="0.6" />
            <path d="M90 420 C260 392 260 364 148 344 C64 328 110 296 244 282 C310 274 288 246 218 232" stroke={p.detail} strokeWidth="6" strokeOpacity="0.72" fill="none" strokeLinecap="round" />
          </>
        )}

        {!['sandbar-ocean', 'chettinad-arches', 'temple-gopuram', 'boulder-ruins', 'backwater-palms', 'hairpin-valley'].includes(
          variant
        ) && (
          <>
            <path d="M0 236 Q140 148 286 214 T640 182 L640 420 L0 420 Z" fill={p.back} />
            <ellipse cx="220" cy="242" rx="190" ry="26" fill={p.detail} fillOpacity="0.42" />
            <path d="M0 278 Q190 198 372 266 T640 238 L640 420 L0 420 Z" fill={p.mid} />
            <ellipse cx="445" cy="292" rx="180" ry="22" fill={p.detail} fillOpacity="0.32" />
            <path d="M0 332 Q180 278 360 334 T640 304 L640 420 L0 420 Z" fill={p.front} />
          </>
        )}
      </svg>
      {subtitle && (
        <span className="absolute bottom-3 left-3.5 text-xs font-medium text-white/90 tracking-tight drop-shadow-sm">
          {subtitle} · Illustrated postcard
        </span>
      )}
    </div>
  );
};
