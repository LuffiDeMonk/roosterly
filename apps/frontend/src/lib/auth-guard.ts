import { redirect } from '@tanstack/react-router';
import { getDefaultStore } from 'jotai';
import {
  userAtom,
  tokenAtom,
  isPlatformAdminAtom,
  getInitialUser,
  getInitialToken,
} from '@/store/auth-atoms';
import {
  currentTeamAtom,
  isSupervisorAtom,
  getInitialCurrentTeam,
} from '@/store/team-atoms';

export interface ClientAuthState {
  isAuthenticated: boolean;
  isSupervisor: boolean;
  user: ReturnType<typeof getInitialUser>;
  token: string | null;
  currentTeam: ReturnType<typeof getInitialCurrentTeam>;
}

/**
 * Returns the current client-side authentication state synchronously.
 * Reads directly from Jotai atoms and localStorage fallback.
 */
export function getClientAuthState(): ClientAuthState {
  if (typeof window === 'undefined') {
    return {
      isAuthenticated: false,
      isSupervisor: false,
      user: null,
      token: null,
      currentTeam: null,
    };
  }

  try {
    const store = getDefaultStore();
    const user = store.get(userAtom) || getInitialUser();
    const token = store.get(tokenAtom) || getInitialToken();
    const isSupervisor = store.get(isSupervisorAtom) || store.get(isPlatformAdminAtom);
    const currentTeam = store.get(currentTeamAtom) || getInitialCurrentTeam();

    return {
      isAuthenticated: Boolean(user && token),
      isSupervisor: Boolean(isSupervisor),
      user,
      token,
      currentTeam,
    };
  } catch {
    const user = getInitialUser();
    const token = getInitialToken();
    return {
      isAuthenticated: Boolean(user && token),
      isSupervisor: false,
      user,
      token,
      currentTeam: null,
    };
  }
}

/**
 * Route guard that requires the client to be authenticated before the route loads.
 * If unauthenticated, throws a router redirect to /login.
 */
export function requireAuth(_locationHref?: string) {
  if (typeof window === 'undefined') return;

  const { isAuthenticated } = getClientAuthState();
  if (!isAuthenticated) {
    throw redirect({
      to: '/login',
    });
  }
}

/**
 * Route guard requiring supervisor / charge nurse privileges.
 * If unauthenticated, redirects to /login.
 * If authenticated but lacking supervisor role, redirects to /roster.
 */
export function requireSupervisor(_locationHref?: string) {
  if (typeof window === 'undefined') return;

  const { isAuthenticated, isSupervisor } = getClientAuthState();
  if (!isAuthenticated) {
    throw redirect({
      to: '/login',
    });
  }
  if (!isSupervisor) {
    throw redirect({
      to: '/roster',
    });
  }
}

/**
 * Route guard for guest-only pages (e.g. /login, /register).
 * If already authenticated, throws a router redirect directly to /roster.
 */
export function requireGuest() {
  if (typeof window === 'undefined') return;

  const { isAuthenticated } = getClientAuthState();
  if (isAuthenticated) {
    throw redirect({
      to: '/roster',
    });
  }
}
