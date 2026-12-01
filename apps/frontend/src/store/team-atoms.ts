import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import type { Team, Membership, MembershipRole } from '@/types';
import { createCookieStringStorage, getBrowserCookie } from './storage-utils';
import {
  membershipsAtom,
  isPlatformAdminAtom,
  clearAuthSessionAtom,
} from './auth-atoms';

export const ACTIVE_TEAM_COOKIE_KEY = 'roosterly_active_team_id';

/**
 * Synchronous client-side active team ID restoration from browser cookie.
 */
export const getInitialActiveTeamId = (): string | null => {
  if (typeof window === 'undefined') return null;
  return getBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
};

/**
 * Stores the ID of the currently selected team.
 * Synchronized with a browser cookie ('roosterly_active_team_id').
 */
export const activeTeamIdAtom = atomWithStorage<string | null>(
  ACTIVE_TEAM_COOKIE_KEY,
  getInitialActiveTeamId(),
  createCookieStringStorage(ACTIVE_TEAM_COOKIE_KEY),
  { getOnInit: true }
);

/**
 * Stores the list of teams the logged-in client has access to in memory.
 */
export const teamsAtom = atom<Team[]>([]);

/**
 * Stores the full Team entity currently selected in memory.
 */
export const currentTeamAtom = atom<Team | null>(null);

/**
 * Loading state for team queries and mutations.
 */
export const teamLoadingAtom = atom<boolean>(false);

/**
 * Flag indicating whether the team list has finished loading for the current authenticated session.
 */
export const teamInitializedAtom = atom<boolean>(false);

// --- Derived Team & Membership Atoms ---

/**
 * The Membership entity corresponding to the active team.
 */
export const currentMembershipAtom = atom<Membership | null>((get) => {
  const activeTeamId = get(activeTeamIdAtom);
  const memberships = get(membershipsAtom);
  if (!activeTeamId || !memberships.length) return null;

  return (
    memberships.find((m) => {
      const tId = typeof m.teamId === 'string' ? m.teamId : m.teamId?._id;
      return tId === activeTeamId;
    }) || null
  );
});

/**
 * The user's role in the currently selected team ('ADMIN' | 'SUPERVISOR' | 'MEMBER' | null).
 */
export const currentRoleAtom = atom<MembershipRole | null>(
  (get) => get(currentMembershipAtom)?.role || null
);

/**
 * Whether the logged in user has supervisor privileges for the active team.
 */
export const isSupervisorAtom = atom<boolean>((get) => {
  const isPlatformAdmin = get(isPlatformAdminAtom);
  if (isPlatformAdmin) return true;

  const membership = get(currentMembershipAtom);
  return membership?.role === 'SUPERVISOR' || membership?.role === 'ADMIN';
});

/**
 * Action atom to select an active team by ID and synchronize cookie & in-memory state.
 */
export const selectActiveTeamAtom = atom(
  null,
  (get, set, teamId: string) => {
    const teams = get(teamsAtom);
    const found = teams.find((t) => t._id === teamId) || null;
    set(activeTeamIdAtom, teamId);
    set(currentTeamAtom, found);
  }
);

/**
 * Action atom to clear all team state and active team cookie on logout or session expiry.
 */
export const clearTeamSessionAtom = atom(null, (_get, set) => {
  set(teamsAtom, []);
  set(currentTeamAtom, null);
  set(activeTeamIdAtom, null);
  set(teamLoadingAtom, false);
  set(teamInitializedAtom, false);
});

/**
 * Action atom to atomically clear both authentication and team session state.
 */
export const clearFullSessionAtom = atom(null, (_get, set) => {
  set(clearAuthSessionAtom);
  set(clearTeamSessionAtom);
});
