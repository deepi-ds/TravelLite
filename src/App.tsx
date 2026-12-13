import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { LogIn, Sparkles, WifiOff, X } from 'lucide-react';
import { BottomNavigation } from './components/BottomNavigation';
import { DestinationDetailModal } from './components/DestinationDetailModal';
import { Navbar } from './components/Navbar';
import { ProfileOnboardingModal, WelcomeAuthGate } from './components/OnboardingFlow';
import { ToastStack } from './components/Toast';
import { INITIAL_DESTINATIONS } from './data/destinations';
import { createEmptyUser } from './data/sampleTrips';
import { useBookings } from './hooks/useBookings';
import { useMemories } from './hooks/useMemories';
import { useOffline } from './hooks/useOffline';
import { useTrips } from './hooks/useTrips';
import {
  auth,
  deleteCloudBooking,
  deleteCloudEmergencyContact,
  deleteCloudMemory,
  deleteCloudPackingItem,
  deleteCloudTrip,
  getCloudUserProfile,
  listCloudBookings,
  listCloudBudgetPlans,
  listCloudEmergencyContacts,
  listCloudMemories,
  listCloudPackingItems,
  listCloudSavedDestinations,
  listCloudTrips,
  removeCloudDestination,
  saveCloudBooking,
  saveCloudBudgetPlan,
  saveCloudDestination,
  saveCloudEmergencyContact,
  saveCloudMemory,
  saveCloudPackingItem,
  saveCloudTrip,
  saveCloudUserProfile,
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
  ensurePublicCatalogSeeded,
  getAll,
  migrateLegacyLocalDataForUser,
  putItem,
  putMany,
  seedIsolatedDemoWorkspace,
  setActiveStorageNamespace,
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
  Memory,
  PackingItem,
  RouteKey,
  ToastMessage,
  TravelMood,
  Trip,
  User,
  WeatherData,
} from './types';
import { addDaysISO, isTripCompleted } from './utils/dateUtils';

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

