import { INITIAL_DESTINATIONS } from '../data/destinations';
import {
  DEMO_RECORD_IDS,
  DEMO_USER,
  SAMPLE_BOOKINGS,
  SAMPLE_EMERGENCY_CONTACTS,
  SAMPLE_MEMORIES,
  SAMPLE_PACKING_ITEMS,
  SAMPLE_TRIPS,
  createEmptyUser,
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

const CATALOG_DB_NAME = 'TravelLiteCatalogDB';
const CATALOG_DB_VERSION = 1;
const USER_DB_PREFIX = 'TravelLiteUserDB_';
const USER_DB_VERSION = 1;
const LEGACY_DB_NAME = 'TravelLiteDB';
const LEGACY_CLAIMED_KEY = 'travellite_legacy_claimed_uid_v1';
const CATALOG_SEEDED_KEY = 'travellite_catalog_seeded_v1';

export type PersonalStoreName =
  | 'users'
  | 'trips'
  | 'memories'
  | 'emergencyContacts'
  | 'packingItems'
  | 'bookings';

export type StoreName = PersonalStoreName | 'destinations';

const PERSONAL_STORES: PersonalStoreName[] = [
  'users',
  'trips',
  'memories',
  'emergencyContacts',
  'packingItems',
  'bookings',
];

let activeNamespace = 'guest';
let catalogDbPromise: Promise<IDBDatabase> | null = null;
const userDbPromises = new Map<string, Promise<IDBDatabase>>();

function sanitizeNamespace(raw: string): string {
  const cleaned = (raw || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'guest';
}

export function setActiveStorageNamespace(namespace: string): string {
  activeNamespace = sanitizeNamespace(namespace);
  return activeNamespace;
}

export function getActiveStorageNamespace(): string {
  return activeNamespace;
}

function openCatalogDB(): Promise<IDBDatabase> {
  if (catalogDbPromise) return catalogDbPromise;
  catalogDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(CATALOG_DB_NAME, CATALOG_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('destinations')) {
        db.createObjectStore('destinations', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open catalog IndexedDB'));
  });
  return catalogDbPromise;
}

function openUserDB(namespace = activeNamespace): Promise<IDBDatabase> {
  const safeNs = sanitizeNamespace(namespace);
  const existing = userDbPromises.get(safeNs);
  if (existing) return existing;

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(`${USER_DB_PREFIX}${safeNs}`, USER_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of PERSONAL_STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open user IndexedDB'));
  });

  userDbPromises.set(safeNs, promise);
  return promise;
}

function openStoreDB(store: StoreName, namespace = activeNamespace): Promise<IDBDatabase> {
  return store === 'destinations' ? openCatalogDB() : openUserDB(namespace);
}

function lsKey(store: StoreName, namespace = activeNamespace): string {
  return store === 'destinations'
    ? 'travellite_catalog_destinations'
    : `travellite_store_${sanitizeNamespace(namespace)}_${store}`;
}

function prefsKey(namespace = activeNamespace): string {
  return `travellite_prefs_${sanitizeNamespace(namespace)}_v1`;
}

function lastSyncKey(namespace = activeNamespace): string {
  return `travellite_last_local_sync_${sanitizeNamespace(namespace)}`;
}

function readFallback<T>(store: StoreName, namespace = activeNamespace): T[] {
  try {
    const raw = localStorage.getItem(lsKey(store, namespace));
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeFallback<T>(store: StoreName, items: T[], namespace = activeNamespace): void {
  try {
    localStorage.setItem(lsKey(store, namespace), JSON.stringify(items));
  } catch {
    // Ignore quota overflow in fallback mirror
  }
}

function touchLocalSync(namespace = activeNamespace): void {
  try {
    localStorage.setItem(lastSyncKey(namespace), new Date().toISOString());
  } catch {
    // Ignore
  }
}

export function getLastLocalSync(namespace = activeNamespace): string | null {
  try {
    return localStorage.getItem(lastSyncKey(namespace));
  } catch {
    return null;
  }
}

export async function getAll<T>(store: StoreName, namespace = activeNamespace): Promise<T[]> {
  try {
    const db = await openStoreDB(store, namespace);
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback<T>(store, namespace);
  }
}

export async function putItem<T extends { id: string }>(
  store: StoreName,
  item: T,
  namespace = activeNamespace
): Promise<T> {
  try {
    const db = await openStoreDB(store, namespace);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = readFallback<T>(store, namespace);
    const next = list.some((entry) => entry.id === item.id)
      ? list.map((entry) => (entry.id === item.id ? item : entry))
      : [...list, item];
    writeFallback(store, next, namespace);
  }
  if (store !== 'destinations') {
    touchLocalSync(namespace);
  }
  return item;
}

export async function putMany<T extends { id: string }>(
  store: StoreName,
  items: T[],
  namespace = activeNamespace
): Promise<void> {
  if (items.length === 0) return;
  try {
    const db = await openStoreDB(store, namespace);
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
    writeFallback(store, items, namespace);
  }
  if (store !== 'destinations') {
    touchLocalSync(namespace);
  }
}

export async function deleteItem(
  store: StoreName,
  id: string,
  namespace = activeNamespace
): Promise<void> {
  try {
    const db = await openStoreDB(store, namespace);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = readFallback<{ id: string }>(store, namespace);
    writeFallback(
      store,
      list.filter((entry) => entry.id !== id),
      namespace
    );
  }
  if (store !== 'destinations') {
    touchLocalSync(namespace);
  }
}

export async function clearStore(
  store: StoreName,
  namespace = activeNamespace
): Promise<void> {
  try {
    const db = await openStoreDB(store, namespace);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeFallback(store, [], namespace);
  }
}

export async function clearUserPersonalStores(namespace: string): Promise<void> {
  const safeNs = sanitizeNamespace(namespace);
  for (const store of PERSONAL_STORES) {
    await clearStore(store, safeNs);
  }
}

/**
 * Seeds ONLY the public reference destination catalog.
 * Never writes sample personal profiles, trips, memories, bookings, contacts, or packing lists.
 */
export async function ensurePublicCatalogSeeded(): Promise<void> {
  const existingDestinations = await getAll<Destination>('destinations');
  const alreadySeeded = (() => {
    try {
      return localStorage.getItem(CATALOG_SEEDED_KEY) === 'true';
    } catch {
      return false;
    }
  })();

  if (alreadySeeded && existingDestinations.length > 0) {
    const existingById = new Map(existingDestinations.map((d) => [d.id, d]));
    const updatedCatalog: Destination[] = [];
    for (const seedDest of INITIAL_DESTINATIONS) {
      const current = existingById.get(seedDest.id);
      if (!current || !current.image || current.image !== seedDest.image) {
        updatedCatalog.push(seedDest);
      }
    }
    if (updatedCatalog.length > 0) {
      await putMany<Destination>('destinations', updatedCatalog);
    }
    return;
  }

  await putMany<Destination>('destinations', INITIAL_DESTINATIONS);
  try {
    localStorage.setItem(CATALOG_SEEDED_KEY, 'true');
  } catch {
    // Ignore
  }
}

/**
 * One-time safe migration from legacy single-DB `TravelLiteDB`:
 * - Ignores and never carries over hardcoded demo records (`Ananya Sundaram`, `trip-kodaikanal-demo`, etc.).
 * - Migrates only custom user-created local records for the first claiming signed-in user so existing legitimate data is preserved without leaking across accounts.
 */
export async function migrateLegacyLocalDataForUser(uid: string): Promise<{
  migratedProfile?: User;
  trips: Trip[];
  memories: Memory[];
  contacts: EmergencyContact[];
  packingItems: PackingItem[];
  bookings: Booking[];
}> {
  const emptyResult = {
    trips: [] as Trip[],
    memories: [] as Memory[],
    contacts: [] as EmergencyContact[],
    packingItems: [] as PackingItem[],
    bookings: [] as Booking[],
  };
  if (typeof indexedDB === 'undefined' || !uid) return emptyResult;

  try {
    const claimedBy = localStorage.getItem(LEGACY_CLAIMED_KEY);
    if (claimedBy && claimedBy !== uid) {
      return emptyResult;
    }

    const legacyDb = await new Promise<IDBDatabase | null>((resolve) => {
      // Check databases list if supported so we don't create an empty legacy DB
      if (typeof indexedDB.databases === 'function') {
        indexedDB
          .databases()
          .then((dbs) => {
            if (!dbs.some((d) => d.name === LEGACY_DB_NAME)) {
              resolve(null);
              return;
            }
            const req = indexedDB.open(LEGACY_DB_NAME);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
          })
          .catch(() => resolve(null));
      } else {
        resolve(null);
      }
    });

    if (!legacyDb) {
      localStorage.setItem(LEGACY_CLAIMED_KEY, uid);
      return emptyResult;
    }

    const readLegacy = <T>(store: PersonalStoreName): Promise<T[]> =>
      new Promise((resolve) => {
        if (!legacyDb.objectStoreNames.contains(store)) {
          resolve([]);
          return;
        }
        try {
          const tx = legacyDb.transaction(store, 'readonly');
          const req = tx.objectStore(store).getAll();
          req.onsuccess = () => resolve((req.result as T[]) ?? []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });

    const [legacyUsers, legacyTrips, legacyMemories, legacyContacts, legacyPacking, legacyBookings] =
      await Promise.all([
        readLegacy<User>('users'),
        readLegacy<Trip>('trips'),
        readLegacy<Memory>('memories'),
        readLegacy<EmergencyContact>('emergencyContacts'),
        readLegacy<PackingItem>('packingItems'),
        readLegacy<Booking>('bookings'),
      ]);

    const customUser = legacyUsers.find(
      (u) =>
        !DEMO_RECORD_IDS.userIds.has(u.id) &&
        u.email !== 'ananya.travels@example.com' &&
        u.name !== 'Ananya Sundaram'
    );
    const customTrips = legacyTrips.filter((t) => !DEMO_RECORD_IDS.tripIds.has(t.id));
    const customMemories = legacyMemories.filter((m) => !DEMO_RECORD_IDS.memoryIds.has(m.id));
    const customContacts = legacyContacts.filter((c) => !DEMO_RECORD_IDS.contactIds.has(c.id));
    const customPacking = legacyPacking.filter((p) => !DEMO_RECORD_IDS.packingIds.has(p.id));
    const customBookings = legacyBookings.filter((b) => !DEMO_RECORD_IDS.bookingIds.has(b.id));

    if (customUser) {
      await putItem<User>('users', { ...customUser, id: uid }, uid);
    }
    if (customTrips.length > 0) await putMany('trips', customTrips, uid);
    if (customMemories.length > 0) await putMany('memories', customMemories, uid);
    if (customContacts.length > 0) await putMany('emergencyContacts', customContacts, uid);
    if (customPacking.length > 0) await putMany('packingItems', customPacking, uid);
    if (customBookings.length > 0) await putMany('bookings', customBookings, uid);

    localStorage.setItem(LEGACY_CLAIMED_KEY, uid);
    legacyDb.close();

    return {
      migratedProfile: customUser ? { ...customUser, id: uid } : undefined,
      trips: customTrips,
      memories: customMemories,
      contacts: customContacts,
      packingItems: customPacking,
      bookings: customBookings,
    };
  } catch {
    return emptyResult;
  }
}

/**
 * Seeds isolated `'demo'` namespace ONLY when the user explicitly opts into Demo Mode.
 * Never affects any authenticated Firebase user's storage.
 */
export async function seedIsolatedDemoWorkspace(): Promise<void> {
  const prevNs = activeNamespace;
  setActiveStorageNamespace('demo');
  await clearUserPersonalStores('demo');
  await putItem<User>('users', DEMO_USER, 'demo');
  await putMany<Trip>('trips', SAMPLE_TRIPS, 'demo');
  await putMany<Memory>('memories', SAMPLE_MEMORIES, 'demo');
  await putMany<EmergencyContact>('emergencyContacts', SAMPLE_EMERGENCY_CONTACTS, 'demo');
  await putMany<PackingItem>('packingItems', SAMPLE_PACKING_ITEMS, 'demo');
  await putMany<Booking>('bookings', SAMPLE_BOOKINGS, 'demo');
  setActiveStorageNamespace(prevNs);
}

export function getPreference<T>(key: string, fallback: T, namespace = activeNamespace): T {
  try {
    const raw = localStorage.getItem(prefsKey(namespace));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[key] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function setPreference<T>(key: string, value: T, namespace = activeNamespace): void {
  try {
    const raw = localStorage.getItem(prefsKey(namespace));
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    parsed[key] = value;
    localStorage.setItem(prefsKey(namespace), JSON.stringify(parsed));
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

export async function getStorageSummary(namespace = activeNamespace): Promise<StorageSummary> {
  const [trips, destinations, memories, emergencyContacts, packingItems, bookings] =
    await Promise.all([
      getAll<Trip>('trips', namespace),
      getAll<Destination>('destinations'),
      getAll<Memory>('memories', namespace),
      getAll<EmergencyContact>('emergencyContacts', namespace),
      getAll<PackingItem>('packingItems', namespace),
      getAll<Booking>('bookings', namespace),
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
    lastSavedAt: getLastLocalSync(namespace),
  };
}

export async function exportAllDataJSON(fallbackUser?: User): Promise<string> {
  const ns = activeNamespace;
  const [users, trips, memories, emergencyContacts, packingItems, bookings] = await Promise.all([
    getAll<User>('users', ns),
    getAll<Trip>('trips', ns),
    getAll<Memory>('memories', ns),
    getAll<EmergencyContact>('emergencyContacts', ns),
    getAll<PackingItem>('packingItems', ns),
    getAll<Booking>('bookings', ns),
  ]);

  return JSON.stringify(
    {
      app: 'TravelLite',
      accountNamespace: ns,
      exportedAt: new Date().toISOString(),
      user: users[0] ?? fallbackUser ?? createEmptyUser(),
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
