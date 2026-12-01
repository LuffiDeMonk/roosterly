import { redirect } from '@tanstack/react-router';
import { getDefaultStore } from 'jotai';
import {
  userAtom,
  isPlatformAdminAtom,
  getInitialUser,
} from '@/store/auth-atoms';
import {
  currentTeamAtom,
  isSupervisorAtom,
} from '@/store/team-atoms';
import type { Team } from '@/types';

export interface ClientAuthState {
  isAuthenticated: boolean;
  isSupervisor: boolean;
  user: ReturnType<typeof getInitialUser>;
  currentTeam: Team | null;
}

/**
 * Returns the current client-side authentication state synchronously.
 * Reads logged-in user details from Jotai atoms / localStorage; session tokens remain in httpOnly cookies.
 */
export function getClientAuthState(): ClientAuthState {
  if (typeof window === 'undefined') {
    return {
      isAuthenticated: false,
      isSupervisor: false,
      user: null,
      currentTeam: null,
    };
  }

  try {
    const store = getDefaultStore();
    const user = store.get(userAtom) || getInitialUser();
    const isSupervisor = store.get(isSupervisorAtom) || store.get(isPlatformAdminAtom);
    const currentTeam = store.get(currentTeamAtom);

    return {
      isAuthenticated: Boolean(user),
      isSupervisor: Boolean(isSupervisor),
      user,
      currentTeam,
    };
  } catch {
    const user = getInitialUser();
    return {
      isAuthenticated: Boolean(user),
      isSupervisor: false,
      user,
      currentTeam: null,
    };
  }
}

/**
 * Route guard that requires the client to be authenticated before the route loads.
 * If unauthenticated, throws a router redirect to /login.
 */
export function requireAuth(locationHref?: string) {
  void locationHref;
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
export function requireSupervisor(locationHref?: string) {
  void locationHref;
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
