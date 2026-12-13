import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { createEmptyUser } from '../data/sampleTrips';
import type {
  Booking,
  EmergencyContact,
  Memory,
  PackingItem,
  TravelMood,
  Trip,
  User,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate initial connectivity to Firestore per Firebase integration guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAccount() {
  return signOut(auth);
}

const VALID_TRAVEL_STYLES = new Set<string>([
  '',
  'Peaceful',
  'Adventure',
  'Romantic',
  'Fun',
  'Photography',
  'Food Exploration',
]);

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'item';
}

function safeImageUrlForSync(url: string | undefined, source = 'catalog'): string {
  // Per Google Maps Platform ToS, never persist transient Google Place photo URLs in Firestore
  if (source === 'google_places') return '';
  const trimmed = (url || '').trim().slice(0, 500);
  if (trimmed.startsWith('https://') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  return '';
}

function safeHttpUrl(url: string | undefined): string {
  const trimmed = (url || '').trim().slice(0, 500);
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

function sanitizeTravelStyle(style: string | undefined): TravelMood | '' {
  if (style && VALID_TRAVEL_STYLES.has(style)) {
    return style as TravelMood | '';
  }
  return '';
}

function sanitizeCurrency(currency: string | undefined): string {
  const upper = (currency || 'INR').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(upper) ? upper : 'INR';
}

export async function getCloudUserProfile(uid: string): Promise<User | null> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const base = createEmptyUser({
      id: safeUid,
      name: String(data.displayName || ''),
      email: String(data.email || ''),
      bio: String(data.bio || ''),
      homeCity: String(data.homeCity || ''),
      currency: sanitizeCurrency(typeof data.currency === 'string' ? data.currency : 'INR'),
      travelStyle: sanitizeTravelStyle(typeof data.travelStyle === 'string' ? data.travelStyle : ''),
      // Existing legacy accounts created before onboardingCompleted was added are treated as already onboarded
      onboardingCompleted:
        typeof data.onboardingCompleted === 'boolean'
          ? data.onboardingCompleted
          : Boolean(data.displayName && data.email),
    });

    if (data.notifications && typeof data.notifications === 'object') {
      base.preferences.notifications = {
        tripReminders: Boolean(data.notifications.tripReminders ?? true),
        packingAlerts: Boolean(data.notifications.packingAlerts ?? true),
        safetyNotices: Boolean(data.notifications.safetyNotices ?? true),
      };
    }
    if (data.privacy && typeof data.privacy === 'object') {
      base.preferences.privacy = {
        shareLocationInSOS: Boolean(data.privacy.shareLocationInSOS ?? true),
        keepJournalLocalOnly: Boolean(data.privacy.keepJournalLocalOnly ?? true),
      };
    }
    if (Array.isArray(data.favouriteDestinationIds)) {
      base.favouriteDestinationIds = data.favouriteDestinationIds
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .slice(0, 100);
    }
    return base;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudUserProfile(profile: User): Promise<User> {
  const safeUid = sanitizeId(profile.id || auth.currentUser?.uid || '');
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);

  const authEmail = (auth.currentUser?.email || '').trim();
  const safeDisplayName = (profile.name || auth.currentUser?.displayName || '').trim().slice(0, 120);
  const safeEmail = (profile.email || authEmail).trim().slice(0, 200);
  const safeHomeCity = (profile.preferences.homeCity || '').trim().slice(0, 120);
  const currency = sanitizeCurrency(profile.preferences.currency);
  const travelStyle = sanitizeTravelStyle(profile.preferences.travelStyle);
  const bio = (profile.bio || '').trim().slice(0, 400);
  const favouriteDestinationIds = Array.from(
    new Set(
      (profile.favouriteDestinationIds || [])
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim().slice(0, 128))
    )
  ).slice(0, 100);

  if (safeDisplayName.length < 1 || safeEmail.length < 3) {
    throw new Error('Display name and email are required to save your profile.');
  }

  const updateFields = {
    displayName: safeDisplayName,
    email: safeEmail,
    homeCity: safeHomeCity,
    currency,
    travelStyle,
    bio,
    favouriteDestinationIds,
    onboardingCompleted: profile.onboardingCompleted ?? true,
    notifications: {
      tripReminders: Boolean(profile.preferences.notifications.tripReminders),
      packingAlerts: Boolean(profile.preferences.notifications.packingAlerts),
      safetyNotices: Boolean(profile.preferences.notifications.safetyNotices),
    },
    privacy: {
      shareLocationInSOS: Boolean(profile.preferences.privacy.shareLocationInSOS),
      keepJournalLocalOnly: Boolean(profile.preferences.privacy.keepJournalLocalOnly),
    },
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: safeUid,
        ...updateFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          ...updateFields,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return {
      ...profile,
      id: safeUid,
      name: safeDisplayName,
      email: safeEmail,
      bio,
      onboardingCompleted: updateFields.onboardingCompleted,
      favouriteDestinationIds,
      preferences: {
        ...profile.preferences,
        homeCity: safeHomeCity,
        currency,
        travelStyle,
        notifications: updateFields.notifications,
        privacy: updateFields.privacy,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CloudSavedDestination {
  userId: string;
  destinationId: string;
  source: 'google_places' | 'openstreetmap' | 'wikipedia' | 'catalog';
  sourcePlaceId: string;
  label: string;
  locationLabel: string;
  countryCode: string;
  primaryCategory: string;
  imageUrl: string;
  estimatedDailyUsd: number;
  note: string;
}

export async function listCloudSavedDestinations(uid: string): Promise<CloudSavedDestination[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/savedDestinations`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'savedDestinations'),
      where('userId', '==', safeUid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId || safeUid),
        destinationId: String(data.destinationId || d.id),
        source: (['google_places', 'openstreetmap', 'wikipedia', 'catalog'].includes(data.source)
          ? data.source
          : 'catalog') as CloudSavedDestination['source'],
        sourcePlaceId: String(data.sourcePlaceId || d.id),
        label: String(data.label || ''),
        locationLabel: String(data.locationLabel || ''),
        countryCode: String(data.countryCode || ''),
        primaryCategory: String(data.primaryCategory || 'City sightseeing'),
        imageUrl: String(data.imageUrl || ''),
        estimatedDailyUsd: Number(data.estimatedDailyUsd || 0),
        note: String(data.note || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudDestination(
  uid: string,
  item: Omit<CloudSavedDestination, 'userId'>
): Promise<CloudSavedDestination> {
  const safeUid = sanitizeId(uid);
  const safeDestId = sanitizeId(item.destinationId);
  const docPath = `users/${safeUid}/savedDestinations/${safeDestId}`;
  const ref = doc(db, 'users', safeUid, 'savedDestinations', safeDestId);
  const record: CloudSavedDestination = {
    userId: safeUid,
    destinationId: safeDestId,
    source: item.source,
    sourcePlaceId: (item.sourcePlaceId || '').trim().slice(0, 180) || safeDestId,
    label: (item.label || '').trim().slice(0, 160) || 'Saved place',
    locationLabel: (item.locationLabel || '').trim().slice(0, 180),
    countryCode: (item.countryCode || '').trim().toUpperCase().slice(0, 4),
    primaryCategory: (item.primaryCategory || '').trim().slice(0, 80) || 'City sightseeing',
    imageUrl: safeImageUrlForSync(item.imageUrl, item.source),
    estimatedDailyUsd: Math.max(0, Math.min(100000, Number(item.estimatedDailyUsd) || 0)),
    note: (item.note || '').trim().slice(0, 400),
  };
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...record,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          label: record.label,
          note: record.note,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function removeCloudDestination(uid: string, destinationId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeDestId = sanitizeId(destinationId);
  const docPath = `users/${safeUid}/savedDestinations/${safeDestId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'savedDestinations', safeDestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export interface CloudBudgetPlan {
  id: string;
  userId: string;
  origin: string;
  destinationName: string;
  countryCode: string;
  days: number;
  travellers: number;
  travelType: 'solo' | 'couple' | 'family' | 'friends' | 'backpacker' | 'luxury';
  currency: string;
  totalEstimate: number;
  perPersonEstimate: number;
  dailyEstimate: number;
}

export async function listCloudBudgetPlans(uid: string): Promise<CloudBudgetPlan[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/budgetPlans`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'budgetPlans'),
      where('userId', '==', safeUid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || safeUid),
        origin: String(data.origin || ''),
        destinationName: String(data.destinationName || ''),
        countryCode: String(data.countryCode || ''),
        days: Number(data.days || 1),
        travellers: Number(data.travellers || 1),
        travelType: data.travelType || 'couple',
        currency: String(data.currency || 'INR'),
        totalEstimate: Number(data.totalEstimate || 0),
        perPersonEstimate: Number(data.perPersonEstimate || 0),
        dailyEstimate: Number(data.dailyEstimate || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudBudgetPlan(
  uid: string,
  plan: Omit<CloudBudgetPlan, 'id' | 'userId'>
): Promise<CloudBudgetPlan> {
  const safeUid = sanitizeId(uid);
  const planId = `bp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const docPath = `users/${safeUid}/budgetPlans/${planId}`;
  const currency = sanitizeCurrency(plan.currency);
  const payload = {
    userId: safeUid,
    origin: (plan.origin || '').trim().slice(0, 140) || 'Origin',
    destinationName: (plan.destinationName || '').trim().slice(0, 160) || 'Destination',
    countryCode: (plan.countryCode || '').trim().toUpperCase().slice(0, 4),
    days: Math.max(1, Math.min(60, Math.round(plan.days))),
    travellers: Math.max(1, Math.min(30, Math.round(plan.travellers))),
    travelType: plan.travelType,
    currency,
    totalEstimate: Math.max(0, Math.min(1000000000, Math.round(plan.totalEstimate))),
    perPersonEstimate: Math.max(0, Math.min(1000000000, Math.round(plan.perPersonEstimate))),
    dailyEstimate: Math.max(0, Math.min(100000000, Math.round(plan.dailyEstimate))),
  };
  try {
    await setDoc(doc(db, 'users', safeUid, 'budgetPlans', planId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return { id: planId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

// ============================================================================
// Per-UID User Trips
// ============================================================================

export async function listCloudTrips(uid: string): Promise<Trip[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/trips`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'trips'),
      where('userId', '==', safeUid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        title: String(data.title || 'Untitled trip'),
        destination: String(data.destination || ''),
        startLocation: String(data.startLocation || ''),
        startDate: String(data.startDate || ''),
        endDate: String(data.endDate || ''),
        budget: Number(data.budget || 0),
        travellers: Number(data.travellers || 1),
        mood: sanitizeTravelStyle(data.mood) || undefined,
        notes: typeof data.notes === 'string' ? data.notes : undefined,
        status: data.status === 'completed' ? 'completed' : 'upcoming',
        itinerary: Array.isArray(data.itinerary) ? data.itinerary : [],
        bundleExpenses:
          data.bundleExpenses && typeof data.bundleExpenses === 'object'
            ? {
                foodBudget: Number(data.bundleExpenses.foodBudget || 0),
                otherExpenses: Number(data.bundleExpenses.otherExpenses || 0),
                localTransport: Number(data.bundleExpenses.localTransport || 0),
              }
            : undefined,
        updatedAt:
          typeof data.updatedAt?.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudTrip(uid: string, trip: Trip): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeTripId = sanitizeId(trip.id);
  const docPath = `users/${safeUid}/trips/${safeTripId}`;
  const ref = doc(db, 'users', safeUid, 'trips', safeTripId);

  const mutableFields: Record<string, unknown> = {
    title: (trip.title || 'Trip').trim().slice(0, 160),
    destination: (trip.destination || 'Destination').trim().slice(0, 160),
    startLocation: (trip.startLocation || '').trim().slice(0, 160),
    startDate: (trip.startDate || '').trim().slice(0, 32) || new Date().toISOString().slice(0, 10),
    endDate: (trip.endDate || '').trim().slice(0, 32) || new Date().toISOString().slice(0, 10),
    budget: Math.max(0, Math.min(1000000000, Math.round(Number(trip.budget) || 0))),
    travellers: Math.max(1, Math.min(30, Math.round(Number(trip.travellers) || 1))),
    status: trip.status === 'completed' ? 'completed' : 'upcoming',
    itinerary: Array.isArray(trip.itinerary) ? trip.itinerary.slice(0, 30) : [],
    updatedAt: serverTimestamp(),
  };

  const cleanMood = sanitizeTravelStyle(trip.mood);
  if (cleanMood) mutableFields.mood = cleanMood;
  if (typeof trip.notes === 'string') mutableFields.notes = trip.notes.slice(0, 2000);
  if (trip.bundleExpenses) {
    mutableFields.bundleExpenses = {
      foodBudget: Math.max(0, Math.min(100000000, Math.round(trip.bundleExpenses.foodBudget || 0))),
      otherExpenses: Math.max(0, Math.min(100000000, Math.round(trip.bundleExpenses.otherExpenses || 0))),
      localTransport: Math.max(0, Math.min(100000000, Math.round(trip.bundleExpenses.localTransport || 0))),
    };
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: safeUid,
        id: safeTripId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, mutableFields, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudTrip(uid: string, tripId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeTripId = sanitizeId(tripId);
  const docPath = `users/${safeUid}/trips/${safeTripId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'trips', safeTripId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ============================================================================
// Per-UID User Bookings
// ============================================================================

export async function listCloudBookings(uid: string): Promise<Booking[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/bookings`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'bookings'),
      where('userId', '==', safeUid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        type: (['bus', 'train', 'flight', 'hotel', 'activity'].includes(data.type)
          ? data.type
          : 'activity') as Booking['type'],
        recordKind: data.recordKind === 'manual-external' ? 'manual-external' : 'demo-draft',
        title: String(data.title || ''),
        subtitle: String(data.subtitle || ''),
        provider: String(data.provider || ''),
        providerUrl: String(data.providerUrl || ''),
        referenceCode: String(data.referenceCode || ''),
        origin: typeof data.origin === 'string' && data.origin ? data.origin : undefined,
        destination: String(data.destination || ''),
        travelDate: String(data.travelDate || ''),
        returnDate: typeof data.returnDate === 'string' && data.returnDate ? data.returnDate : undefined,
        departureTime:
          typeof data.departureTime === 'string' && data.departureTime ? data.departureTime : undefined,
        arrivalTime:
          typeof data.arrivalTime === 'string' && data.arrivalTime ? data.arrivalTime : undefined,
        passengers: Number(data.passengers || 1),
        seatOrRoomInfo:
          typeof data.seatOrRoomInfo === 'string' && data.seatOrRoomInfo ? data.seatOrRoomInfo : undefined,
        passengerName: String(data.passengerName || ''),
        passengerContact:
          typeof data.passengerContact === 'string' && data.passengerContact
            ? data.passengerContact
            : undefined,
        estimatedAmount: Number(data.estimatedAmount || 0),
        reservationStatus: (['upcoming', 'completed', 'cancelled'].includes(data.reservationStatus)
          ? data.reservationStatus
          : 'upcoming') as Booking['reservationStatus'],
        paymentStatus: (['demo-unpaid', 'pending-external', 'recorded-paid'].includes(data.paymentStatus)
          ? data.paymentStatus
          : 'demo-unpaid') as Booking['paymentStatus'],
        tripId: typeof data.tripId === 'string' && data.tripId ? data.tripId : undefined,
        notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudBooking(uid: string, booking: Booking): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(booking.id);
  const docPath = `users/${safeUid}/bookings/${safeId}`;
  const ref = doc(db, 'users', safeUid, 'bookings', safeId);

  const mutableFields: Record<string, unknown> = {
    title: (booking.title || 'Booking').trim().slice(0, 200),
    subtitle: (booking.subtitle || '').trim().slice(0, 240),
    provider: (booking.provider || '').trim().slice(0, 120),
    providerUrl: safeHttpUrl(booking.providerUrl),
    origin: (booking.origin || '').trim().slice(0, 160),
    destination: (booking.destination || 'Destination').trim().slice(0, 160),
    travelDate: (booking.travelDate || '').trim().slice(0, 32) || new Date().toISOString().slice(0, 10),
    returnDate: (booking.returnDate || '').trim().slice(0, 32),
    departureTime: (booking.departureTime || '').trim().slice(0, 32),
    arrivalTime: (booking.arrivalTime || '').trim().slice(0, 32),
    passengers: Math.max(1, Math.min(30, Math.round(Number(booking.passengers) || 1))),
    seatOrRoomInfo: (booking.seatOrRoomInfo || '').trim().slice(0, 200),
    passengerName: (booking.passengerName || 'Traveller').trim().slice(0, 120),
    passengerContact: (booking.passengerContact || '').trim().slice(0, 120),
    estimatedAmount: Math.max(0, Math.min(1000000000, Math.round(Number(booking.estimatedAmount) || 0))),
    reservationStatus: (['upcoming', 'completed', 'cancelled'].includes(booking.reservationStatus)
      ? booking.reservationStatus
      : 'upcoming'),
    paymentStatus: (['demo-unpaid', 'pending-external', 'recorded-paid'].includes(booking.paymentStatus)
      ? booking.paymentStatus
      : 'demo-unpaid'),
    tripId: (booking.tripId || '').trim().slice(0, 128),
    notes: (booking.notes || '').trim().slice(0, 1000),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: safeUid,
        id: safeId,
        type: booking.type,
        recordKind: booking.recordKind,
        referenceCode: (booking.referenceCode || safeId).trim().slice(0, 80),
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, mutableFields, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudBooking(uid: string, bookingId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(bookingId);
  const docPath = `users/${safeUid}/bookings/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'bookings', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ============================================================================
// Per-UID User Memories (metadata in Firestore; local uploads remain in IndexedDB)
// ============================================================================

export async function listCloudMemories(uid: string): Promise<Memory[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/memories`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'memories'),
      where('userId', '==', safeUid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        title: String(data.title || ''),
        description: String(data.description || ''),
        date: String(data.date || ''),
        destination: String(data.destination || ''),
        mood: sanitizeTravelStyle(data.mood) || undefined,
        artworkVariant: typeof data.artworkVariant === 'string' ? (data.artworkVariant as Memory['artworkVariant']) : 'mist-hills',
        image: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudMemory(uid: string, memory: Memory): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(memory.id);
  const docPath = `users/${safeUid}/memories/${safeId}`;
  const ref = doc(db, 'users', safeUid, 'memories', safeId);

  const mutableFields: Record<string, unknown> = {
    title: (memory.title || 'Memory').trim().slice(0, 180),
    description: (memory.description || 'Travel note').trim().slice(0, 3000),
    date: (memory.date || '').trim().slice(0, 32) || new Date().toISOString().slice(0, 10),
    destination: (memory.destination || 'Destination').trim().slice(0, 160),
    artworkVariant: (memory.artworkVariant || 'mist-hills').slice(0, 64),
    // Never upload base64 data URLs to Firestore; keep local photos in IndexedDB only
    imageUrl: safeImageUrlForSync(memory.image, 'catalog'),
    updatedAt: serverTimestamp(),
  };
  const cleanMood = sanitizeTravelStyle(memory.mood);
  if (cleanMood) mutableFields.mood = cleanMood;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: safeUid,
        id: safeId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, mutableFields, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudMemory(uid: string, memoryId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(memoryId);
  const docPath = `users/${safeUid}/memories/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'memories', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ============================================================================
// Per-UID Emergency Contacts
// ============================================================================

export async function listCloudEmergencyContacts(uid: string): Promise<EmergencyContact[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/emergencyContacts`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'emergencyContacts'),
      where('userId', '==', safeUid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        phone: String(data.phone || ''),
        relationship: String(data.relationship || ''),
        notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudEmergencyContact(
  uid: string,
  contact: EmergencyContact
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(contact.id);
  const docPath = `users/${safeUid}/emergencyContacts/${safeId}`;
  const ref = doc(db, 'users', safeUid, 'emergencyContacts', safeId);

  const mutableFields = {
    name: (contact.name || 'Contact').trim().slice(0, 120),
    phone: (contact.phone || '000').trim().slice(0, 40),
    relationship: (contact.relationship || 'Contact').trim().slice(0, 80),
    notes: (contact.notes || '').trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: safeUid,
        id: safeId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, mutableFields, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudEmergencyContact(uid: string, contactId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(contactId);
  const docPath = `users/${safeUid}/emergencyContacts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'emergencyContacts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// ============================================================================
// Per-UID Packing Items
// ============================================================================

export async function listCloudPackingItems(uid: string): Promise<PackingItem[]> {
  const safeUid = sanitizeId(uid);
  const colPath = `users/${safeUid}/packingItems`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'packingItems'),
      where('userId', '==', safeUid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        category: (
          ['Clothing', 'Footwear', 'Essentials', 'Documents', 'Health', 'Weather Gear'].includes(
            data.category
          )
            ? data.category
            : 'Essentials'
        ) as PackingItem['category'],
        isPacked: Boolean(data.isPacked),
        destination:
          typeof data.destination === 'string' && data.destination ? data.destination : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function saveCloudPackingItem(uid: string, item: PackingItem): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(item.id);
  const docPath = `users/${safeUid}/packingItems/${safeId}`;
  const ref = doc(db, 'users', safeUid, 'packingItems', safeId);

  const mutableFields = {
    name: (item.name || 'Item').trim().slice(0, 160),
    category: ['Clothing', 'Footwear', 'Essentials', 'Documents', 'Health', 'Weather Gear'].includes(
      item.category
    )
      ? item.category
      : 'Essentials',
    isPacked: Boolean(item.isPacked),
    destination: (item.destination || '').trim().slice(0, 140),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: safeUid,
        id: safeId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, mutableFields, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudPackingItem(uid: string, itemId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(itemId);
  const docPath = `users/${safeUid}/packingItems/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'packingItems', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
