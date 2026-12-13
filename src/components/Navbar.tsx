import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  CloudSun,
  Compass,
  Dices,
  Gem,
  Home,
  LayoutGrid,
  Map,
  ShieldAlert,
  Smile,
  Ticket,
  User as UserIcon,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { RouteKey, User } from '../types';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  activeRoute: RouteKey;
  onNavigate: (route: RouteKey) => void;
  onBack?: () => void;
  user: User;
  isOffline: boolean;
  onToggleOfflinePreview: () => void;
  pageTitle?: string;
}

const PRIMARY_ITEMS: Array<{ key: RouteKey; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { key: 'explore', label: 'Explore', shortLabel: 'Explore', icon: Compass },
  { key: 'my-trips', label: 'My Trips', shortLabel: 'Trips', icon: Map },
  { key: 'bookings', label: 'Bookings', shortLabel: 'Bookings', icon: Ticket },
  { key: 'memories', label: 'Memories', shortLabel: 'Memories', icon: BookOpen },
  { key: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserIcon },
];

const TOOL_ITEMS: Array<{
  key: RouteKey;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'hidden-gems', label: 'Hidden Gems', caption: 'Radius-based quieter discoveries', icon: Gem },
  { key: 'budget-calculator', label: 'Budget Calculator', caption: 'Multi-currency trip cost estimator', icon: Calculator },
  { key: 'mood-planner', label: 'Mood Planner', caption: 'Match routes to how you feel', icon: Smile },
  { key: 'surprise-me', label: 'Surprise Me', caption: 'Spontaneous trip generator', icon: Dices },
  { key: 'crowd-predictor', label: 'Crowd Guide', caption: 'Sample busy & quiet hours', icon: Users },
  { key: 'weather-assistant', label: 'Weather & Packing', caption: 'Outfit hints & checklist', icon: CloudSun },
  { key: 'emergency-buddy', label: 'Emergency Buddy', caption: 'SOS info & trusted contacts', icon: ShieldAlert },
];

const SUB_ROUTES: RouteKey[] = [
  'destination-details',
  'hidden-gems',
  'budget-calculator',
  'trip-details',
  'mood-planner',
  'surprise-me',
  'crowd-predictor',
  'weather-assistant',
  'emergency-buddy',
];

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'TL';
  const parts = trimmed.split(/\s+/);
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'TL'
  );
}

