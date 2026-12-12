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

const VALID_TRAVEL_STYLES = new Set([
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

function safeImageUrlForSync(url: string, source: string): string {
  // Per Google Maps Platform ToS, never persist transient Google Place photo URLs in Firestore
  if (source === 'google_places') return '';
  const trimmed = (url || '').trim().slice(0, 500);
  if (trimmed.startsWith('https://') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  return '';
}

export async function ensureCloudUserProfile(profile: {
  uid: string;
  displayName: string;
  email: string;
  homeCity: string;
  currency: string;
  travelStyle: string;
}) {
  const safeUid = sanitizeId(profile.uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);
  const currency = /^[A-Z]{3}$/.test(profile.currency.toUpperCase())
    ? profile.currency.toUpperCase()
    : 'INR';
  const travelStyle = VALID_TRAVEL_STYLES.has(profile.travelStyle)
    ? profile.travelStyle
    : 'Peaceful';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: safeUid,
        displayName: (profile.displayName || 'Traveller').trim().slice(0, 120),
        email: (profile.email || 'user@example.com').trim().slice(0, 200),
        homeCity: (profile.homeCity || 'Chennai').trim().slice(0, 120),
        currency,
        travelStyle,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName: (profile.displayName || 'Traveller').trim().slice(0, 120),
          homeCity: (profile.homeCity || 'Chennai').trim().slice(0, 120),
          currency,
          travelStyle,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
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
  const record: CloudSavedDestination = {
    userId: safeUid,
    destinationId: safeDestId,
    source: item.source,
    sourcePlaceId: (item.sourcePlaceId || safeDestId).slice(0, 180),
    label: (item.label || 'Saved place').trim().slice(0, 160),
    locationLabel: (item.locationLabel || '').trim().slice(0, 180),
    countryCode: (item.countryCode || '').trim().toUpperCase().slice(0, 4),
    primaryCategory: (item.primaryCategory || 'City sightseeing').trim().slice(0, 80),
    imageUrl: safeImageUrlForSync(item.imageUrl, item.source),
    estimatedDailyUsd: Math.max(0, Math.min(100000, Number(item.estimatedDailyUsd) || 0)),
    note: (item.note || '').trim().slice(0, 400),
  };
  try {
    await setDoc(doc(db, 'users', safeUid, 'savedDestinations', safeDestId), {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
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
  const currency = /^[A-Z]{3}$/.test(plan.currency.toUpperCase()) ? plan.currency.toUpperCase() : 'INR';
  const payload = {
    userId: safeUid,
    origin: (plan.origin || 'Home').trim().slice(0, 140),
    destinationName: (plan.destinationName || 'Destination').trim().slice(0, 160),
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
