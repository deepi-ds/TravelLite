import { INITIAL_DESTINATIONS } from '../data/destinations';
import {
  DEFAULT_USER,
  SAMPLE_BOOKINGS,
  SAMPLE_EMERGENCY_CONTACTS,
  SAMPLE_MEMORIES,
  SAMPLE_PACKING_ITEMS,
  SAMPLE_TRIPS,
} from '../data/sampleTrips';
import type {
  Booking,
  Destination,
  EmergencyContact,
  Memory,
  PackingItem,
  Trip,
  User,
} from '../types';

const DB_NAME = 'TravelLiteDB';
const DB_VERSION = 1;
const SEEDED_KEY = 'travellite_seeded_v1';
const PREFS_KEY = 'travellite_prefs_v1';
const LAST_SYNC_KEY = 'travellite_last_local_sync';

export type StoreName =
  | 'users'
  | 'trips'
  | 'destinations'
  | 'memories'
  | 'emergencyContacts'
  | 'packingItems'
  | 'bookings';

const ALL_STORES: StoreName[] = [
  'users',
  'trips',
  'destinations',
  'memories',
  'emergencyContacts',
  'packingItems',
  'bookings',
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of ALL_STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

function lsKey(store: StoreName): string {
  return `travellite_store_${store}`;
}

function readFallback<T>(store: StoreName): T[] {
  try {
    const raw = localStorage.getItem(lsKey(store));
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeFallback<T>(store: StoreName, items: T[]): void {
  try {
    localStorage.setItem(lsKey(store), JSON.stringify(items));
  } catch {
    // Ignore quota overflow in fallback mirror
  }
}

function touchLocalSync(): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());
  } catch {
    // Ignore
  }
}

export function getLastLocalSync(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback<T>(store);
  }
}

export async function putItem<T extends { id: string }>(store: StoreName, item: T): Promise<T> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = readFallback<T>(store);
    const next = list.some((entry) => entry.id === item.id)
      ? list.map((entry) => (entry.id === item.id ? item : entry))
      : [...list, item];
    writeFallback(store, next);
  }
  touchLocalSync();
  return item;
}

export async function putMany<T extends { id: string }>(store: StoreName, items: T[]): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      for (const item of items) {
        os.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeFallback(store, items);
  }
  touchLocalSync();
}

export async function deleteItem(store: StoreName, id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = readFallback<{ id: string }>(store);
    writeFallback(
      store,
      list.filter((entry) => entry.id !== id)
    );
  }
  touchLocalSync();
}

export async function clearStore(store: StoreName): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeFallback(store, []);
  }
}

export async function ensureSeeded(): Promise<void> {
  const alreadySeeded = (() => {
    try {
      return localStorage.getItem(SEEDED_KEY) === 'true';
    } catch {
      return false;
    }
  })();

  const existingDestinations = await getAll<Destination>('destinations');
  if (alreadySeeded && existingDestinations.length > 0) {
    return;
  }

  await putItem<User>('users', DEFAULT_USER);
  await putMany<Destination>('destinations', INITIAL_DESTINATIONS);
  await putMany<Trip>('trips', SAMPLE_TRIPS);
  await putMany<Memory>('memories', SAMPLE_MEMORIES);
  await putMany<EmergencyContact>('emergencyContacts', SAMPLE_EMERGENCY_CONTACTS);
  await putMany<PackingItem>('packingItems', SAMPLE_PACKING_ITEMS);
  await putMany<Booking>('bookings', SAMPLE_BOOKINGS);

  try {
    localStorage.setItem(SEEDED_KEY, 'true');
  } catch {
    // Ignore
  }
}

export async function resetDemoDatabase(): Promise<void> {
  for (const store of ALL_STORES) {
    await clearStore(store);
  }
  try {
    localStorage.removeItem(SEEDED_KEY);
  } catch {
    // Ignore
  }
  await ensureSeeded();
}

export function getPreference<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[key] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function setPreference<T>(key: string, value: T): void {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    parsed[key] = value;
    localStorage.setItem(PREFS_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore
  }
}

export interface StorageSummary {
  trips: number;
  destinations: number;
  memories: number;
  emergencyContacts: number;
  packingItems: number;
  bookings: number;
  cachedAssets: number;
  usageMB: string | null;
  lastSavedAt: string | null;
}

export async function getStorageSummary(): Promise<StorageSummary> {
  const [trips, destinations, memories, emergencyContacts, packingItems, bookings] =
    await Promise.all([
      getAll<Trip>('trips'),
      getAll<Destination>('destinations'),
      getAll<Memory>('memories'),
      getAll<EmergencyContact>('emergencyContacts'),
      getAll<PackingItem>('packingItems'),
      getAll<Booking>('bookings'),
    ]);

  let cachedAssets = 0;
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      for (const key of keys) {
        const cache = await caches.open(key);
        const requests = await cache.keys();
        cachedAssets += requests.length;
      }
    } catch {
      cachedAssets = 0;
    }
  }

  let usageMB: string | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate.usage === 'number') {
        usageMB = `${(estimate.usage / (1024 * 1024)).toFixed(2)} MB`;
      }
    } catch {
      usageMB = null;
    }
  }

  return {
    trips: trips.length,
    destinations: destinations.length,
    memories: memories.length,
    emergencyContacts: emergencyContacts.length,
    packingItems: packingItems.length,
    bookings: bookings.length,
    cachedAssets,
    usageMB,
    lastSavedAt: getLastLocalSync(),
  };
}

export async function exportAllDataJSON(): Promise<string> {
  const [users, trips, memories, emergencyContacts, packingItems, bookings] = await Promise.all([
    getAll<User>('users'),
    getAll<Trip>('trips'),
    getAll<Memory>('memories'),
    getAll<EmergencyContact>('emergencyContacts'),
    getAll<PackingItem>('packingItems'),
    getAll<Booking>('bookings'),
  ]);

  return JSON.stringify(
    {
      app: 'TravelLite',
      exportedAt: new Date().toISOString(),
      user: users[0] ?? DEFAULT_USER,
      trips,
      memories,
      emergencyContacts,
      packingItems,
      bookings,
    },
    null,
    2
  );
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
