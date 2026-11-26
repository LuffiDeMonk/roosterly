import { atom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import type { Team, Membership, MembershipRole } from '@/types';
import { createRawStringStorage, createJsonStorage } from './storage-utils';
import { membershipsAtom, isPlatformAdminAtom } from './auth-atoms';

export const ACTIVE_TEAM_STORAGE_KEY = 'roosterly_active_team_id';
export const CURRENT_TEAM_STORAGE_KEY = 'roosterly_current_team';
export const TEAMS_STORAGE_KEY = 'roosterly_teams';

/**
 * Synchronous client-side active team ID restoration.
 */
export const getInitialActiveTeamId = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(ACTIVE_TEAM_STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Synchronous client-side teams restoration.
 */
export const getInitialTeams = (): Team[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TEAMS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Team[]) : [];
  } catch {
    return [];
  }
};

/**
 * Synchronous client-side current team restoration.
 */
export const getInitialCurrentTeam = (): Team | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CURRENT_TEAM_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Team) : null;
  } catch {
    return null;
  }
};

/**
 * Stores the ID of the currently selected team.
 * Synchronized with localStorage ('roosterly_active_team_id').
 */
export const activeTeamIdAtom = atomWithStorage<string | null>(
  ACTIVE_TEAM_STORAGE_KEY,
  getInitialActiveTeamId(),
  createRawStringStorage(ACTIVE_TEAM_STORAGE_KEY),
  { getOnInit: true }
);

/**
 * Stores the list of teams the logged-in client has access to.
 * Synchronized with localStorage ('roosterly_teams') for instant client hydration on page reload.
 */
export const teamsAtom = atomWithStorage<Team[]>(
  TEAMS_STORAGE_KEY,
  getInitialTeams(),
  createJsonStorage<Team[]>(TEAMS_STORAGE_KEY),
  { getOnInit: true }
);

/**
 * Stores the full Team entity currently selected.
 * Synchronized with localStorage ('roosterly_current_team') to prevent "No ward selected" flickering on reload.
 */
export const currentTeamAtom = atomWithStorage<Team | null>(
  CURRENT_TEAM_STORAGE_KEY,
  getInitialCurrentTeam(),
  createJsonStorage<Team | null>(CURRENT_TEAM_STORAGE_KEY),
  { getOnInit: true }
);

/**
 * Loading state for team queries and mutations.
 */
export const teamLoadingAtom = atom<boolean>(false);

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
 * Action atom to select an active team by ID and synchronize state.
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
