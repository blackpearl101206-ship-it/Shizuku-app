import type { CourseInfo, CourseKey, OwnerAd, UserSubscription } from '../types/app';

const CACHE_DB_NAME = 'aetheris_content_cache_v1';
const CACHE_STORE = 'snapshots';

export interface CachedAppContent {
  courses: CourseInfo[];
  ads: OwnerAd[];
  deletedCourseIds: CourseKey[];
  updatedAt: string | null;
}

const KEYS = {
  APP_CONTENT: 'app_content_main',
  SUBSCRIPTION: 'subscription_summary',
};

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(CACHE_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(CACHE_STORE)) {
          db.createObjectStore(CACHE_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function cacheGet<T>(key: string): Promise<T | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, 'readonly');
      const req = tx.objectStore(CACHE_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

async function cacheSet<T>(key: string, value: T): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CACHE_STORE, 'readwrite');
      tx.objectStore(CACHE_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

export async function readCachedAppContent(): Promise<CachedAppContent | null> {
  return cacheGet<CachedAppContent>(KEYS.APP_CONTENT);
}

export async function writeCachedAppContent(payload: CachedAppContent): Promise<void> {
  await cacheSet(KEYS.APP_CONTENT, payload);
}

export async function readCachedSubscription(userId: string): Promise<UserSubscription | null> {
  const cached = await cacheGet<UserSubscription>(KEYS.SUBSCRIPTION);
  if (!cached || cached.user_id !== userId) return null;
  return cached;
}

export async function writeCachedSubscription(subscription: UserSubscription | null): Promise<void> {
  await cacheSet(KEYS.SUBSCRIPTION, subscription);
}
