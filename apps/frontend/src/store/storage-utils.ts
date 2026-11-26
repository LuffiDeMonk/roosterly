/**
 * Interface matching Jotai's synchronous storage contract for atomWithStorage.
 */
export interface SyncStorage<Value> {
  getItem: (key: string, initialValue: Value) => Value;
  setItem: (key: string, newValue: Value) => void;
  removeItem: (key: string) => void;
  subscribe?: (
    key: string,
    callback: (value: Value) => void,
    initialValue: Value
  ) => (() => void) | undefined;
}

/**
 * SSR-safe storage for raw unquoted string values (such as auth tokens and active team IDs)
 * in localStorage. Ensures exact string matching for HTTP headers and multi-tab synchronization.
 */
export function createRawStringStorage(storageKey: string): SyncStorage<string | null> {
  return {
    getItem: (_key: string, initialValue: string | null): string | null => {
      if (typeof window === 'undefined') return initialValue;
      try {
        const stored = localStorage.getItem(storageKey);
        return stored !== null ? stored : initialValue;
      } catch {
        return initialValue;
      }
    },
    setItem: (_key: string, newValue: string | null): void => {
      if (typeof window === 'undefined') return;
      try {
        if (newValue === null || newValue === undefined) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(storageKey, newValue);
        }
      } catch (err) {
        console.error(`[Jotai Storage] Error setting raw string "${storageKey}":`, err);
      }
    },
    removeItem: (): void => {
      if (typeof window === 'undefined') return;
      try {
        localStorage.removeItem(storageKey);
      } catch {}
    },
    subscribe: (_key: string, callback: (value: string | null) => void) => {
      if (typeof window === 'undefined') return undefined;
      const handler = (e: StorageEvent) => {
        if (e.key === storageKey) {
          callback(e.newValue);
        }
      };
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
  };
}

/**
 * SSR-safe storage for JSON-serialized objects in localStorage.
 * Ensures compatibility with JSON-parsed user metadata and multi-tab synchronization.
 */
export function createJsonStorage<T>(storageKey: string): SyncStorage<T> {
  return {
    getItem: (_key: string, initialValue: T): T => {
      if (typeof window === 'undefined') return initialValue;
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return initialValue;
        return JSON.parse(raw) as T;
      } catch {
        return initialValue;
      }
    },
    setItem: (_key: string, newValue: T): void => {
      if (typeof window === 'undefined') return;
      try {
        if (newValue === null || newValue === undefined) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(storageKey, JSON.stringify(newValue));
        }
      } catch (err) {
        console.error(`[Jotai Storage] Error setting JSON item "${storageKey}":`, err);
      }
    },
    removeItem: (): void => {
      if (typeof window === 'undefined') return;
      try {
        localStorage.removeItem(storageKey);
      } catch {}
    },
    subscribe: (_key: string, callback: (value: T) => void, initialValue: T) => {
      if (typeof window === 'undefined') return undefined;
      const handler = (e: StorageEvent) => {
        if (e.key === storageKey) {
          try {
            callback(e.newValue ? JSON.parse(e.newValue) : initialValue);
          } catch {
            callback(initialValue);
          }
        }
      };
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
  };
}
