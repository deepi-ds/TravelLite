import React, { useEffect, useState } from 'react';
import {
  Camera,
  Cloud,
  Download,
  Heart,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { compressImageFile } from '../hooks/useMemories';
import type { CloudSavedDestination } from '../lib/firebase';
import { TRAVEL_MOODS } from '../services/destinationService';
import type { CurrencyRateItem } from '../services/globalDestinationService';
import {
  exportAllDataJSON,
  getStorageSummary,
  type StorageSummary,
} from '../services/storageService';
import type { Destination, TravelMood, Trip, User } from '../types';
import { formatDateRange, formatTimestamp, isTripCompleted } from '../utils/dateUtils';

interface ProfileProps {
  user: User;
  accountUser: { uid: string; displayName: string | null; email: string | null } | null;
  isDemoMode: boolean;
  savedGlobalDestinations: CloudSavedDestination[];
  currencies: CurrencyRateItem[];
  destinations: Destination[];
  trips: Trip[];
  isOffline: boolean;
  browserOnline: boolean;
  swReady: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onEnterDemoMode: () => Promise<void>;
  onExitDemoMode: () => Promise<void>;
  onOpenSavedGlobal: (saved: CloudSavedDestination) => void;
  onRemoveSavedGlobal: (destinationId: string) => void;
  onToggleOfflinePreview: () => void;
  onRefreshCache: () => Promise<boolean>;
  onUpdateUser: (updated: User) => Promise<void>;
  onToggleFavourite: (id: string) => void;
  onSelectDestination: (destination: Destination) => void;
  onOpenTrip: (tripId: string) => void;
  onResetDemoData: () => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

export const Profile: React.FC<ProfileProps> = ({
  user,
  accountUser,
  isDemoMode,
  savedGlobalDestinations,
  currencies,
  destinations,
  trips,
  isOffline,
  browserOnline,
  swReady,
  onSignInGoogle,
  onSignOutGoogle,
  onEnterDemoMode,
  onExitDemoMode,
  onOpenSavedGlobal,
  onRemoveSavedGlobal,
  onToggleOfflinePreview,
  onRefreshCache,
  onUpdateUser,
  onToggleFavourite,
  onSelectDestination,
  onOpenTrip,
  onResetDemoData,
  onNotify,
}) => {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [bio, setBio] = useState(user.bio);
  const [homeCity, setHomeCity] = useState(user.preferences.homeCity);
  const [currency, setCurrency] = useState(user.preferences.currency || 'INR');
  const [travelStyle, setTravelStyle] = useState<TravelMood | ''>(user.preferences.travelStyle);
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState('');
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadStorage = async () => {
    setStorage(await getStorageSummary());
  };

  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
    setBio(user.bio);
    setHomeCity(user.preferences.homeCity);
    setCurrency(user.preferences.currency || 'INR');
    setTravelStyle(user.preferences.travelStyle);
  }, [user]);

  useEffect(() => {
    void loadStorage();
  }, [trips.length, user.favouriteDestinationIds.length]);

  const favouriteDestinations = destinations.filter((d) =>
    user.favouriteDestinationIds.includes(d.id)
  );
  const completedTrips = trips.filter((t) => isTripCompleted(t.endDate, t.status));

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const avatar = await compressImageFile(file, 360, 0.82);
      await onUpdateUser({ ...user, avatar });
      onNotify('Profile photograph saved locally.');
    } catch {
      onNotify('Could not read the selected photograph.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Profile name cannot be empty.');
    if (!email.includes('@')) return setError('Enter a valid email address.');
    setError('');
    await onUpdateUser({
      ...user,
      name: name.trim(),
      email: email.trim(),
      bio: bio.trim(),
      preferences: {
        ...user.preferences,
        homeCity: homeCity.trim(),
        currency: (currency || 'INR').toUpperCase(),
        travelStyle,
      },
    });
    onNotify('Profile updated.');
    void loadStorage();
  };

  const toggleNotification = async (key: keyof User['preferences']['notifications']) => {
    await onUpdateUser({
      ...user,
      preferences: {
        ...user.preferences,
        notifications: {
          ...user.preferences.notifications,
          [key]: !user.preferences.notifications[key],
        },
      },
    });
  };

  const togglePrivacy = async (key: keyof User['preferences']['privacy']) => {
    await onUpdateUser({
      ...user,
      preferences: {
        ...user.preferences,
        privacy: {
          ...user.preferences.privacy,
          [key]: !user.preferences.privacy[key],
        },
      },
    });
  };

  const handleExport = async () => {
    const json = await exportAllDataJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `travellite-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('Exported TravelLite local backup JSON.');
  };

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
            Profile & settings
          </h1>
          <p className="mt-1 text-sm text-[#4A636C]">
            Manage your personal travel details, saved favourites, preferences, and offline storage.
          </p>
        </div>
        <PWAInstallButton compact />
      </div>

      {/* Account Sync Card */}
      <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#DDF3ED] text-[#087F8C] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold text-[#18323B]">
              {accountUser ? `Signed in as ${accountUser.displayName || accountUser.email}` : 'Sync saved places & budget plans'}
            </h2>
            <p className="text-xs text-[#5E7680] mt-0.5">
              {accountUser
                ? `${accountUser.email || 'Account active'} · Bookmarked worldwide destinations, currency preference, and saved budget estimates stay synced across sessions.`
                : 'Sign in with Google to back up saved worldwide destinations, display currency, and calculated trip budget estimates to your account.'}
            </p>
          </div>
        </div>
        {accountUser ? (
          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              setAuthBusy(true);
              try {
                await onSignOutGoogle();
              } finally {
                setAuthBusy(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl border border-[#18323B]/15 text-xs font-semibold text-[#18323B] hover:bg-[#FAF9F4] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={authBusy || isOffline}
            onClick={async () => {
              setAuthBusy(true);
              try {
                await onSignInGoogle();
              } finally {
                setAuthBusy(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editable Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-5"
          noValidate
        >
          <div className="flex items-center gap-4">
            <div className="relative">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-18 h-18 rounded-2xl object-cover"
                />
              ) : (
                <div className="w-18 h-18 rounded-2xl bg-[#DDF3ED] text-[#06636E] font-display text-xl font-semibold flex items-center justify-center">
                  {initials || 'TL'}
                </div>
              )}
              <label
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#087F8C] text-white flex items-center justify-center shadow-sm cursor-pointer hover:bg-[#06636E]"
                aria-label="Upload profile photograph"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold text-[#18323B] truncate">
                {user.name || (isDemoMode ? 'Demo Traveller' : 'Your Profile')}
              </h2>
              <p className="text-xs text-[#5E7680]">
                {[
                  user.preferences.travelStyle ? `${user.preferences.travelStyle} traveller` : 'TravelLite member',
                  user.preferences.homeCity ? `Home base: ${user.preferences.homeCity}` : 'Home city not set',
                ].join(' · ')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-[#4A636C] mb-1">
                Profile name
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-medium text-[#4A636C] mb-1">
                Email address
              </label>
              <input
                id="prof-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="block text-xs font-medium text-[#4A636C] mb-1">
                Home starting city
              </label>
              <input
                id="prof-city"
                type="text"
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>
            <div>
              <label htmlFor="prof-style" className="block text-xs font-medium text-[#4A636C] mb-1">
                Preferred travel style
              </label>
              <select
                id="prof-style"
                value={travelStyle}
                onChange={(e) => setTravelStyle(e.target.value as TravelMood | '')}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              >
                <option value="">Not selected (optional)</option>
                {TRAVEL_MOODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="prof-currency" className="block text-xs font-medium text-[#4A636C] mb-1">
                Preferred display currency
              </label>
              <select
                id="prof-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              >
                {(currencies.length > 0
                  ? currencies
                  : [
                      { code: 'INR', name: 'Indian Rupee', symbol: '₹', rateFromUsd: 84.5 },
                      { code: 'USD', name: 'US Dollar', symbol: '$', rateFromUsd: 1 },
                      { code: 'EUR', name: 'Euro', symbol: '€', rateFromUsd: 0.92 },
                      { code: 'GBP', name: 'British Pound', symbol: '£', rateFromUsd: 0.79 },
                      { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rateFromUsd: 152 },
                    ]
                ).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-medium text-[#4A636C] mb-1">
              Short travel note
            </label>
            <textarea
              id="prof-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] p-3 text-sm text-[#18323B]"
            />
          </div>

          {error && <p className="text-xs text-[#C4462E]">{error}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save profile</span>
            </button>
          </div>
        </form>

        {/* Offline Storage & PWA Panel */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#18323B]">
                Offline trip storage
              </h2>
              <p className="text-xs text-[#5E7680] mt-0.5">
                {isOffline
                  ? browserOnline
                    ? 'Offline preview enabled · Live services paused'
                    : 'Device is offline · Serving cached local data'
                  : 'Online · All changes save automatically to IndexedDB'}
              </p>
            </div>
            {isOffline ? (
              <WifiOff className="w-5 h-5 text-[#C4462E] shrink-0" />
            ) : (
              <Wifi className="w-5 h-5 text-[#087F8C] shrink-0" />
            )}
          </div>

          {storage && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3 border-t border-[#18323B]/8 text-xs">
              <div>
                <dt className="text-[#5E7680]">Saved trips</dt>
                <dd className="font-semibold text-[#18323B] text-sm tabular-nums">{storage.trips}</dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Saved bookings</dt>
                <dd className="font-semibold text-[#18323B] text-sm tabular-nums">{storage.bookings}</dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Destinations cached</dt>
                <dd className="font-semibold text-[#18323B] text-sm tabular-nums">{storage.destinations}</dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Journal memories</dt>
                <dd className="font-semibold text-[#18323B] text-sm tabular-nums">{storage.memories}</dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Emergency contacts</dt>
                <dd className="font-semibold text-[#18323B] text-sm tabular-nums">
                  {storage.emergencyContacts}
                </dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Packing items</dt>
                <dd className="font-semibold text-[#18323B] text-sm tabular-nums">
                  {storage.packingItems}
                </dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Service worker</dt>
                <dd className="font-medium text-[#18323B]">{swReady ? 'Active' : 'Registering'}</dd>
              </div>
              <div>
                <dt className="text-[#5E7680]">Cached files</dt>
                <dd className="font-semibold text-[#18323B] tabular-nums">
                  {storage.cachedAssets}
                  {storage.usageMB ? ` · ${storage.usageMB}` : ''}
                </dd>
              </div>
            </dl>
          )}

          {storage?.lastSavedAt && (
            <p className="text-xs text-[#5E7680]">
              Last saved locally at {formatTimestamp(storage.lastSavedAt)}.
            </p>
          )}

          <div className="pt-3 border-t border-[#18323B]/8 space-y-2">
            <button
              type="button"
              onClick={onToggleOfflinePreview}
              className="w-full min-h-[42px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold hover:bg-[#087F8C] hover:text-white transition-colors cursor-pointer"
            >
              {isOffline ? 'Return to online mode' : 'Preview offline trip mode'}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await onRefreshCache();
                  onNotify(
                    ok
                      ? 'Core pages and travel photos refreshed in offline cache.'
                      : 'Cache refresh requires an active service worker session.',
                    ok ? 'success' : 'info'
                  );
                  setTimeout(() => void loadStorage(), 600);
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#18323B]/15 text-xs font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh cache</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#18323B]/15 text-xs font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
            </div>

            {isDemoMode ? (
              !confirmReset ? (
                <div className="space-y-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] text-xs font-medium text-[#C4462E] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset demo workspace sample data</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onExitDemoMode()}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[36px] text-xs font-medium text-[#4A636C] hover:underline cursor-pointer"
                  >
                    <span>Exit Demo Mode</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-[#FAF9F4] p-3 text-xs space-y-2">
                  <p className="text-[#18323B]">Restore all isolated Demo Mode sample trips, contacts, and bookings?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setConfirmReset(false);
                        await onResetDemoData();
                        void loadStorage();
                      }}
                      className="flex-1 min-h-[36px] rounded-lg bg-[#C4462E] text-white font-semibold cursor-pointer"
                    >
                      Confirm reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="flex-1 min-h-[36px] rounded-lg border border-[#18323B]/15 text-[#18323B] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )
            ) : !accountUser ? (
              <button
                type="button"
                onClick={() => void onEnterDemoMode()}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] text-xs font-medium text-[#087F8C] hover:underline cursor-pointer"
              >
                <span>Open isolated Demo Mode (sample profile & trips)</span>
              </button>
            ) : (
              <p className="text-[11px] text-[#5E7680] text-center pt-1">
                Private account storage · Synced exclusively to your Google UID.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Preferences */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#18323B] mb-3">
            Notification preferences
          </h2>
          <div className="divide-y divide-[#18323B]/8 text-sm">
            {(
              [
                ['tripReminders', 'Upcoming trip checklist cues', 'Show helpful pre-departure tips inside your dashboard.'],
                ['packingAlerts', 'Weather packing reminders', 'Highlight rain gear suggestions before hill or coastal stops.'],
                ['safetyNotices', 'Local verification prompts', 'Remind you to confirm emergency and transit info before travel.'],
              ] as const
            ).map(([key, label, hint]) => {
              const enabled = user.preferences.notifications[key];
              return (
                <label key={key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                  <div>
                    <span className="block font-medium text-[#18323B]">{label}</span>
                    <span className="block text-xs text-[#5E7680]">{hint}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() => void toggleNotification(key)}
                    className="w-5 h-5 accent-[#087F8C] shrink-0 cursor-pointer"
                  />
                </label>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#18323B] mb-3">
            Privacy preferences
          </h2>
          <div className="divide-y divide-[#18323B]/8 text-sm">
            {(
              [
                ['shareLocationInSOS', 'Allow GPS lookup in SOS draft', 'Only reads coordinates when you explicitly tap Use device GPS.'],
                ['keepJournalLocalOnly', 'Keep memories device-only', 'Stores uploaded photographs strictly inside browser IndexedDB.'],
              ] as const
            ).map(([key, label, hint]) => {
              const enabled = user.preferences.privacy[key];
              return (
                <label key={key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                  <div>
                    <span className="block font-medium text-[#18323B]">{label}</span>
                    <span className="block text-xs text-[#5E7680]">{hint}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() => void togglePrivacy(key)}
                    className="w-5 h-5 accent-[#087F8C] shrink-0 cursor-pointer"
                  />
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {/* Saved Worldwide Destinations */}
      <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[#18323B] mb-3 tabular-nums">
          Saved worldwide destinations ({savedGlobalDestinations.length})
        </h2>
        {savedGlobalDestinations.length === 0 ? (
          <p className="text-sm text-[#5E7680]">
            Bookmark any global destination or hidden gem from Explore to open it quickly here.
          </p>
        ) : (
          <ul className="divide-y divide-[#18323B]/8">
            {savedGlobalDestinations.map((item) => (
              <li key={item.destinationId} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenSavedGlobal(item)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <p className="text-sm font-semibold text-[#18323B] hover:text-[#087F8C] truncate">
                    {item.label}
                  </p>
                  <p className="text-xs text-[#5E7680] truncate">
                    {[item.locationLabel, item.primaryCategory].filter(Boolean).join(' · ')}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveSavedGlobal(item.destinationId)}
                  aria-label={`Remove ${item.label} from saved worldwide destinations`}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl hover:bg-[#FAF9F4] cursor-pointer"
                >
                  <Heart className="w-4 h-4 fill-[#FF8066] text-[#FF8066]" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Saved Favourites & Travel History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#18323B] mb-3 tabular-nums">
            Offline reference favourites ({favouriteDestinations.length})
          </h2>
          {favouriteDestinations.length === 0 ? (
            <p className="text-sm text-[#5E7680]">
              Tap the heart icon on any destination in Explore to bookmark it here.
            </p>
          ) : (
            <ul className="divide-y divide-[#18323B]/8">
              {favouriteDestinations.map((dest) => (
                <li key={dest.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectDestination(dest)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[#18323B] hover:text-[#087F8C] truncate">
                      {dest.name}
                    </p>
                    <p className="text-xs text-[#5E7680] truncate">
                      {dest.location}, {dest.state} · {dest.category}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavourite(dest.id)}
                    aria-label={`Remove ${dest.name} from favourites`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl hover:bg-[#FAF9F4] cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-[#FF8066] text-[#FF8066]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#18323B] mb-3 tabular-nums">
            Travel history ({completedTrips.length})
          </h2>
          {completedTrips.length === 0 ? (
            <p className="text-sm text-[#5E7680]">
              Trips marked as completed appear here as your personal archive.
            </p>
          ) : (
            <ul className="divide-y divide-[#18323B]/8">
              {completedTrips.map((trip) => (
                <li key={trip.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#18323B] truncate">{trip.title}</p>
                    <p className="text-xs text-[#5E7680] truncate">
                      {trip.destination} · {formatDateRange(trip.startDate, trip.endDate)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTrip(trip.id)}
                    className="text-xs font-semibold text-[#087F8C] hover:underline whitespace-nowrap cursor-pointer min-h-[36px]"
                  >
                    View trip
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
