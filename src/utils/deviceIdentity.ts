import { Capacitor, registerPlugin } from '@capacitor/core';

export interface BoundSessionPayload {
  deviceId: string;
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
}

interface DeviceKeyStorePlugin {
  getOrCreateDeviceId(): Promise<{ deviceId: string; storage?: string }>;
  saveBoundSession(payload: BoundSessionPayload): Promise<{ saved: boolean }>;
  getBoundSession(): Promise<
    ({ hasSession: true } & BoundSessionPayload) | { hasSession: false }
  >;
  clearBoundSession(): Promise<{ cleared: boolean }>;
}

const DeviceKeyStore = registerPlugin<DeviceKeyStorePlugin>('DeviceKeyStore');

const DEVICE_ID_LS_KEY = 'shizuku_device_id_v1';
const SESSION_LS_KEY = 'shizuku_bound_session_v1';
const DEVICE_COOKIE_NAME = 'shizuku_device_id';
const IDB_NAME = 'shizuku_device_db';
const IDB_STORE = 'kv';
const IDB_DEVICE_KEY = 'device_id';
const IDB_SESSION_KEY = 'bound_session';

export function getPlatformName(): 'android' | 'ios' | 'web' {
  const platform = Capacitor.getPlatform();
  if (platform === 'android') return 'android';
  if (platform === 'ios') return 'ios';
  return 'web';
}

function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length)) || null;
    }
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  // 10-year max-age (browsers cap to ~400 days on some engines, still outlives localStorage clears).
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=315360000; path=/; SameSite=Lax${secureFlag}`;
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    } finally {
      db.close();
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

function isValidDeviceId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 8 && value.trim().length <= 128;
}

function isValidBoundSession(value: unknown): value is BoundSessionPayload {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<BoundSessionPayload>;
  return (
    isValidDeviceId(candidate.deviceId) &&
    typeof candidate.userId === 'string' &&
    candidate.userId.length > 0 &&
    typeof candidate.email === 'string' &&
    candidate.email.length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.length > 0
  );
}

/**
 * Returns a persistent device_id.
 * - On Android Capacitor: stored encrypted in Android Keystore + SharedPreferences (survives WebView clears).
 * - On Web browser: redundantly persisted in IndexedDB, SameSite cookie, and localStorage.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (isNativeAndroid()) {
    try {
      const result = await DeviceKeyStore.getOrCreateDeviceId();
      if (isValidDeviceId(result?.deviceId)) {
        return result.deviceId.trim();
      }
    } catch (error) {
      console.warn('Native DeviceKeyStore unavailable; falling back to web storage.', error);
    }
  }

  const fromIdb = await idbGet<string>(IDB_DEVICE_KEY);
  const fromCookie = readCookie(DEVICE_COOKIE_NAME);
  let fromLocalStorage: string | null = null;
  try {
    fromLocalStorage = localStorage.getItem(DEVICE_ID_LS_KEY);
  } catch {
    fromLocalStorage = null;
  }

  const resolved = [fromIdb, fromCookie, fromLocalStorage].find(isValidDeviceId) ?? generateUuid();

  // Re-hydrate any store that was cleared or missing.
  if (fromIdb !== resolved) {
    await idbSet(IDB_DEVICE_KEY, resolved);
  }
  if (fromCookie !== resolved) {
    writeCookie(DEVICE_COOKIE_NAME, resolved);
  }
  if (fromLocalStorage !== resolved) {
    try {
      localStorage.setItem(DEVICE_ID_LS_KEY, resolved);
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  }

  return resolved;
}

export async function saveBoundSession(payload: BoundSessionPayload): Promise<void> {
  if (isNativeAndroid()) {
    try {
      await DeviceKeyStore.saveBoundSession(payload);
      return;
    } catch (error) {
      console.warn('Native saveBoundSession failed; falling back to web storage.', error);
    }
  }

  await idbSet(IDB_SESSION_KEY, payload);
  try {
    localStorage.setItem(SESSION_LS_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors.
  }
}

export async function getBoundSession(): Promise<BoundSessionPayload | null> {
  if (isNativeAndroid()) {
    try {
      const result = await DeviceKeyStore.getBoundSession();
      if (result.hasSession && isValidBoundSession(result)) {
        return {
          deviceId: result.deviceId,
          userId: result.userId,
          email: result.email,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        };
      }
      return null;
    } catch (error) {
      console.warn('Native getBoundSession failed; falling back to web storage.', error);
    }
  }

  const fromIdb = await idbGet<BoundSessionPayload>(IDB_SESSION_KEY);
  if (isValidBoundSession(fromIdb)) {
    return fromIdb;
  }

  try {
    const raw = localStorage.getItem(SESSION_LS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isValidBoundSession(parsed)) {
      await idbSet(IDB_SESSION_KEY, parsed);
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

export async function clearBoundSession(): Promise<void> {
  if (isNativeAndroid()) {
    try {
      await DeviceKeyStore.clearBoundSession();
    } catch (error) {
      console.warn('Native clearBoundSession failed.', error);
    }
  }

  await idbDelete(IDB_SESSION_KEY);
  try {
    localStorage.removeItem(SESSION_LS_KEY);
  } catch {
    // Ignore storage errors.
  }
}
