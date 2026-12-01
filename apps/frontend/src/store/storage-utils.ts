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
 * Reads a non-httpOnly browser cookie by name. Returns null on SSR or if missing.
 */
export function getBrowserCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const encodedName = `${encodeURIComponent(name)}=`;
    const parts = document.cookie ? document.cookie.split(';') : [];
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(encodedName)) {
        return decodeURIComponent(trimmed.slice(encodedName.length));
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Writes a SameSite=Lax browser cookie for non-sensitive client UI preferences.
 */
export function setBrowserCookie(
  name: string,
  value: string,
  maxAgeSeconds = 30 * 24 * 60 * 60
): void {
  if (typeof document === 'undefined') return;
  try {
    const secureFlag =
      typeof window !== 'undefined' && window.location.protocol === 'https:'
        ? '; Secure'
        : '';
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(
      value
    )}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
  } catch (err) {
    console.error(`[Cookie Storage] Error setting cookie "${name}":`, err);
  }
}

/**
 * Deletes a client-accessible browser cookie by setting Max-Age=0.
 */
export function removeBrowserCookie(name: string): void {
  if (typeof document === 'undefined') return;
  try {
    const secureFlag =
      typeof window !== 'undefined' && window.location.protocol === 'https:'
        ? '; Secure'
        : '';
    document.cookie = `${encodeURIComponent(
      name
    )}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore cookie cleanup errors
  }
}

/**
 * SSR-safe storage for string values stored in browser cookies instead of localStorage.
 */
export function createCookieStringStorage(
  cookieName: string,
  maxAgeSeconds = 30 * 24 * 60 * 60
): SyncStorage<string | null> {
  return {
    getItem: (_key: string, initialValue: string | null): string | null => {
      if (typeof window === 'undefined') return initialValue;
      const stored = getBrowserCookie(cookieName);
      return stored !== null ? stored : initialValue;
    },
    setItem: (_key: string, newValue: string | null): void => {
      if (typeof window === 'undefined') return;
      if (newValue === null || newValue === undefined) {
        removeBrowserCookie(cookieName);
      } else {
        setBrowserCookie(cookieName, newValue, maxAgeSeconds);
      }
    },
    removeItem: (): void => {
      if (typeof window === 'undefined') return;
      removeBrowserCookie(cookieName);
    },
  };
}

/**
 * SSR-safe storage for JSON-serialized values in localStorage (used for logged-in user details).
 */
export function createJsonStorage<T>(
  storageKey: string,
  validator?: (value: unknown) => value is T
): SyncStorage<T> {
  let lastRaw: string | null | undefined;
  let lastValue: T;

  const parseStored = (raw: string | null, initialValue: T): T => {
    if (!raw) {
      lastRaw = raw;
      lastValue = initialValue;
      return initialValue;
    }

    if (raw === lastRaw) {
      return lastValue;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (validator && !validator(parsed)) {
        lastRaw = null;
        lastValue = initialValue;
        return initialValue;
      }
      lastRaw = raw;
      lastValue = parsed as T;
      return lastValue;
    } catch {
      lastRaw = null;
      lastValue = initialValue;
      return initialValue;
    }
  };

  return {
    getItem: (_key: string, initialValue: T): T => {
      if (typeof window === 'undefined') return initialValue;
      try {
        const raw = localStorage.getItem(storageKey);
        return parseStored(raw, initialValue);
      } catch {
        return initialValue;
      }
    },
    setItem: (_key: string, newValue: T): void => {
      if (typeof window === 'undefined') return;
      try {
        if (newValue === null || newValue === undefined) {
          lastRaw = null;
          lastValue = newValue;
          localStorage.removeItem(storageKey);
        } else {
          const serialized = JSON.stringify(newValue);
          lastRaw = serialized;
          lastValue = newValue;
          localStorage.setItem(storageKey, serialized);
        }
      } catch (err) {
        console.error(`[Jotai Storage] Error setting JSON item "${storageKey}":`, err);
      }
    },
    removeItem: (): void => {
      if (typeof window === 'undefined') return;
      try {
        lastRaw = null;
        localStorage.removeItem(storageKey);
      } catch {
        // ignore storage error
      }
    },
    subscribe: (_key: string, callback: (value: T) => void, initialValue: T) => {
      if (typeof window === 'undefined') return undefined;
      const handler = (e: StorageEvent) => {
        if (e.storageArea === localStorage && e.key === storageKey) {
          callback(parseStored(e.newValue, initialValue));
        }
      };
      window.addEventListener('storage', handler);
      return () => window.removeEventListener('storage', handler);
    },
  };
}
