import React from 'react';
import { BookOpen, Compass, Home, Map, Ticket } from 'lucide-react';
import type { RouteKey } from '../types';

interface BottomNavigationProps {
  activeRoute: RouteKey;
  onNavigate: (route: RouteKey) => void;
}

const TABS: Array<{ key: RouteKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'explore', label: 'Explore', icon: Compass },
  { key: 'my-trips', label: 'Trips', icon: Map },
  { key: 'bookings', label: 'Bookings', icon: Ticket },
  { key: 'memories', label: 'Memories', icon: BookOpen },
];

export const BottomNavigation: React.FC<BottomNavigationProps> = ({ activeRoute, onNavigate }) => {
  const effective =
    activeRoute === 'trip-details'
      ? 'my-trips'
      : activeRoute === 'destination-details'
        ? 'explore'
        : activeRoute;

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#18323B]/10 pb-safe"
      aria-label="Mobile bottom navigation"
    >
      <div className="grid grid-cols-5 h-[58px]">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = effective === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors cursor-pointer ${
                active ? 'text-[#087F8C]' : 'text-[#5E7680] hover:text-[#18323B]'
              }`}
            >
              <Icon className="w-[21px] h-[21px] shrink-0" />
              <span className={`text-[11px] leading-none whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
