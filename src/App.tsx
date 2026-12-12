import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { WifiOff } from 'lucide-react';
import { BottomNavigation } from './components/BottomNavigation';
import { DestinationDetailModal } from './components/DestinationDetailModal';
import { Navbar } from './components/Navbar';
import { ToastStack } from './components/Toast';
import { INITIAL_DESTINATIONS } from './data/destinations';
import { DEFAULT_USER } from './data/sampleTrips';
import { useBookings } from './hooks/useBookings';
import { useMemories } from './hooks/useMemories';
import { useOffline } from './hooks/useOffline';
import { useTrips } from './hooks/useTrips';
import {
  auth,
  ensureCloudUserProfile,
  listCloudBudgetPlans,
  listCloudSavedDestinations,
  removeCloudDestination,
  saveCloudBudgetPlan,
  saveCloudDestination,
  signInWithGoogle,
  signOutAccount,
  type CloudBudgetPlan,
  type CloudSavedDestination,
} from './lib/firebase';
import { Bookings } from './pages/Bookings';
import { BudgetCalculator, type BudgetSeed } from './pages/BudgetCalculator';
import { CrowdPredictor } from './pages/CrowdPredictor';
import { DestinationDetails } from './pages/DestinationDetails';
import { EmergencyBuddy } from './pages/EmergencyBuddy';
import { Explore } from './pages/Explore';
import { HiddenGems } from './pages/HiddenGems';
import { Home } from './pages/Home';
import { Memories } from './pages/Memories';
import { MoodPlanner } from './pages/MoodPlanner';
import { MyTrips } from './pages/MyTrips';
import { Profile } from './pages/Profile';
import { SurpriseMe } from './pages/SurpriseMe';
import { TripDetails } from './pages/TripDetails';
import { WeatherAssistant } from './pages/WeatherAssistant';
import {
  fetchCurrencies,
  formatLocationLine,
  toLegacyDestination,
  type CurrencyRateItem,
  type GlobalDestination,
  type SmartBudgetEstimate,
  type TravelTypeOption,
} from './services/globalDestinationService';
import {
  createId,
  deleteItem,
  ensureSeeded,
  getAll,
  putItem,
  resetDemoDatabase,
  setPreference,
} from './services/storageService';
import { fetchWeatherForCity } from './services/weatherService';
import type {
  Booking,
  BookingCategory,
  Destination,
  EmergencyContact,
  ItineraryActivity,
  ItineraryDay,
  PackingItem,
  RouteKey,
  ToastMessage,
  TravelMood,
  User,
  WeatherData,
} from './types';
import { addDaysISO, isTripCompleted } from './utils/dateUtils';

const SAVED_GLOBAL_KEY = 'travellite_saved_global_v1';

const ROUTE_TITLES: Record<RouteKey, string> = {
  home: 'TravelLite',
  explore: 'Explore',
  'destination-details': 'Destination',
  'hidden-gems': 'Hidden Gems',
  'budget-calculator': 'Budget Calculator',
  'mood-planner': 'Mood Planner',
  'surprise-me': 'Surprise Me',
  'my-trips': 'My Trips',
  'trip-details': 'Trip Plan',
  bookings: 'Bookings',
  'crowd-predictor': 'Crowd Guide',
  'weather-assistant': 'Weather & Packing',
  'emergency-buddy': 'Emergency Buddy',
  memories: 'Memories',
  profile: 'Profile',
};

