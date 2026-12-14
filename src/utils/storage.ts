import { DEFAULT_TARGETS } from '../data/defaultTargets';
import { CompiledMindBundle, TargetItem } from '../types/ar';

const DB_NAME = 'probador_ar_db';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const RECORD_KEY = 'v3_san_lorenzo_real';
const LEGACY_STORAGE_KEY = 'probador_ar_state_v2';

export interface PersistedAppState {
  targets: TargetItem[];
  isCompiled: boolean;
  compiledLabel: string;
  compiledBundle: CompiledMindBundle | null;
  discoveredIds?: string[];
}

/**
 * Coordinates of the built-in places, used to backfill state that was saved
 * before the map existed. Keyed by target id.
 */
const DEFAULT_COORDS = new Map(
  DEFAULT_TARGETS.filter(
    (target): target is TargetItem & { lat: number; lng: number } =>
      typeof target.lat === 'number' && typeof target.lng === 'number'
  ).map((target) => [target.id, { lat: target.lat, lng: target.lng }])
);

/**
 * Restores the coordinates of the built-in places on state persisted before
 * the map was added, without touching the coordinates the user placed by hand.
 */
function withDefaultCoords(targets: TargetItem[]): TargetItem[] {
  return targets.map((target) => {
    if (typeof target?.lat === 'number' && typeof target?.lng === 'number') {
      return target;
    }
    const fallback = DEFAULT_COORDS.get(target?.id);
    if (!fallback) return target;
    return {
      ...target,
      lat: typeof target.lat === 'number' ? target.lat : fallback.lat,
      lng: typeof target.lng === 'number' ? target.lng : fallback.lng,
    };
  });
}

function normalizeState(raw: unknown): PersistedAppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<PersistedAppState>;
  if (!Array.isArray(parsed.targets)) return null;
  return {
    targets: withDefaultCoords(parsed.targets),
    isCompiled: Boolean(parsed.isCompiled),
    compiledLabel: typeof parsed.compiledLabel === 'string' ? parsed.compiledLabel : 'Sin compilar',
    compiledBundle: parsed.compiledBundle ?? null,
    discoveredIds: Array.isArray(parsed.discoveredIds)
      ? parsed.discoveredIds.filter((id): id is string => typeof id === 'string')
      : [],
  };
}

function readLegacyLocalStorage(): PersistedAppState | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeLegacyLocalStorage(state: PersistedAppState): void {
  try {
    window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota exceeded or storage disabled errors
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });
}

function readFromIndexedDB(): Promise<PersistedAppState | null> {
  return openDatabase().then(
    (db) =>
      new Promise<PersistedAppState | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(RECORD_KEY);

        req.onsuccess = () => {
          resolve(normalizeState(req.result));
        };
        req.onerror = () => {
          reject(req.error ?? new Error('Failed to read from IndexedDB'));
        };
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
        tx.onabort = () => db.close();
      })
  );
}

function writeToIndexedDB(state: PersistedAppState): Promise<void> {
  return openDatabase().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(state, RECORD_KEY);

        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          const err = tx.error ?? new Error('Failed to write to IndexedDB');
          db.close();
          reject(err);
        };
        tx.onabort = () => {
          const err = tx.error ?? new Error('IndexedDB transaction aborted');
          db.close();
          reject(err);
        };
      })
  );
}

/**
 * Loads the persisted app state from IndexedDB.
 * If IndexedDB is empty, migrates any existing state from legacy localStorage.
 * Falls back transparently to localStorage if IndexedDB is unavailable.
 */
export async function loadAppState(): Promise<PersistedAppState | null> {
  try {
    const idbState = await readFromIndexedDB();
    if (idbState) return idbState;

    const legacy = readLegacyLocalStorage();
    if (legacy) {
      try {
        await writeToIndexedDB(legacy);
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // Keep legacy data intact if migration write fails
      }
      return legacy;
    }
    return null;
  } catch {
    return readLegacyLocalStorage();
  }
}

/**
 * Saves the app state to IndexedDB, falling back to localStorage only if
 * IndexedDB is unavailable or fails.
 */
export async function saveAppState(state: PersistedAppState): Promise<void> {
  try {
    await writeToIndexedDB(state);
  } catch {
    writeLegacyLocalStorage(state);
  }
}
