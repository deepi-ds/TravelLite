import React, { useEffect, useState } from 'react';
import { Globe, Lock, LogIn, LogOut, ShieldCheck, Sparkles, WifiOff } from 'lucide-react';
import type { CurrencyRateItem } from '../services/globalDestinationService';
import type { TravelMood, User } from '../types';
import { BrandLogo } from './BrandLogo';
import { MoodSelector } from './MoodSelector';

interface WelcomeAuthGateProps {
  isOffline: boolean;
  onSignInGoogle: () => Promise<void>;
  onContinueAsGuest: () => void;
  onEnterDemoMode: () => Promise<void>;
}

export const WelcomeAuthGate: React.FC<WelcomeAuthGateProps> = ({
  isOffline,
  onSignInGoogle,
  onContinueAsGuest,
  onEnterDemoMode,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [enteringDemo, setEnteringDemo] = useState(false);

  return (
    <div className="min-h-dvh bg-[#FAF9F4] text-[#18323B] flex flex-col justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-2xl mx-auto flex flex-col gap-6">
        <section className="bg-white rounded-3xl border border-[#18323B]/8 p-7 sm:p-8 flex flex-col justify-between gap-6 shadow-sm">
          <div className="space-y-6">
            <BrandLogo size="hero" />

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
                Welcome to TravelLite
              </h1>
              <p className="mt-1.5 text-sm text-[#4A636C] leading-relaxed">
                Sign in to create your travel profile or resume your saved trips and budgets.
              </p>
            </div>

            {isOffline && (
              <div className="rounded-xl bg-[#FAF9F4] border border-[#C4462E]/20 p-3 flex items-start gap-2.5 text-xs text-[#4A636C]">
                <WifiOff className="w-4 h-4 text-[#C4462E] shrink-0 mt-0.5" />
                <span>You are offline right now. You can browse public reference destinations and reconnect later to sign in.</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                disabled={signingIn || isOffline}
                onClick={async () => {
                  setSigningIn(true);
                  try {
                    await onSignInGoogle();
                  } finally {
                    setSigningIn(false);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'Signing in with Google...' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                onClick={onContinueAsGuest}
                className="w-full min-h-[46px] px-5 rounded-xl border border-[#18323B]/15 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] transition-colors cursor-pointer"
              >
                Browse destinations as guest
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-[#18323B]/8 space-y-2">
            <p className="text-xs text-[#5E7680]">
              Want to explore with pre-filled sample trips first?
            </p>
            <button
              type="button"
              disabled={enteringDemo}
              onClick={async () => {
                setEnteringDemo(true);
                try {
                  await onEnterDemoMode();
                } finally {
                  setEnteringDemo(false);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F8C] hover:underline cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{enteringDemo ? 'Opening Demo Mode...' : 'Try Demo Mode (isolated sample data)'}</span>
            </button>
          </div>
        </section>

        <section className="bg-[#18323B] text-white rounded-3xl p-7 sm:p-9 flex flex-col justify-between gap-7">
          <div>
            <div className="inline-flex items-center gap-2.5 bg-white/10 px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#DDF3ED]">
              <img
                src="/pwa-192x192.png"
                alt=""
                aria-hidden="true"
                className="w-5 h-5 rounded-md bg-white object-contain shrink-0"
              />
              <span>TravelLite · Personal Travel Companion</span>
            </div>

            <h2 className="mt-5 font-display text-2xl sm:text-3xl font-semibold tracking-tight leading-[1.2]">
              Plan smarter trips, budget clearly, and travel offline with confidence.
            </h2>

            <p className="mt-3 text-sm sm:text-base text-white/80 leading-relaxed">
              Sign in with Google to start your own private TravelLite workspace. Every new account begins clean — no sample clutter, no shared trips, and full offline access on your device.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-white/90">
            <li className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-[#DDF3ED] shrink-0 mt-0.5" />
              <span>Discover worldwide gateways, hidden gems, real destination photos, and detailed daily budgets.</span>
            </li>
            <li className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[#DDF3ED] shrink-0 mt-0.5" />
              <span>Your itineraries, bookings, emergency contacts, packing lists, and memories stay strictly isolated to your UID.</span>
            </li>
            <li className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#FF8066] shrink-0 mt-0.5" />
              <span>Automatic cloud sync paired with local IndexedDB caching so your plans open anywhere.</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};

interface ProfileOnboardingModalProps {
  initialName: string;
  initialEmail: string;
  uid: string;
  currencies: CurrencyRateItem[];
  onComplete: (profile: User) => Promise<void>;
  onSignOut: () => Promise<void>;
}

const FALLBACK_CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
];

export const ProfileOnboardingModal: React.FC<ProfileOnboardingModalProps> = ({
  initialName,
  initialEmail,
  uid,
  currencies,
  onComplete,
  onSignOut,
}) => {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [homeCity, setHomeCity] = useState('');
  const [travelStyle, setTravelStyle] = useState<TravelMood | ''>('');
  const [currency, setCurrency] = useState('INR');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName((prev) => prev || initialName);
    setEmail((prev) => prev || initialEmail);
  }, [initialName, initialEmail]);

  const currencyList = currencies.length > 0 ? currencies : FALLBACK_CURRENCIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!cleanName) {
      setError('Enter your name to create your TravelLite profile.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onComplete({
        id: uid,
        name: cleanName,
        email: cleanEmail,
        bio: bio.trim(),
        onboardingCompleted: true,
        preferences: {
          homeCity: homeCity.trim(),
          travelStyle,
          currency: (currency || 'INR').toUpperCase(),
          notifications: {
            tripReminders: true,
            packingAlerts: true,
            safetyNotices: true,
          },
          privacy: {
            shareLocationInSOS: true,
            keepJournalLocalOnly: true,
          },
        },
        favouriteDestinationIds: [],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not create your profile right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/55 backdrop-blur-xs md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-heading"
    >
      <div className="w-full md:max-w-xl max-h-[94dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-white p-6 sm:p-8 shadow-2xl">
        <div className="space-y-1.5 mb-6">
          <p className="text-xs font-semibold text-[#087F8C]">First-time account setup</p>
          <h2 id="onboarding-heading" className="font-display text-2xl font-semibold text-[#18323B]">
            Create your TravelLite profile
          </h2>
          <p className="text-sm text-[#4A636C]">
            Your account starts completely empty so you can build your own trips, saved destinations, and memories. All fields below can be edited anytime in Profile.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="onb-name" className="block text-xs font-medium text-[#4A636C] mb-1">
                Full name *
              </label>
              <input
                id="onb-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>

            <div>
              <label htmlFor="onb-email" className="block text-xs font-medium text-[#4A636C] mb-1">
                Email address *
              </label>
              <input
                id="onb-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>

            <div>
              <label htmlFor="onb-city" className="block text-xs font-medium text-[#4A636C] mb-1">
                Home starting city (optional)
              </label>
              <input
                id="onb-city"
                type="text"
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                placeholder="e.g., Bengaluru, Mumbai, London"
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>

            <div>
              <label htmlFor="onb-currency" className="block text-xs font-medium text-[#4A636C] mb-1">
                Preferred currency
              </label>
              <select
                id="onb-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              >
                {currencyList.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4A636C] mb-2">
              Preferred travel style (optional)
            </span>
            <MoodSelector selected={travelStyle} onChange={setTravelStyle} compact />
          </div>

          <div>
            <label htmlFor="onb-bio" className="block text-xs font-medium text-[#4A636C] mb-1">
              Short travel note (optional)
            </label>
            <textarea
              id="onb-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What kind of places or pace do you enjoy?"
              className="w-full rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] p-3 text-sm text-[#18323B]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#C4462E]">
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl text-xs font-medium text-[#5E7680] hover:bg-[#FAF9F4] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Use another Google account</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] px-6 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving profile...' : 'Start exploring TravelLite'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