function loadLocalSavedGlobal(): CloudSavedDestination[] {
  try {
    const raw = window.localStorage.getItem(SAVED_GLOBAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistLocalSavedGlobal(items: CloudSavedDestination[]) {
  try {
    // Strip Google Place photo URLs before storing locally as well
    const sanitized = items.map((item) =>
      item.source === 'google_places' ? { ...item, imageUrl: '' } : item
    );
    window.localStorage.setItem(SAVED_GLOBAL_KEY, JSON.stringify(sanitized.slice(0, 100)));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

function buildItineraryFromDestination(dest: Destination, days: number): ItineraryDay[] {
  const safeDays = Math.max(1, Math.min(14, days));
  const result: ItineraryDay[] = [];
  for (let i = 1; i <= safeDays; i++) {
    const startIdx = (i - 1) * 2;
    const picked = dest.suggestedActivities.slice(startIdx, startIdx + 2);
    result.push({
      dayNumber: i,
      title:
        i === 1
          ? `Arrive in ${dest.name.split('&')[0].split(',')[0].trim()}`
          : i === safeDays
            ? 'Unhurried Morning & Return'
            : `Day ${i} Discovery`,
      activities: picked.map((title, idx) => ({
        id: createId('act'),
        time: idx === 0 ? '08:00' : '15:30',
        title,
        location: dest.location,
        category: idx === 0 ? 'Sightseeing' : 'Activity',
        estimatedCost: idx === 0 ? 250 : 400,
        notes: 'Suggested sample stop — edit or reorder freely.',
        completed: false,
      })),
    });
  }
  return result;
}

function mapBookingTypeToActivityCategory(
  type: Booking['type']
): ItineraryActivity['category'] {
  if (type === 'hotel') return 'Stay';
  if (type === 'activity') return 'Activity';
  return 'Transit';
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<RouteKey>('home');
  const [prevRoute, setPrevRoute] = useState<RouteKey>('home');
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Firebase Auth + cloud sync
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [savedGlobalDestinations, setSavedGlobalDestinations] = useState<CloudSavedDestination[]>(
    () => loadLocalSavedGlobal()
  );
  const [savedBudgetPlans, setSavedBudgetPlans] = useState<CloudBudgetPlan[]>([]);
  const [currencies, setCurrencies] = useState<CurrencyRateItem[]>([]);

  const [user, setUser] = useState<User>(DEFAULT_USER);
  const [destinations, setDestinations] = useState<Destination[]>(INITIAL_DESTINATIONS);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [packingItems, setPackingItems] = useState<PackingItem[]>([]);

  const [selectedDestination, setSelectedDestination] = useState<Destination | null>(null);
  const [activeGlobalDest, setActiveGlobalDest] = useState<GlobalDestination | null>(null);
  const [activeGlobalDestId, setActiveGlobalDestId] = useState<string>('');
  const [hiddenGemsSeed, setHiddenGemsSeed] = useState<
    { id?: string; query?: string; lat?: number; lng?: number } | undefined
  >(undefined);
  const [budgetSeed, setBudgetSeed] = useState<BudgetSeed | undefined>(undefined);

  const [selectedTripId, setSelectedTripId] = useState<string>('');
  const [prefillTripDest, setPrefillTripDest] = useState<Destination | null>(null);
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreKey, setExploreKey] = useState(0);
  const [moodSeed, setMoodSeed] = useState<TravelMood>('Peaceful');
  const [weatherCity, setWeatherCity] = useState('Kodaikanal');
  const [homeWeather, setHomeWeather] = useState<WeatherData | null>(null);
  const [homeWeatherLoading, setHomeWeatherLoading] = useState(true);

  const [bookingContext, setBookingContext] = useState<{
    category: BookingCategory;
    destination: string;
    tripId?: string;
    nonce: number;
  }>({ category: 'bus', destination: '', nonce: 0 });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const {
    isOffline,
    browserOnline,
    simulateOffline,
    setSimulateOffline,
    swReady,
    refreshOfflineCache,
  } = useOffline();

  const {
    trips,
    loadTrips,
    createTrip,
    updateTrip,
    removeTrip,
    addActivity,
    updateActivity,
    deleteActivity,
    reorderActivity,
    addDay,
    updateBundleExpenses,
  } = useTrips();

  const { memories, loadMemories, addMemory, updateMemory, removeMemory } = useMemories();
  const {
    bookings,
    loadBookings,
    addBooking,
    updateBookingStatus,
    linkBookingToTrip,
    removeBooking,
  } = useBookings();

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Tier 2 listener for Google Maps Platform quota exhaustion
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Track Firebase auth session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Hydrate cloud profile, saved worldwide places, and saved budget estimates once auth is ready
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || isOffline) {
      if (authReady && !firebaseUser) setSavedBudgetPlans([]);
      return;
    }
    let cancelled = false;
    const uid = firebaseUser.uid;
    ensureCloudUserProfile({
      uid,
      displayName: firebaseUser.displayName || user.name,
      email: firebaseUser.email || user.email,
      homeCity: user.preferences.homeCity,
      currency: user.preferences.currency || 'INR',
      travelStyle: user.preferences.travelStyle,
    }).catch(() => {});

    Promise.all([listCloudSavedDestinations(uid), listCloudBudgetPlans(uid)])
      .then(([cloudSaved, cloudPlans]) => {
        if (cancelled) return;
        setSavedGlobalDestinations((localItems) => {
          const map: Record<string, CloudSavedDestination> = {};
          for (const item of localItems) map[item.destinationId] = item;
          for (const item of cloudSaved) map[item.destinationId] = item;
          const merged = Object.values(map);
          persistLocalSavedGlobal(merged);
          return merged;
        });
        setSavedBudgetPlans(cloudPlans);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser?.uid, isOffline]);

  // Load currency rates once when online
  useEffect(() => {
    if (isOffline) return;
    let cancelled = false;
    fetchCurrencies()
      .then((res) => {
        if (!cancelled) setCurrencies(res.currencies || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOffline]);

  const hydrateAll = useCallback(async () => {
    await ensureSeeded();
    const [storedUsers, storedDests, storedContacts, storedPacking] = await Promise.all([
      getAll<User>('users'),
      getAll<Destination>('destinations'),
      getAll<EmergencyContact>('emergencyContacts'),
      getAll<PackingItem>('packingItems'),
      loadTrips(),
      loadMemories(),
      loadBookings(),
    ]);
    if (storedUsers[0]) setUser(storedUsers[0]);
    if (storedDests.length > 0) setDestinations(storedDests);
    setContacts(storedContacts);
    setPackingItems(storedPacking);
    setReady(true);
  }, [loadTrips, loadMemories, loadBookings]);

  useEffect(() => {
    void hydrateAll();
  }, [hydrateAll]);

  // Keep home weather synchronized with next upcoming trip city
  useEffect(() => {
    if (!ready) return;
    const upcoming = trips.find((t) => !isTripCompleted(t.endDate, t.status));
    const targetCity = upcoming?.destination || user.preferences.homeCity || 'Kodaikanal';
    let cancelled = false;
    setHomeWeatherLoading(true);
    fetchWeatherForCity(targetCity, isOffline).then((data) => {
      if (!cancelled) {
        setHomeWeather(data);
        setHomeWeatherLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ready, trips, user.preferences.homeCity, isOffline]);

  const displayCurrency = (user.preferences.currency || 'INR').toUpperCase();
  const usdRate = useMemo(() => {
    const found = currencies.find((c) => c.code === displayCurrency);
    return found?.rateFromUsd;
  }, [currencies, displayCurrency]);

  const savedGlobalIds = useMemo(
    () => new Set(savedGlobalDestinations.map((s) => s.destinationId)),
    [savedGlobalDestinations]
  );

  const navigate = useCallback(
    (next: RouteKey) => {
      setPrevRoute(route);
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [route]
  );

  const handleToggleOfflinePreview = useCallback(() => {
    if (!browserOnline) {
      notify('Your browser reports no internet connection right now.', 'info');
      return;
    }
    setSimulateOffline((prev) => {
      const next = !prev;
      notify(
        next
          ? 'Offline preview enabled. Live search, maps, and weather are paused.'
          : 'Back online.',
        'info'
      );
      return next;
    });
  }, [browserOnline, setSimulateOffline, notify]);

  const handleUpdateUser = useCallback(
    async (updated: User) => {
      setUser(updated);
      await putItem('users', updated);
      setPreference('travelStyle', updated.preferences.travelStyle);
      setPreference('homeCity', updated.preferences.homeCity);
      setPreference('currency', updated.preferences.currency || 'INR');
      if (firebaseUser?.uid && !isOffline) {
        ensureCloudUserProfile({
          uid: firebaseUser.uid,
          displayName: updated.name,
          email: firebaseUser.email || updated.email,
          homeCity: updated.preferences.homeCity,
          currency: updated.preferences.currency || 'INR',
          travelStyle: updated.preferences.travelStyle,
        }).catch(() => {});
      }
    },
    [firebaseUser, isOffline]
  );

  const handleSignInGoogle = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      notify(`Signed in as ${cred.user.displayName || cred.user.email || 'traveller'}.`);
    } catch {
      notify('Google sign-in was cancelled or unavailable in this window.', 'info');
    }
  }, [notify]);

  const handleSignOutGoogle = useCallback(async () => {
    await signOutAccount();
    setSavedBudgetPlans([]);
    notify('Signed out. Local trips remain stored on this device.', 'info');
  }, [notify]);

  const handleToggleSaveGlobal = useCallback(
    async (dest: GlobalDestination) => {
      const exists = savedGlobalIds.has(dest.id);
      if (exists) {
        setSavedGlobalDestinations((prev) => {
          const next = prev.filter((item) => item.destinationId !== dest.id);
          persistLocalSavedGlobal(next);
          return next;
        });
        notify(`Removed ${dest.destination_name} from saved places.`, 'info');
        if (firebaseUser?.uid && !isOffline) {
          removeCloudDestination(firebaseUser.uid, dest.id).catch(() => {});
        }
        return;
      }

      const record: CloudSavedDestination = {
        userId: firebaseUser?.uid || 'local',
        destinationId: dest.id,
        source: dest.source,
        sourcePlaceId: dest.source_place_id || dest.id,
        label: dest.destination_name,
        locationLabel: formatLocationLine(dest),
        countryCode: dest.country_code,
        primaryCategory: dest.category_name,
        imageUrl: dest.source === 'google_places' ? '' : dest.image_url,
        estimatedDailyUsd: dest.average_daily_budget_usd,
        note: '',
      };

      setSavedGlobalDestinations((prev) => {
        const next = [record, ...prev.filter((p) => p.destinationId !== dest.id)];
        persistLocalSavedGlobal(next);
        return next;
      });
      notify(`Saved ${dest.destination_name}.`);
      if (firebaseUser?.uid && !isOffline) {
        const { userId: _uid, ...payload } = record;
        saveCloudDestination(firebaseUser.uid, payload).catch(() => {});
      }
    },
    [savedGlobalIds, firebaseUser?.uid, isOffline, notify]
  );

  const handleRemoveSavedGlobal = useCallback(
    (destinationId: string) => {
      setSavedGlobalDestinations((prev) => {
        const next = prev.filter((item) => item.destinationId !== destinationId);
        persistLocalSavedGlobal(next);
        return next;
      });
      notify('Removed destination from saved list.', 'info');
      if (firebaseUser?.uid && !isOffline) {
        removeCloudDestination(firebaseUser.uid, destinationId).catch(() => {});
      }
    },
    [firebaseUser?.uid, isOffline, notify]
  );

  const handleSaveBudgetPlan = useCallback(
    async (estimate: SmartBudgetEstimate, travelType: TravelTypeOption) => {
      if (!firebaseUser?.uid) {
        notify('Sign in with Google to save budget estimates to your account.', 'info');
        return;
      }
      try {
        const saved = await saveCloudBudgetPlan(firebaseUser.uid, {
          origin: estimate.origin,
          destinationName: estimate.destination,
          countryCode: estimate.destinationCountryCode,
          days: estimate.days,
          travellers: estimate.travellers,
          travelType,
          currency: estimate.currency,
          totalEstimate: estimate.selected.totalGroup,
          perPersonEstimate: estimate.selected.perPerson,
          dailyEstimate: estimate.selected.dailyGroup,
        });
        setSavedBudgetPlans((prev) => [saved, ...prev]);
        notify(`Saved budget estimate for ${estimate.destination}.`);
      } catch {
        notify('Could not save budget estimate to your account.', 'error');
      }
    },
    [firebaseUser?.uid, notify]
  );

  const handleCreateTripFromEstimate = useCallback(
    async (estimate: SmartBudgetEstimate) => {
      const created = await createTrip({
        title: `${estimate.destination} Trip`,
        destination: estimate.destination,
        startLocation: estimate.origin || user.preferences.homeCity,
        startDate: addDaysISO(21),
        endDate: addDaysISO(21 + Math.max(1, estimate.days) - 1),
        budget: Math.round(estimate.selected.totalInr || estimate.selected.totalGroup),
        travellers: estimate.travellers,
        notes: `Created from Smart Budget Calculator (${estimate.currency} ${estimate.selected.totalGroup.toLocaleString()} est. group total). ${estimate.transportModeNote}`,
        status: 'upcoming',
        itinerary: Array.from({ length: Math.min(14, Math.max(1, estimate.days)) }, (_, idx) => ({
          dayNumber: idx + 1,
          title:
            idx === 0
              ? `Arrive in ${estimate.destination}`
              : idx === estimate.days - 1
                ? 'Departure & return'
                : `Explore ${estimate.destination} — Day ${idx + 1}`,
          activities: [],
        })),
      });
      setSelectedTripId(created.id);
      notify(`Created "${created.title}" in My Trips.`);
      navigate('trip-details');
    },
    [createTrip, user.preferences.homeCity, notify, navigate]
  );

  const handleToggleFavourite = useCallback(
    async (destId: string) => {
      const exists = user.favouriteDestinationIds.includes(destId);
      const nextFavs = exists
        ? user.favouriteDestinationIds.filter((id) => id !== destId)
        : [...user.favouriteDestinationIds, destId];
      await handleUpdateUser({ ...user, favouriteDestinationIds: nextFavs });
      notify(exists ? 'Removed from favourites.' : 'Saved to favourites.', 'info');
    },
    [user, handleUpdateUser, notify]
  );

  const handleSaveSuggestedTrip = useCallback(
    async (params: {
      destination: Destination;
      startLocation: string;
      budget: number;
      days: number;
      travellers?: number;
      mood?: TravelMood;
    }) => {
      const shortName = params.destination.name.split('&')[0].split(',')[0].trim();
      const created = await createTrip({
        title: `${shortName} ${params.mood || params.destination.moods[0] || ''} Trip`.replace(
          /\s+/g,
          ' '
        ),
        destination: shortName,
        startLocation: params.startLocation || user.preferences.homeCity,
        startDate: addDaysISO(14),
        endDate: addDaysISO(14 + Math.max(1, params.days) - 1),
        budget: Math.round(params.budget),
        travellers: params.travellers ?? 1,
        mood: params.mood ?? params.destination.moods[0],
        notes: `Saved from TravelLite recommendations (${params.destination.state}).`,
        status: 'upcoming',
        itinerary: buildItineraryFromDestination(params.destination, params.days),
      });
      setSelectedTripId(created.id);
      notify(`Saved "${created.title}" to My Trips.`);
    },
    [createTrip, user.preferences.homeCity, notify]
  );

  const handleAddBookingToItinerary = useCallback(
    async (booking: Booking, tripId: string, dayNumber: number) => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      const alreadyLinked = target.itinerary.some((day) =>
        day.activities.some((a) => a.linkedBookingId === booking.id)
      );
      if (alreadyLinked) {
        notify('This booking is already in the trip itinerary.', 'info');
        return;
      }
      await addActivity(tripId, dayNumber, {
        time: booking.departureTime || (booking.type === 'hotel' ? '14:00' : '09:00'),
        title: booking.title,
        location: booking.origin
          ? `${booking.origin} → ${booking.destination}`
          : booking.destination,
        category: mapBookingTypeToActivityCategory(booking.type),
        estimatedCost: booking.estimatedAmount,
        notes: `Ref: ${booking.referenceCode} (${booking.provider})${booking.seatOrRoomInfo ? ` · ${booking.seatOrRoomInfo}` : ''}`,
        completed: false,
        linkedBookingId: booking.id,
      });
      notify(`Added "${booking.title}" to Day ${dayNumber} of ${target.title}.`);
    },
    [trips, addActivity, notify]
  );

  const handleCreateBooking = useCallback(
    async (
      input: Omit<Booking, 'id' | 'createdAt'>,
      shouldAddToItinerary: boolean,
      dayNumber: number
    ) => {
      const saved = await addBooking(input);
      if (shouldAddToItinerary && saved.tripId) {
        await handleAddBookingToItinerary(saved, saved.tripId, dayNumber);
      } else {
        notify(
          saved.recordKind === 'demo-draft'
            ? 'Saved demo booking draft to My Bookings (no payment charged).'
            : 'Saved external booking reference offline.'
        );
      }
    },
    [addBooking, handleAddBookingToItinerary, notify]
  );

  const handleAddPacking = useCallback(
    async (name: string, category: PackingItem['category']) => {
      const item: PackingItem = { id: createId('pk'), name, category, isPacked: false };
      setPackingItems((prev) => [item, ...prev]);
      await putItem('packingItems', item);
    },
    []
  );

  const handleTogglePacking = useCallback(
    async (id: string) => {
      const existing = packingItems.find((i) => i.id === id);
      if (!existing) return;
      const updated = { ...existing, isPacked: !existing.isPacked };
      setPackingItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      await putItem('packingItems', updated);
    },
    [packingItems]
  );

  const handleRemovePacking = useCallback(async (id: string) => {
    setPackingItems((prev) => prev.filter((i) => i.id !== id));
    await deleteItem('packingItems', id);
  }, []);

  const handleClearPacked = useCallback(async () => {
    const packedIds = packingItems.filter((i) => i.isPacked).map((i) => i.id);
    setPackingItems((prev) => prev.filter((i) => !i.isPacked));
    await Promise.all(packedIds.map((id) => deleteItem('packingItems', id)));
    notify('Cleared packed items.');
  }, [packingItems, notify]);

  const handleAddContact = useCallback(async (input: Omit<EmergencyContact, 'id'>) => {
    const created: EmergencyContact = { ...input, id: createId('ec') };
    setContacts((prev) => [...prev, created]);
    await putItem('emergencyContacts', created);
  }, []);

  const handleUpdateContact = useCallback(async (updated: EmergencyContact) => {
    setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    await putItem('emergencyContacts', updated);
  }, []);

  const handleDeleteContact = useCallback(
    async (id: string) => {
      setContacts((prev) => prev.filter((c) => c.id !== id));
      await deleteItem('emergencyContacts', id);
      notify('Emergency contact deleted.');
    },
    [notify]
  );

  const activeTrip = trips.find((t) => t.id === selectedTripId) ?? trips[0];

  const openTripDetails = (tripId: string) => {
    setSelectedTripId(tripId);
    navigate('trip-details');
  };

  const openPlanDestination = (dest: Destination) => {
    setPrefillTripDest(dest);
    navigate('my-trips');
  };

  const openPlanGlobalDestination = (dest: GlobalDestination) => {
    setPrefillTripDest(toLegacyDestination(dest));
    navigate('my-trips');
  };

  const openGlobalDetails = (destOrId: GlobalDestination | string) => {
    if (typeof destOrId === 'string') {
      setActiveGlobalDest(null);
      setActiveGlobalDestId(destOrId);
    } else {
      setActiveGlobalDest(destOrId);
      setActiveGlobalDestId(destOrId.id);
    }
    navigate('destination-details');
  };

  const openHiddenGemsWith = (seed?: { id?: string; query?: string; lat?: number; lng?: number }) => {
    setHiddenGemsSeed(seed);
    navigate('hidden-gems');
  };

  const openBudgetWith = (seed?: BudgetSeed) => {
    setBudgetSeed(seed);
    navigate('budget-calculator');
  };

  const openBookingsWith = (category: BookingCategory, destination: string, tripId?: string) => {
    setBookingContext((prev) => ({
      category,
      destination,
      tripId,
      nonce: prev.nonce + 1,
    }));
    navigate('bookings');
  };

  return (
    <div className="min-h-dvh bg-[#FAF9F4] text-[#18323B] flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        <Navbar
          activeRoute={route}
          onNavigate={navigate}
          onBack={() =>
            navigate(
              route === 'trip-details'
                ? 'my-trips'
                : route === 'destination-details'
                  ? 'explore'
                  : prevRoute || 'home'
            )
          }
          user={user}
          isOffline={isOffline}
          onToggleOfflinePreview={handleToggleOfflinePreview}
          pageTitle={
            route === 'trip-details' && activeTrip
              ? activeTrip.title
              : route === 'destination-details' && activeGlobalDest
                ? activeGlobalDest.destination_name
                : ROUTE_TITLES[route]
          }
        />

        <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
          {isOffline && (
            <div
              role="status"
              className="bg-[#18323B] text-white px-4 sm:px-6 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2">
                <WifiOff className="w-3.5 h-3.5 text-[#FF8066] shrink-0" />
                <span>
                  Offline trip mode · Saved itineraries, reference destinations, emergency contacts, checklists, bookings, and memories remain accessible. Live global search, interactive maps, and weather are paused.
                </span>
              </span>
              {browserOnline && simulateOffline && (
                <button
                  type="button"
                  onClick={() => setSimulateOffline(false)}
                  className="font-semibold text-[#DDF3ED] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Go online
                </button>
              )}
            </div>
          )}

          <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-24 md:pb-12">
            {!ready ? (
              <div className="space-y-6 animate-pulse">
                <div className="h-72 rounded-3xl bg-[#DDF3ED]/55" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="h-44 rounded-2xl bg-white" />
                  <div className="h-44 rounded-2xl bg-white" />
                  <div className="h-44 rounded-2xl bg-white" />
                </div>
              </div>
            ) : (
              <>
                {route === 'home' && (
                  <Home
                    user={user}
                    destinations={destinations}
                    savedGlobalIds={savedGlobalIds}
                    displayCurrency={displayCurrency}
                    usdRate={usdRate}
                    trips={trips}
                    bookings={bookings}
                    weather={homeWeather}
                    weatherLoading={homeWeatherLoading}
                    isOffline={isOffline}
                    onToggleOfflinePreview={handleToggleOfflinePreview}
                    onNavigate={navigate}
                    onSearchExplore={(q) => {
                      setExploreQuery(q);
                      setExploreKey((k) => k + 1);
                      navigate('explore');
                    }}
                    onOpenMood={(m) => {
                      setMoodSeed(m);
                      navigate('mood-planner');
                    }}
                    onSelectDestination={setSelectedDestination}
                    onToggleFavourite={handleToggleFavourite}
                    onOpenGlobalDetails={openGlobalDetails}
                    onToggleSaveGlobal={(d) => void handleToggleSaveGlobal(d)}
                    onPlanGlobalDestination={openPlanGlobalDestination}
                    onOpenTrip={openTripDetails}
                    onPlanDestination={openPlanDestination}
                  />
                )}

                {route === 'explore' && (
                  <Explore
                    key={exploreKey}
                    initialQuery={exploreQuery}
                    isOffline={isOffline}
                    savedIds={savedGlobalIds}
                    displayCurrency={displayCurrency}
                    usdRate={usdRate}
                    offlineDestinations={destinations}
                    offlineFavouriteIds={user.favouriteDestinationIds}
                    onToggleSave={(d) => void handleToggleSaveGlobal(d)}
                    onOpenDetails={openGlobalDetails}
                    onPlanTrip={openPlanGlobalDestination}
                    onOpenHiddenGems={openHiddenGemsWith}
                    onOpenBudget={openBudgetWith}
                    onSelectOfflineDestination={setSelectedDestination}
                    onToggleOfflineFavourite={handleToggleFavourite}
                    onPlanOfflineDestination={openPlanDestination}
                  />
                )}

                {route === 'destination-details' && (
                  <DestinationDetails
                    destinationId={activeGlobalDestId}
                    initialDestination={activeGlobalDest}
                    isOffline={isOffline}
                    isSaved={savedGlobalIds.has(activeGlobalDestId)}
                    savedIds={savedGlobalIds}
                    displayCurrency={displayCurrency}
                    usdRate={usdRate}
                    onBack={() =>
                      navigate(prevRoute === 'destination-details' ? 'explore' : prevRoute || 'explore')
                    }
                    onToggleSave={(d) => void handleToggleSaveGlobal(d)}
                    onPlanTrip={openPlanGlobalDestination}
                    onOpenDetails={openGlobalDetails}
                    onOpenHiddenGems={(d) =>
                      openHiddenGemsWith({
                        id: d.id,
                        query: d.destination_name,
                        lat: d.latitude,
                        lng: d.longitude,
                      })
                    }
                    onOpenBudget={(d, days) =>
                      openBudgetWith({
                        destination: d.destination_name,
                        countryCode: d.country_code,
                        lat: d.latitude,
                        lng: d.longitude,
                        averageDailyUsd: d.average_daily_budget_usd,
                        days,
                      })
                    }
                    onOpenWeatherAssistant={(city) => {
                      setWeatherCity(city);
                      navigate('weather-assistant');
                    }}
                  />
                )}

                {route === 'hidden-gems' && (
                  <HiddenGems
                    seed={hiddenGemsSeed}
                    isOffline={isOffline}
                    savedIds={savedGlobalIds}
                    displayCurrency={displayCurrency}
                    usdRate={usdRate}
                    onToggleSave={(d) => void handleToggleSaveGlobal(d)}
                    onOpenDetails={openGlobalDetails}
                    onPlanTrip={openPlanGlobalDestination}
                  />
                )}

                {route === 'budget-calculator' && (
                  <BudgetCalculator
                    seed={budgetSeed}
                    defaultOrigin={user.preferences.homeCity}
                    defaultCurrency={displayCurrency}
                    currencies={currencies}
                    isOffline={isOffline}
                    isSignedIn={Boolean(firebaseUser?.uid)}
                    savedPlans={savedBudgetPlans}
                    onSignIn={handleSignInGoogle}
                    onSavePlan={handleSaveBudgetPlan}
                    onCreateTripFromEstimate={handleCreateTripFromEstimate}
                  />
                )}

                {route === 'mood-planner' && (
                  <MoodPlanner
                    destinations={destinations}
                    initialMood={moodSeed}
                    defaultCity={user.preferences.homeCity}
                    onSaveRecommendation={handleSaveSuggestedTrip}
                    onSelectDestination={setSelectedDestination}
                  />
                )}

                {route === 'surprise-me' && (
                  <SurpriseMe
                    destinations={destinations}
                    defaultCity={user.preferences.homeCity}
                    onSaveTrip={handleSaveSuggestedTrip}
                    onSelectDestination={setSelectedDestination}
                  />
                )}

                {route === 'my-trips' && (
                  <MyTrips
                    trips={trips}
                    bookings={bookings}
                    defaultCity={user.preferences.homeCity}
                    prefillDestination={prefillTripDest}
                    onClearPrefill={() => setPrefillTripDest(null)}
                    onCreateTrip={async (data) => {
                      const created = await createTrip(data);
                      notify(`Created trip "${created.title}".`);
                      return created;
                    }}
                    onUpdateTrip={async (updated) => {
                      const saved = await updateTrip(updated);
                      notify(`Updated "${saved.title}".`);
                      return saved;
                    }}
                    onDeleteTrip={async (id) => {
                      await removeTrip(id);
                      notify('Trip deleted.');
                    }}
                    onOpenTrip={openTripDetails}
                  />
                )}

                {route === 'trip-details' && activeTrip && (
                  <TripDetails
                    trip={activeTrip}
                    bookings={bookings}
                    onBack={() => navigate('my-trips')}
                    onUpdateTrip={updateTrip}
                    onAddActivity={addActivity}
                    onUpdateActivity={updateActivity}
                    onDeleteActivity={deleteActivity}
                    onReorderActivity={reorderActivity}
                    onAddDay={addDay}
                    onUpdateBundleExpenses={updateBundleExpenses}
                    onOpenBookingsForTrip={openBookingsWith}
                    onAddBookingToItinerary={handleAddBookingToItinerary}
                    onUnlinkBooking={async (bkId) => {
                      await linkBookingToTrip(bkId, undefined);
                      notify('Booking unlinked from this trip.', 'info');
                    }}
                    onNotify={(msg) => notify(msg)}
                  />
                )}

                {route === 'trip-details' && !activeTrip && (
                  <div className="bg-white rounded-2xl border border-[#18323B]/8 p-10 text-center">
                    <p className="text-sm text-[#4A636C]">This trip could not be found.</p>
                    <button
                      type="button"
                      onClick={() => navigate('my-trips')}
                      className="mt-4 min-h-[42px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-medium cursor-pointer"
                    >
                      Back to My Trips
                    </button>
                  </div>
                )}

                {route === 'bookings' && (
                  <Bookings
                    key={bookingContext.nonce}
                    initialCategory={bookingContext.category}
                    initialDestination={bookingContext.destination}
                    initialTripId={bookingContext.tripId}
                    defaultCity={user.preferences.homeCity}
                    defaultPassengerName={user.name}
                    trips={trips}
                    bookings={bookings}
                    isOffline={isOffline}
                    onAddBooking={handleCreateBooking}
                    onUpdateStatus={async (id, status) => {
                      await updateBookingStatus(id, status);
                      notify(`Reservation marked as ${status}.`, 'info');
                    }}
                    onLinkToTrip={async (id, tripId) => {
                      await linkBookingToTrip(id, tripId);
                      notify(tripId ? 'Linked booking to trip bundle.' : 'Removed trip link.', 'info');
                    }}
                    onAddExistingToItinerary={handleAddBookingToItinerary}
                    onDeleteBooking={async (id) => {
                      await removeBooking(id);
                      notify('Booking removed from My Bookings.');
                    }}
                  />
                )}

                {route === 'crowd-predictor' && (
                  <CrowdPredictor
                    destinations={destinations}
                    isOffline={isOffline}
                    onSelectDestination={setSelectedDestination}
                  />
                )}

                {route === 'weather-assistant' && (
                  <WeatherAssistant
                    initialCity={weatherCity}
                    isOffline={isOffline}
                    packingItems={packingItems}
                    onAddPackingItem={handleAddPacking}
                    onTogglePackingItem={handleTogglePacking}
                    onRemovePackingItem={handleRemovePacking}
                    onClearPacked={handleClearPacked}
                    onNotify={(msg) => notify(msg)}
                  />
                )}

                {route === 'emergency-buddy' && (
                  <EmergencyBuddy
                    user={user}
                    trips={trips}
                    contacts={contacts}
                    isOffline={isOffline}
                    onAddContact={handleAddContact}
                    onUpdateContact={handleUpdateContact}
                    onDeleteContact={handleDeleteContact}
                    onNotify={notify}
                  />
                )}

                {route === 'memories' && (
                  <Memories
                    memories={memories}
                    onAdd={addMemory}
                    onUpdate={updateMemory}
                    onDelete={removeMemory}
                    onNotify={notify}
                  />
                )}

                {route === 'profile' && (
                  <Profile
                    user={user}
                    accountUser={
                      firebaseUser
                        ? {
                            uid: firebaseUser.uid,
                            displayName: firebaseUser.displayName,
                            email: firebaseUser.email,
                          }
                        : null
                    }
                    savedGlobalDestinations={savedGlobalDestinations}
                    currencies={currencies}
                    destinations={destinations}
                    trips={trips}
                    isOffline={isOffline}
                    browserOnline={browserOnline}
                    swReady={swReady}
                    onSignInGoogle={handleSignInGoogle}
                    onSignOutGoogle={handleSignOutGoogle}
                    onOpenSavedGlobal={(saved) => openGlobalDetails(saved.destinationId)}
                    onRemoveSavedGlobal={handleRemoveSavedGlobal}
                    onToggleOfflinePreview={handleToggleOfflinePreview}
                    onRefreshCache={refreshOfflineCache}
                    onUpdateUser={handleUpdateUser}
                    onToggleFavourite={handleToggleFavourite}
                    onSelectDestination={setSelectedDestination}
                    onOpenTrip={openTripDetails}
                    onResetDemoData={async () => {
                      await resetDemoDatabase();
                      await hydrateAll();
                      notify('Restored default sample data.');
                    }}
                    onNotify={notify}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <BottomNavigation activeRoute={route} onNavigate={navigate} />

      <DestinationDetailModal
        destination={selectedDestination}
        homeCity={user.preferences.homeCity}
        isFavourite={
          selectedDestination
            ? user.favouriteDestinationIds.includes(selectedDestination.id)
            : false
        }
        isOffline={isOffline}
        onClose={() => setSelectedDestination(null)}
        onToggleFavourite={handleToggleFavourite}
        onPlanTrip={openPlanDestination}
        onSearchBookings={(dest) => {
          const shortName = dest.name.split('&')[0].split(',')[0].trim();
          openBookingsWith('bus', shortName);
        }}
        onOpenWeather={(city) => {
          setWeatherCity(city);
          navigate('weather-assistant');
        }}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
