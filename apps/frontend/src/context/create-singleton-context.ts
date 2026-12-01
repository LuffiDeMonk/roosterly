import { createContext, type Context } from 'react';

/**
 * Creates or reuses a global singleton React Context keyed by `Symbol.for(key)` so
 * Vite HMR / Fast Refresh or split module evaluations never sever Provider/Consumer identity.
 */
export function createSingletonContext<T>(key: string): Context<T | undefined> {
  const symbolKey = Symbol.for(key);
  const store = globalThis as Record<symbol, Context<T | undefined> | undefined>;
  if (!store[symbolKey]) {
    store[symbolKey] = createContext<T | undefined>(undefined);
  }
  return store[symbolKey];
}