export const Navbar: React.FC<NavbarProps> = ({
  activeRoute,
  onNavigate,
  onBack,
  user,
  isOffline,
  onToggleOfflinePreview,
  pageTitle,
}) => {
  const [toolsOpen, setToolsOpen] = useState(false);

  const isSubRoute = SUB_ROUTES.includes(activeRoute);
  const effectiveActive =
    activeRoute === 'trip-details'
      ? 'my-trips'
      : activeRoute === 'destination-details'
        ? 'explore'
        : activeRoute;

  const handleNav = (route: RouteKey) => {
    setToolsOpen(false);
    onNavigate(route);
  };

  return (
    <>
      {/* Desktop persistent sidebar (1024px and above) */}
      <aside
        className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-white border-r border-[#18323B]/8 z-30"
        aria-label="Primary sidebar navigation"
      >
        <div className="px-6 pt-6 pb-5">
          <BrandLogo onClick={() => handleNav('home')} />
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-6">
          <nav className="space-y-1" aria-label="Main sections">
            {PRIMARY_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = effectiveActive === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleNav(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer min-h-[42px] ${
                    active
                      ? 'bg-[#DDF3ED] text-[#06636E]'
                      : 'text-[#4A636C] hover:bg-[#FAF9F4] hover:text-[#18323B]'
                  }`}
                >
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#087F8C]' : 'text-[#5E7680]'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[#18323B]/8">
            <p className="px-3.5 pb-2 text-xs font-medium text-[#5E7680]">Planning tools</p>
            <nav className="space-y-1" aria-label="Smart planning tools">
              {TOOL_ITEMS.map(({ key, label, icon: Icon }) => {
                const active = activeRoute === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleNav(key)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer min-h-[42px] ${
                      active
                        ? 'bg-[#DDF3ED] text-[#06636E]'
                        : 'text-[#4A636C] hover:bg-[#FAF9F4] hover:text-[#18323B]'
                    }`}
                  >
                    <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#087F8C]' : 'text-[#5E7680]'}`} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-4 border-t border-[#18323B]/8 space-y-2.5 bg-[#FAF9F4]/60">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleOfflinePreview}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#18323B] hover:bg-white transition-colors cursor-pointer min-h-[40px]"
            title="Switch between normal connectivity and offline preview mode"
          >
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              {isOffline ? (
                <WifiOff className="w-4 h-4 text-[#C4462E] shrink-0" />
              ) : (
                <Wifi className="w-4 h-4 text-[#087F8C] shrink-0" />
              )}
              <span>{isOffline ? 'Offline mode' : 'Online'}</span>
            </span>
            <span className="text-[#087F8C] hover:underline whitespace-nowrap">
              {isOffline ? 'Reconnect' : 'Test offline'}
            </span>
          </button>
        </div>
      </aside>

      {/* Tablet top bar (768px to 1023px) — clean 3-zone contract */}
      <header className="hidden md:flex lg:hidden sticky top-0 z-30 h-16 items-center justify-between gap-6 px-6 bg-white/95 backdrop-blur-md border-b border-[#18323B]/8">
        <BrandLogo compact onClick={() => handleNav('home')} />

        <nav className="flex items-center gap-5 text-sm font-medium" aria-label="Tablet navigation">
          {PRIMARY_ITEMS.slice(0, 5).map(({ key, shortLabel }) => {
            const active = effectiveActive === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNav(key)}
                aria-current={active ? 'page' : undefined}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#087F8C] text-[#087F8C]'
                    : 'border-transparent text-[#4A636C] hover:text-[#18323B]'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setToolsOpen(true)}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              TOOL_ITEMS.some((t) => t.key === activeRoute)
                ? 'border-[#087F8C] text-[#087F8C]'
                : 'border-transparent text-[#4A636C] hover:text-[#18323B]'
            }`}
          >
            Tools
          </button>
        </nav>

        <button
          type="button"
          onClick={() => handleNav('profile')}
          aria-label="Open Profile"
          className="inline-flex items-center gap-2 min-h-[40px] pl-1.5 pr-3 rounded-xl hover:bg-[#FAF9F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="w-8 h-8 rounded-full object-cover"
            />
          ) : (
            <span className="w-8 h-8 rounded-full bg-[#DDF3ED] text-[#06636E] text-xs font-semibold flex items-center justify-center">
              {getInitials(user.name)}
            </span>
          )}
          <span className="text-sm font-medium text-[#18323B]">Profile</span>
        </button>
      </header>

      {/* Mobile compact header (up to 767px) — non-sticky to respect mobile 15% sticky cap alongside fixed bottom bar */}
      <header className="flex md:hidden items-center justify-between gap-3 px-4 h-14 bg-[#FAF9F4] border-b border-[#18323B]/8">
        {isSubRoute && onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[44px] pr-2 text-[#18323B] font-medium truncate cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 shrink-0 text-[#087F8C]" />
            <span className="font-display text-base font-semibold truncate">
              {pageTitle || 'Back'}
            </span>
          </button>
        ) : (
          <BrandLogo compact onClick={() => handleNav('home')} />
        )}

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setToolsOpen(true)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#18323B] hover:bg-white transition-colors cursor-pointer"
            aria-label="Open travel planning tools"
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleNav('profile')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer"
            aria-label="Open profile and offline settings"
          >
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="w-8 h-8 rounded-full object-cover ring-1 ring-[#18323B]/10"
              />
            ) : (
              <span
                className={`w-8 h-8 rounded-full text-xs font-semibold flex items-center justify-center ${
                  activeRoute === 'profile'
                    ? 'bg-[#087F8C] text-white'
                    : 'bg-[#DDF3ED] text-[#06636E]'
                }`}
              >
                {getInitials(user.name)}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile & Tablet tools sheet */}
      {toolsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/45 backdrop-blur-xs md:p-6"
          onClick={() => setToolsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="TravelLite planning tools"
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white p-5 pb-7 md:p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#18323B]/15 mx-auto mb-4 md:hidden" />
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-lg font-semibold text-[#18323B]">Planning tools</h2>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
                aria-label="Close tools menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-[#18323B]/8">
              {TOOL_ITEMS.map(({ key, label, caption, icon: Icon }) => {
                const active = activeRoute === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleNav(key)}
                    className={`w-full flex items-center gap-3.5 py-3.5 px-2 rounded-xl text-left transition-colors cursor-pointer min-h-[56px] ${
                      active ? 'bg-[#DDF3ED]/60 text-[#06636E]' : 'hover:bg-[#FAF9F4]'
                    }`}
                  >
                    <span className="w-10 h-10 rounded-xl bg-[#DDF3ED] text-[#087F8C] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#18323B]">{label}</span>
                      <span className="block text-xs text-[#5E7680] truncate">{caption}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-[#18323B]/8 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onToggleOfflinePreview();
                  setToolsOpen(false);
                }}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#18323B] min-h-[44px] px-2 cursor-pointer"
              >
                {isOffline ? (
                  <WifiOff className="w-4 h-4 text-[#C4462E]" />
                ) : (
                  <Wifi className="w-4 h-4 text-[#087F8C]" />
                )}
                <span>{isOffline ? 'Exit offline preview' : 'Preview offline mode'}</span>
              </button>
              <PWAInstallButton compact />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
