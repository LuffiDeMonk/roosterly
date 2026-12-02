import { atom } from 'jotai';
import { atomWithStorage, RESET } from 'jotai/utils';
import type { User, Membership, UserRole } from '@/types';
import { createJsonStorage, getBrowserCookie } from './storage-utils';

export const USER_STORAGE_KEY = 'roosterly_user';
export const MEMBERSHIPS_STORAGE_KEY = 'roosterly_memberships';
export const AUTH_HINT_COOKIE_KEY = 'roosterly_has_session';
export const AUTH_HINT_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/**
 * Extracts only non-sensitive logged-in user details for Jotai/localStorage caching.
 */
export const extractStoredUserDetails = (user: User): User => ({
  _id: user._id,
  email: user.email,
  name: user.name,
  firstName: user.firstName,
  lastName: user.lastName,
  roles: user.roles,
  status: user.status,
  phone: user.phone,
  avatar: user.avatar,
  avatarUrl: user.avatarUrl,
  department: user.department,
  jobTitle: user.jobTitle,
  isEmailVerified: user.isEmailVerified,
  preferences: user.preferences,
});

const isValidStoredUser = (value: unknown): value is User | null => {
  if (value === null) return true;
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<User>;
  return Boolean(candidate._id && candidate.email);
};

const isValidStoredMemberships = (value: unknown): value is Membership[] =>
  Array.isArray(value);

const userStorage = createJsonStorage<User | null>(USER_STORAGE_KEY, isValidStoredUser);
const membershipsStorage = createJsonStorage<Membership[]>(
  MEMBERSHIPS_STORAGE_KEY,
  isValidStoredMemberships
);

/**
 * Synchronous client-side user restoration from localStorage to eliminate SSR/hydration flicker.
 */
export const getInitialUser = (): User | null => {
  return userStorage.getItem(USER_STORAGE_KEY, null);
};

/**
 * Synchronous client-side team memberships restoration from localStorage.
 */
export const getInitialMemberships = (): Membership[] => {
  return membershipsStorage.getItem(MEMBERSHIPS_STORAGE_KEY, []);
};

/**
 * Returns true when cached user state or the non-httpOnly session hint cookie is present.
 */
export const hasClientSessionHint = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Boolean(
    getInitialUser() || getBrowserCookie(AUTH_HINT_COOKIE_KEY) === '1'
  );
};

// --- Core Client Authentication Atoms ---

/**
 * Stores the authenticated user profile details in Jotai state and localStorage ('roosterly_user').
 * Session JWT remains strictly in httpOnly cookies.
 */
export const userAtom = atomWithStorage<User | null>(
  USER_STORAGE_KEY,
  null,
  userStorage,
  { getOnInit: true }
);

/**
 * Stores the logged-in user's team memberships in Jotai state and localStorage ('roosterly_memberships').
 */
export const membershipsAtom = atomWithStorage<Membership[]>(
  MEMBERSHIPS_STORAGE_KEY,
  [],
  membershipsStorage,
  { getOnInit: true }
);

/**
 * Loading state during auth verification or profile refresh.
 * If user is already available in client state, does not block UI.
 */
export const authLoadingAtom = atom<boolean>(
  typeof window !== 'undefined'
    ? !getInitialUser() && getBrowserCookie(AUTH_HINT_COOKIE_KEY) === '1'
    : false
);

/**
 * Flag indicating whether the initial auth restoration cycle has completed.
 */
export const authInitializedAtom = atom<boolean>(false);

export const markAuthInitializedAtom = atom(null, (_get, set) => {
  set(authLoadingAtom, false);
  set(authInitializedAtom, true);
});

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
  memberships?: Membership[];
}

/**
 * Atom action to set user session details in client state (auth JWT lives strictly in httpOnly cookies).
 */
export const setAuthSessionAtom = atom(
  null,
  (_get, set, payload: SetAuthSessionPayload) => {
    set(userAtom, extractStoredUserDetails(payload.user));
    set(membershipsAtom, payload.memberships || []);
    set(authLoadingAtom, false);
    set(authInitializedAtom, true);
  }
);

/**
 * Atom action to clear all client authentication information on logout or session expiry.
 */
export const clearAuthSessionAtom = atom(null, (_get, set) => {
  set(userAtom, RESET);
  set(membershipsAtom, RESET);
  set(authLoadingAtom, false);
  set(authInitializedAtom, true);
});

/**
 * Atom action to partially update user fields without re-fetching full profile.
 */
export const updateUserAtom = atom(null, (get, set, updates: Partial<User>) => {
  const current = get(userAtom);
  if (current) {
    set(userAtom, extractStoredUserDetails({ ...current, ...updates }));
  }
});
