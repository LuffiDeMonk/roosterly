import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import type { User, Membership, UserRole } from '@/types';
import { createRawStringStorage, createJsonStorage } from './storage-utils';

export const TOKEN_STORAGE_KEY = 'roosterly_token';
export const USER_STORAGE_KEY = 'roosterly_user';

/**
 * Synchronous client-side token restoration from localStorage to eliminate SSR/hydration flicker.
 */
export const getInitialToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Synchronous client-side user restoration from localStorage to eliminate SSR/hydration flicker.
 */
export const getInitialUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
};

// --- Core Client Authentication Atoms ---

/**
 * Stores the active JWT authentication token.
 * Synchronized with localStorage ('roosterly_token').
 */
export const tokenAtom = atomWithStorage<string | null>(
  TOKEN_STORAGE_KEY,
  getInitialToken(),
  createRawStringStorage(TOKEN_STORAGE_KEY),
  { getOnInit: true }
);

/**
 * Stores the authenticated user profile information.
 * Synchronized with localStorage ('roosterly_user').
 */
export const userAtom = atomWithStorage<User | null>(
  USER_STORAGE_KEY,
  getInitialUser(),
  createJsonStorage<User | null>(USER_STORAGE_KEY),
  { getOnInit: true }
);

/**
 * Stores the list of team memberships associated with the logged-in client.
 */
export const membershipsAtom = atom<Membership[]>([]);

/**
 * Loading state during auth verification, token exchange, or profile refresh.
 * If user is already available in client state, does not block UI.
 */
export const authLoadingAtom = atom<boolean>(
  typeof window !== 'undefined' ? !getInitialUser() : true
);

/**
 * Flag indicating whether the initial auth restoration cycle has completed.
 */
export const authInitializedAtom = atom<boolean>(false);

// --- Derived Read-Only Atoms for Granular UI Reactivity ---

/**
 * Whether a user is currently authenticated.
 */
export const isAuthenticatedAtom = atom<boolean>((get) => !!get(userAtom));

/**
 * Full formatted display name of the current user.
 */
export const userFullNameAtom = atom<string>((get) => {
  const user = get(userAtom);
  if (!user) return '';
  if (user.name) return user.name;
  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return fullName || user.email || '';
});

/**
 * Two-letter initials for avatar display.
 */
export const userInitialsAtom = atom<string>((get) => {
  const user = get(userAtom);
  if (!user) return '??';
  const first = user.firstName?.[0] || '';
  const last = user.lastName?.[0] || '';
  if (first || last) return `${first}${last}`.toUpperCase();
  return (user.name || user.email || '??').slice(0, 2).toUpperCase();
});

/**
 * Email address of the current user.
 */
export const userEmailAtom = atom<string>((get) => get(userAtom)?.email || '');

/**
 * Array of roles assigned to the current user.
 */
export const userRolesAtom = atom<UserRole[]>((get) => get(userAtom)?.roles || []);

/**
 * Whether the user has global platform/org admin privileges.
 */
export const isPlatformAdminAtom = atom<boolean>((get) => {
  const roles = get(userRolesAtom);
  return roles.includes('PLATFORM_ADMIN') || roles.includes('ORG_ADMIN');
});

// --- Action Atoms for Atomic State Mutations ---

export interface SetAuthSessionPayload {
  user: User;
  token: string;
  memberships?: Membership[];
}

/**
 * Atom action to set full auth session (token, user profile, memberships).
 */
export const setAuthSessionAtom = atom(
  null,
  (_get, set, payload: SetAuthSessionPayload) => {
    set(tokenAtom, payload.token);
    set(userAtom, payload.user);
    set(membershipsAtom, payload.memberships || []);
    set(authLoadingAtom, false);
    set(authInitializedAtom, true);
  }
);

/**
 * Atom action to clear all client authentication information on logout or session expiry.
 */
export const clearAuthSessionAtom = atom(null, (_get, set) => {
  set(tokenAtom, null);
  set(userAtom, null);
  set(membershipsAtom, []);
  set(authLoadingAtom, false);
});

/**
 * Atom action to partially update user fields without re-fetching full profile.
 */
export const updateUserAtom = atom(null, (get, set, updates: Partial<User>) => {
  const current = get(userAtom);
  if (current) {
    set(userAtom, { ...current, ...updates });
  }
});