function savedGlobalKey(namespace: string): string {
  const safe = (namespace || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'guest';
  return `travellite_saved_global_${safe}_v1`;
}

function loadLocalSavedGlobal(namespace: string): CloudSavedDestination[] {
  try {
    const raw = window.localStorage.getItem(savedGlobalKey(namespace));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistLocalSavedGlobal(namespace: string, items: CloudSavedDestination[]) {
  try {
    // Strip Google Place photo URLs before storing locally as well
    const sanitized = items.map((item) =>
      item.source === 'google_places' ? { ...item, imageUrl: '' } : item
    );
    window.localStorage.setItem(savedGlobalKey(namespace), JSON.stringify(sanitized.slice(0, 100)));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

function mergeById<T extends { id: string }>(localItems: T[], cloudItems: T[]): {
  merged: T[];
  localOnly: T[];
} {
  const map = new Map<string, T>();
  for (const item of localItems) map.set(item.id, item);
  const cloudIds = new Set<string>();
  for (const item of cloudItems) {
    cloudIds.add(item.id);
    map.set(item.id, item);
  }
  const localOnly = localItems.filter((item) => !cloudIds.has(item.id));
  return { merged: Array.from(map.values()), localOnly };
}

function mergeMemoriesPreservingLocalPhotos(localItems: Memory[], cloudItems: Memory[]): {
  merged: Memory[];
  localOnly: Memory[];
} {
  const localPhotoById = new Map<string, string>();
  for (const m of localItems) {
    if (m.image) localPhotoById.set(m.id, m.image);
  }
  const map = new Map<string, Memory>();
  for (const item of localItems) map.set(item.id, item);
  const cloudIds = new Set<string>();
  for (const item of cloudItems) {
    cloudIds.add(item.id);
    const localPhoto = localPhotoById.get(item.id);
    map.set(item.id, {
      ...item,
      image: item.image || localPhoto,
    });
  }
  const localOnly = localItems.filter((item) => !cloudIds.has(item.id));
  return { merged: Array.from(map.values()), localOnly };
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

  // Auth, Demo Mode & Onboarding states
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [guestBrowse, setGuestBrowse] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const [savedGlobalDestinations, setSavedGlobalDestinations] = useState<CloudSavedDestination[]>([]);
  const [savedBudgetPlans, setSavedBudgetPlans] = useState<CloudBudgetPlan[]>([]);
  const [currencies, setCurrencies] = useState<CurrencyRateItem[]>([]);

  const [user, setUser] = useState<User>(() => createEmptyUser());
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
  const lastNamespaceRef = useRef<string>('');

  const {
    isOffline,
    browserOnline,
    simulateOffline,
    setSimulateOffline,
    swReady,
    refreshOfflineCache,
  } = useOffline();

  const canCloudSync = Boolean(firebaseUser?.uid && !isDemoMode && !isOffline && !needsOnboarding);
  const activeNamespace = firebaseUser?.uid ? firebaseUser.uid : isDemoMode ? 'demo' : 'guest';

  const tripSync = useMemo(
    () => ({
      onUpsert: (trip: Trip) => {
        if (canCloudSync && firebaseUser?.uid) {
          return saveCloudTrip(firebaseUser.uid, trip).catch(() => {});
        }
      },
      onDelete: (tripId: string) => {
        if (canCloudSync && firebaseUser?.uid) {
          return deleteCloudTrip(firebaseUser.uid, tripId).catch(() => {});
        }
      },
    }),
    [canCloudSync, firebaseUser?.uid]
  );

  const bookingSync = useMemo(
    () => ({
      onUpsert: (booking: Booking) => {
        if (canCloudSync && firebaseUser?.uid) {
          return saveCloudBooking(firebaseUser.uid, booking).catch(() => {});
        }
      },
      onDelete: (bookingId: string) => {
        if (canCloudSync && firebaseUser?.uid) {
          return deleteCloudBooking(firebaseUser.uid, bookingId).catch(() => {});
        }
      },
    }),
    [canCloudSync, firebaseUser?.uid]
  );

  const memorySync = useMemo(
    () => ({
      onUpsert: (memory: Memory) => {
        if (canCloudSync && firebaseUser?.uid) {
          return saveCloudMemory(firebaseUser.uid, memory).catch(() => {});
        }
      },
      onDelete: (memoryId: string) => {
        if (canCloudSync && firebaseUser?.uid) {
          return deleteCloudMemory(firebaseUser.uid, memoryId).catch(() => {});
        }
      },
    }),
    [canCloudSync, firebaseUser?.uid]
  );

  const {
    trips,
    replaceTrips,
    createTrip,
    updateTrip,
    removeTrip,
    addActivity,
    updateActivity,
    deleteActivity,
    reorderActivity,
    addDay,
    updateBundleExpenses,
  } = useTrips(tripSync);

  const { memories, replaceMemories, addMemory, updateMemory, removeMemory } =
    useMemories(memorySync);
  const {
    bookings,
    replaceBookings,
    addBooking,
    updateBookingStatus,
    linkBookingToTrip,
    removeBooking,
  } = useBookings(bookingSync);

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
      if (u) {
        setIsDemoMode(false);
        setGuestBrowse(true);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Hydrate isolated per-UID or demo/guest workspace whenever account identity changes
  const hydrateWorkspace = useCallback(async () => {
    if (!authReady) return;

    const uid = firebaseUser?.uid || '';
    const targetNamespace = uid || (isDemoMode ? 'demo' : 'guest');

    if (lastNamespaceRef.current !== targetNamespace) {
      // Immediately clear in-memory personal data on account change so User A never flashes to User B
      setUser(createEmptyUser({ id: uid }));
      replaceTrips([]);
      replaceBookings([]);
      replaceMemories([]);
      setContacts([]);
      setPackingItems([]);
      setSavedGlobalDestinations([]);
      setSavedBudgetPlans([]);
      setSelectedTripId('');
      setNeedsOnboarding(false);
      lastNamespaceRef.current = targetNamespace;
    }

    setActiveStorageNamespace(targetNamespace);
    await ensurePublicCatalogSeeded();
    const publicDests = await getAll<Destination>('destinations');
    if (publicDests.length > 0) setDestinations(publicDests);

    if (!uid && isDemoMode) {
      const existingDemoUsers = await getAll<User>('users', 'demo');
      if (existingDemoUsers.length === 0) {
        await seedIsolatedDemoWorkspace();
      }
      const [demoUsers, demoTrips, demoMemories, demoBookings, demoContacts, demoPacking] =
        await Promise.all([
          getAll<User>('users', 'demo'),
          getAll<Trip>('trips', 'demo'),
          getAll<Memory>('memories', 'demo'),
          getAll<Booking>('bookings', 'demo'),
          getAll<EmergencyContact>('emergencyContacts', 'demo'),
          getAll<PackingItem>('packingItems', 'demo'),
        ]);
      setUser(demoUsers[0] ?? createEmptyUser());
      replaceTrips(demoTrips);
      replaceMemories(demoMemories);
      replaceBookings(demoBookings);
      setContacts(demoContacts);
      setPackingItems(demoPacking);
      setSavedGlobalDestinations(loadLocalSavedGlobal('demo'));
      setSavedBudgetPlans([]);
      setNeedsOnboarding(false);
      setReady(true);
      return;
    }

    if (!uid && !isDemoMode) {
      // Guest browse starts empty without sample profile/trips
      const [guestUsers, guestTrips, guestMemories, guestBookings, guestContacts, guestPacking] =
        await Promise.all([
          getAll<User>('users', 'guest'),
          getAll<Trip>('trips', 'guest'),
          getAll<Memory>('memories', 'guest'),
          getAll<Booking>('bookings', 'guest'),
          getAll<EmergencyContact>('emergencyContacts', 'guest'),
          getAll<PackingItem>('packingItems', 'guest'),
        ]);
      setUser(guestUsers[0] ?? createEmptyUser());
      replaceTrips(guestTrips);
      replaceMemories(guestMemories);
      replaceBookings(guestBookings);
      setContacts(guestContacts);
      setPackingItems(guestPacking);
      setSavedGlobalDestinations(loadLocalSavedGlobal('guest'));
      setSavedBudgetPlans([]);
      setNeedsOnboarding(false);
      setReady(true);
      return;
    }

    // Authenticated real user workspace (UID-scoped)
    await migrateLegacyLocalDataForUser(uid);

    const [localUsers, localTrips, localMemories, localBookings, localContacts, localPacking] =
      await Promise.all([
        getAll<User>('users', uid),
        getAll<Trip>('trips', uid),
        getAll<Memory>('memories', uid),
        getAll<Booking>('bookings', uid),
        getAll<EmergencyContact>('emergencyContacts', uid),
        getAll<PackingItem>('packingItems', uid),
      ]);

    const localSavedGlobal = loadLocalSavedGlobal(uid);
    const localProfile = localUsers[0];

    if (localProfile) {
      setUser(localProfile);
    } else {
      setUser(
        createEmptyUser({
          id: uid,
          name: firebaseUser?.displayName || '',
          email: firebaseUser?.email || '',
          onboardingCompleted: false,
        })
      );
    }
    replaceTrips(localTrips);
    replaceMemories(localMemories);
    replaceBookings(localBookings);
    setContacts(localContacts);
    setPackingItems(localPacking);
    setSavedGlobalDestinations(localSavedGlobal);

    if (isOffline) {
      setNeedsOnboarding(!(localProfile && localProfile.onboardingCompleted));
      setReady(true);
      return;
    }

    try {
      let cloudProfile = await getCloudUserProfile(uid);

      if (!cloudProfile) {
        if (localProfile && localProfile.onboardingCompleted && localProfile.name && localProfile.email) {
          cloudProfile = await saveCloudUserProfile({
            ...localProfile,
            id: uid,
          });
        } else {
          // Brand-new Google user: wait for onboarding form submission before creating /users/{uid}
          setUser(
            createEmptyUser({
              id: uid,
              name: firebaseUser?.displayName || '',
              email: firebaseUser?.email || '',
              onboardingCompleted: false,
            })
          );
          setNeedsOnboarding(true);
          setReady(true);
          return;
        }
      }

      const mergedProfile: User = {
        ...cloudProfile,
        avatar: localProfile?.avatar,
      };
      setUser(mergedProfile);
      await putItem<User>('users', mergedProfile, uid);
      setPreference('travelStyle', mergedProfile.preferences.travelStyle, uid);
      setPreference('homeCity', mergedProfile.preferences.homeCity, uid);
      setPreference('currency', mergedProfile.preferences.currency || 'INR', uid);

      if (mergedProfile.onboardingCompleted === false) {
        setNeedsOnboarding(true);
        setReady(true);
        return;
      }
      setNeedsOnboarding(false);

      const [
        cloudSaved,
        cloudPlans,
        cloudTrips,
        cloudBookings,
        cloudMemories,
        cloudContacts,
        cloudPacking,
      ] = await Promise.all([
        listCloudSavedDestinations(uid),
        listCloudBudgetPlans(uid),
        listCloudTrips(uid),
        listCloudBookings(uid),
        listCloudMemories(uid),
        listCloudEmergencyContacts(uid),
        listCloudPackingItems(uid),
      ]);

      // Merge local & cloud saved destinations
      const savedMap: Record<string, CloudSavedDestination> = {};
      const cloudSavedIds = new Set<string>();
      for (const item of localSavedGlobal) savedMap[item.destinationId] = item;
      for (const item of cloudSaved) {
        cloudSavedIds.add(item.destinationId);
        savedMap[item.destinationId] = item;
      }
      const localOnlySaved = localSavedGlobal.filter((s) => !cloudSavedIds.has(s.destinationId));
      const mergedSaved = Object.values(savedMap);
      persistLocalSavedGlobal(uid, mergedSaved);
      setSavedGlobalDestinations(mergedSaved);
      for (const s of localOnlySaved) {
        const { userId: _u, ...payload } = s;
        saveCloudDestination(uid, payload).catch(() => {});
      }

      setSavedBudgetPlans(cloudPlans);

      const tripMerge = mergeById(localTrips, cloudTrips);
      replaceTrips(tripMerge.merged);
      if (tripMerge.merged.length > 0) await putMany('trips', tripMerge.merged, uid);
      for (const t of tripMerge.localOnly) saveCloudTrip(uid, t).catch(() => {});

      const bookingMerge = mergeById(localBookings, cloudBookings);
      replaceBookings(bookingMerge.merged);
      if (bookingMerge.merged.length > 0) await putMany('bookings', bookingMerge.merged, uid);
      for (const b of bookingMerge.localOnly) saveCloudBooking(uid, b).catch(() => {});

      const memoryMerge = mergeMemoriesPreservingLocalPhotos(localMemories, cloudMemories);
      replaceMemories(memoryMerge.merged);
      if (memoryMerge.merged.length > 0) await putMany('memories', memoryMerge.merged, uid);
      for (const m of memoryMerge.localOnly) saveCloudMemory(uid, m).catch(() => {});

      const contactMerge = mergeById(localContacts, cloudContacts);
      setContacts(contactMerge.merged);
      if (contactMerge.merged.length > 0) {
        await putMany('emergencyContacts', contactMerge.merged, uid);
      }
      for (const c of contactMerge.localOnly) saveCloudEmergencyContact(uid, c).catch(() => {});

      const packingMerge = mergeById(localPacking, cloudPacking);
      setPackingItems(packingMerge.merged);
      if (packingMerge.merged.length > 0) await putMany('packingItems', packingMerge.merged, uid);
      for (const p of packingMerge.localOnly) saveCloudPackingItem(uid, p).catch(() => {});
    } catch {
      // Firestore errors logged via handleFirestoreError; local offline cache remains usable
    }

    setReady(true);
  }, [
    authReady,
    firebaseUser?.uid,
    firebaseUser?.displayName,
    firebaseUser?.email,
    isDemoMode,
    isOffline,
    replaceTrips,
    replaceBookings,
    replaceMemories,
  ]);

  useEffect(() => {
    void hydrateWorkspace();
  }, [hydrateWorkspace]);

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
      const scopedUser: User = {
        ...updated,
        id: firebaseUser?.uid || updated.id || activeNamespace,
      };
      setUser(scopedUser);
      await putItem('users', scopedUser, activeNamespace);
      setPreference('travelStyle', scopedUser.preferences.travelStyle, activeNamespace);
      setPreference('homeCity', scopedUser.preferences.homeCity, activeNamespace);
      setPreference('currency', scopedUser.preferences.currency || 'INR', activeNamespace);
      if (firebaseUser?.uid && !isDemoMode && !isOffline) {
        await saveCloudUserProfile({
          ...scopedUser,
          id: firebaseUser.uid,
          email: scopedUser.email || firebaseUser.email || '',
        });
      }
    },
    [firebaseUser?.uid, firebaseUser?.email, activeNamespace, isDemoMode, isOffline]
  );

  const handleCompleteOnboarding = useCallback(
    async (profile: User) => {
      if (!firebaseUser?.uid) return;
      const completedProfile: User = {
        ...profile,
        id: firebaseUser.uid,
        onboardingCompleted: true,
      };
      if (!isOffline) {
        await saveCloudUserProfile(completedProfile);
      }
      await putItem('users', completedProfile, firebaseUser.uid);
      setPreference('travelStyle', completedProfile.preferences.travelStyle, firebaseUser.uid);
      setPreference('homeCity', completedProfile.preferences.homeCity, firebaseUser.uid);
      setPreference('currency', completedProfile.preferences.currency || 'INR', firebaseUser.uid);
      setUser(completedProfile);
      setNeedsOnboarding(false);
      setRoute('home');
      notify(`Welcome to TravelLite, ${completedProfile.name.split(/\s+/)[0]}!`);
    },
    [firebaseUser?.uid, isOffline, notify]
  );

  const handleSignInGoogle = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      setIsDemoMode(false);
      setGuestBrowse(true);
      notify(`Signed in as ${cred.user.displayName || cred.user.email || 'traveller'}.`);
    } catch {
      notify('Google sign-in was cancelled or unavailable in this window.', 'info');
    }
  }, [notify]);

  const handleSignOutGoogle = useCallback(async () => {
    await signOutAccount();
    setUser(createEmptyUser());
    replaceTrips([]);
    replaceBookings([]);
    replaceMemories([]);
    setContacts([]);
    setPackingItems([]);
    setSavedGlobalDestinations([]);
    setSavedBudgetPlans([]);
    setNeedsOnboarding(false);
    setIsDemoMode(false);
    setGuestBrowse(false);
    setRoute('home');
    notify('Signed out safely.', 'info');
  }, [notify, replaceTrips, replaceBookings, replaceMemories]);

  const handleEnterDemoMode = useCallback(async () => {
    if (firebaseUser) {
      await signOutAccount();
    }
    await seedIsolatedDemoWorkspace();
    setIsDemoMode(true);
    setGuestBrowse(true);
    setRoute('home');
    notify('Entered isolated Demo Mode (sample data only).', 'info');
  }, [firebaseUser, notify]);

  const handleExitDemoMode = useCallback(async () => {
    setIsDemoMode(false);
    setGuestBrowse(false);
    setUser(createEmptyUser());
    replaceTrips([]);
    replaceBookings([]);
    replaceMemories([]);
    setContacts([]);
    setPackingItems([]);
    setSavedGlobalDestinations([]);
    setSavedBudgetPlans([]);
    setRoute('home');
    notify('Exited Demo Mode.', 'info');
  }, [notify, replaceTrips, replaceBookings, replaceMemories]);

  const handleToggleSaveGlobal = useCallback(
    async (dest: GlobalDestination) => {
      const exists = savedGlobalIds.has(dest.id);
      if (exists) {
        setSavedGlobalDestinations((prev) => {
          const next = prev.filter((item) => item.destinationId !== dest.id);
          persistLocalSavedGlobal(activeNamespace, next);
          return next;
        });
        notify(`Removed ${dest.destination_name} from saved places.`, 'info');
        if (canCloudSync && firebaseUser?.uid) {
          removeCloudDestination(firebaseUser.uid, dest.id).catch(() => {});
        }
        return;
      }

      const record: CloudSavedDestination = {
        userId: firebaseUser?.uid || activeNamespace,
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
        persistLocalSavedGlobal(activeNamespace, next);
        return next;
      });
      notify(`Saved ${dest.destination_name}.`);
      if (canCloudSync && firebaseUser?.uid) {
        const { userId: _uid, ...payload } = record;
        saveCloudDestination(firebaseUser.uid, payload).catch(() => {});
      }
    },
    [savedGlobalIds, activeNamespace, canCloudSync, firebaseUser?.uid, notify]
  );

  const handleRemoveSavedGlobal = useCallback(
    (destinationId: string) => {
      setSavedGlobalDestinations((prev) => {
        const next = prev.filter((item) => item.destinationId !== destinationId);
        persistLocalSavedGlobal(activeNamespace, next);
        return next;
      });
      notify('Removed destination from saved list.', 'info');
      if (canCloudSync && firebaseUser?.uid) {
        removeCloudDestination(firebaseUser.uid, destinationId).catch(() => {});
      }
    },
    [activeNamespace, canCloudSync, firebaseUser?.uid, notify]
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
            ? 'Saved booking draft to My Bookings (no payment charged).'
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
      await putItem('packingItems', item, activeNamespace);
      if (canCloudSync && firebaseUser?.uid) {
        saveCloudPackingItem(firebaseUser.uid, item).catch(() => {});
      }
    },
    [activeNamespace, canCloudSync, firebaseUser?.uid]
  );

  const handleTogglePacking = useCallback(
    async (id: string) => {
      const existing = packingItems.find((i) => i.id === id);
      if (!existing) return;
      const updated = { ...existing, isPacked: !existing.isPacked };
      setPackingItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      await putItem('packingItems', updated, activeNamespace);
      if (canCloudSync && firebaseUser?.uid) {
        saveCloudPackingItem(firebaseUser.uid, updated).catch(() => {});
      }
    },
    [packingItems, activeNamespace, canCloudSync, firebaseUser?.uid]
  );

  const handleRemovePacking = useCallback(
    async (id: string) => {
      setPackingItems((prev) => prev.filter((i) => i.id !== id));
      await deleteItem('packingItems', id, activeNamespace);
      if (canCloudSync && firebaseUser?.uid) {
        deleteCloudPackingItem(firebaseUser.uid, id).catch(() => {});
      }
    },
    [activeNamespace, canCloudSync, firebaseUser?.uid]
  );

  const handleClearPacked = useCallback(async () => {
    const packedIds = packingItems.filter((i) => i.isPacked).map((i) => i.id);
    setPackingItems((prev) => prev.filter((i) => !i.isPacked));
    await Promise.all(packedIds.map((id) => deleteItem('packingItems', id, activeNamespace)));
    if (canCloudSync && firebaseUser?.uid) {
      await Promise.all(
        packedIds.map((id) => deleteCloudPackingItem(firebaseUser.uid, id).catch(() => {}))
      );
    }
    notify('Cleared packed items.');
  }, [packingItems, activeNamespace, canCloudSync, firebaseUser?.uid, notify]);

  const handleAddContact = useCallback(
    async (input: Omit<EmergencyContact, 'id'>) => {
      const created: EmergencyContact = { ...input, id: createId('ec') };
      setContacts((prev) => [...prev, created]);
      await putItem('emergencyContacts', created, activeNamespace);
      if (canCloudSync && firebaseUser?.uid) {
        saveCloudEmergencyContact(firebaseUser.uid, created).catch(() => {});
      }
    },
    [activeNamespace, canCloudSync, firebaseUser?.uid]
  );

  const handleUpdateContact = useCallback(
    async (updated: EmergencyContact) => {
      setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      await putItem('emergencyContacts', updated, activeNamespace);
      if (canCloudSync && firebaseUser?.uid) {
        saveCloudEmergencyContact(firebaseUser.uid, updated).catch(() => {});
      }
    },
    [activeNamespace, canCloudSync, firebaseUser?.uid]
  );

  const handleDeleteContact = useCallback(
    async (id: string) => {
      setContacts((prev) => prev.filter((c) => c.id !== id));
      await deleteItem('emergencyContacts', id, activeNamespace);
      if (canCloudSync && firebaseUser?.uid) {
        deleteCloudEmergencyContact(firebaseUser.uid, id).catch(() => {});
      }
      notify('Emergency contact deleted.');
    },
    [activeNamespace, canCloudSync, firebaseUser?.uid, notify]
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

  // Hold before rendering authenticated/welcome shell until auth state resolves
  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#FAF9F4] flex items-center justify-center px-6">
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="h-8 w-40 rounded-xl bg-[#DDF3ED]" />
          <div className="h-44 rounded-3xl bg-white border border-[#18323B]/8" />
        </div>
      </div>
    );
  }

  // Fresh unauthenticated arrival screen (no demo user injected automatically)
  if (!firebaseUser && !isDemoMode && !guestBrowse) {
    return (
      <>
        <WelcomeAuthGate
          isOffline={isOffline}
          onSignInGoogle={handleSignInGoogle}
          onContinueAsGuest={() => {
            setGuestBrowse(true);
            setRoute('home');
          }}
          onEnterDemoMode={handleEnterDemoMode}
        />
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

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
          {isDemoMode && !firebaseUser && (
            <div
              role="status"
              className="bg-[#DDF3ED] border-b border-[#087F8C]/20 text-[#18323B] px-4 sm:px-6 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Sparkles className="w-4 h-4 text-[#087F8C] shrink-0" />
                <span>
                  Demo Mode · Viewing isolated sample profile & trips. Sign in with Google to create your own clean private account.
                </span>
              </span>
              <div className="flex items-center gap-3">
                {!isOffline && (
                  <button
                    type="button"
                    onClick={() => void handleSignInGoogle()}
                    className="inline-flex items-center gap-1 font-semibold text-[#06636E] hover:underline cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign in</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleExitDemoMode()}
                  className="inline-flex items-center gap-1 font-semibold text-[#C4462E] hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit demo</span>
                </button>
              </div>
            </div>
          )}

          {!firebaseUser && !isDemoMode && guestBrowse && (
            <div
              role="status"
              className="bg-white border-b border-[#18323B]/8 text-[#4A636C] px-4 sm:px-6 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                Browsing as guest · Sign in with Google to create your profile and sync trips across devices.
              </span>
              {!isOffline && (
                <button
                  type="button"
                  onClick={() => void handleSignInGoogle()}
                  className="inline-flex items-center gap-1 font-semibold text-[#087F8C] hover:underline cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Continue with Google</span>
                </button>
              )}
            </div>
          )}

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
                    isOffline={isOffline}
                    onSaveRecommendation={handleSaveSuggestedTrip}
                    onSelectDestination={setSelectedDestination}
                  />
                )}

                {route === 'surprise-me' && (
                  <SurpriseMe
                    destinations={destinations}
                    defaultCity={user.preferences.homeCity}
                    isOffline={isOffline}
                    onSaveTrip={handleSaveSuggestedTrip}
                    onSelectDestination={setSelectedDestination}
                  />
                )}

                {route === 'my-trips' && (
                  <MyTrips
                    trips={trips}
                    bookings={bookings}
                    isOffline={isOffline}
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
                    isDemoMode={isDemoMode}
                    savedGlobalDestinations={savedGlobalDestinations}
                    currencies={currencies}
                    destinations={destinations}
                    trips={trips}
                    isOffline={isOffline}
                    browserOnline={browserOnline}
                    swReady={swReady}
                    onSignInGoogle={handleSignInGoogle}
                    onSignOutGoogle={handleSignOutGoogle}
                    onEnterDemoMode={handleEnterDemoMode}
                    onExitDemoMode={handleExitDemoMode}
                    onOpenSavedGlobal={(saved) => openGlobalDetails(saved.destinationId)}
                    onRemoveSavedGlobal={handleRemoveSavedGlobal}
                    onToggleOfflinePreview={handleToggleOfflinePreview}
                    onRefreshCache={refreshOfflineCache}
                    onUpdateUser={handleUpdateUser}
                    onToggleFavourite={handleToggleFavourite}
                    onSelectDestination={setSelectedDestination}
                    onOpenTrip={openTripDetails}
                    onResetDemoData={async () => {
                      await seedIsolatedDemoWorkspace();
                      await hydrateWorkspace();
                      notify('Restored Demo Mode sample data.');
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

      {firebaseUser && needsOnboarding && ready && (
        <ProfileOnboardingModal
          uid={firebaseUser.uid}
          initialName={user.name || firebaseUser.displayName || ''}
          initialEmail={user.email || firebaseUser.email || ''}
          currencies={currencies}
          onComplete={handleCompleteOnboarding}
          onSignOut={handleSignOutGoogle}
        />
      )}

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
