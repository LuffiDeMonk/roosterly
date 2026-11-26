import { useAtomValue, useSetAtom } from 'jotai';
import {
  userAtom,
  tokenAtom,
  membershipsAtom,
  authLoadingAtom,
  isAuthenticatedAtom,
  userFullNameAtom,
  userInitialsAtom,
  userRolesAtom,
  isPlatformAdminAtom,
  setAuthSessionAtom,
  clearAuthSessionAtom,
  updateUserAtom,
} from './auth-atoms';
import {
  currentTeamAtom,
  activeTeamIdAtom,
  teamsAtom,
  currentRoleAtom,
  isSupervisorAtom,
  selectActiveTeamAtom,
} from './team-atoms';

/**
 * Convenient React hook to consume logged-in client information from Jotai atoms.
 */
export function useClientAuth() {
  const user = useAtomValue(userAtom);
  const token = useAtomValue(tokenAtom);
  const memberships = useAtomValue(membershipsAtom);
  const isAuthenticated = useAtomValue(isAuthenticatedAtom);
  const isLoading = useAtomValue(authLoadingAtom);
  const fullName = useAtomValue(userFullNameAtom);
  const initials = useAtomValue(userInitialsAtom);
  const roles = useAtomValue(userRolesAtom);
  const isPlatformAdmin = useAtomValue(isPlatformAdminAtom);

  const setAuthSession = useSetAtom(setAuthSessionAtom);
  const clearAuthSession = useSetAtom(clearAuthSessionAtom);
  const updateUser = useSetAtom(updateUserAtom);

  return {
    user,
    token,
    memberships,
    isAuthenticated,
    isLoading,
    fullName,
    initials,
    roles,
    isPlatformAdmin,
    setAuthSession,
    clearAuthSession,
    updateUser,
  };
}

/**
 * Convenient React hook to consume client team state from Jotai atoms.
 */
export function useClientTeam() {
  const currentTeam = useAtomValue(currentTeamAtom);
  const activeTeamId = useAtomValue(activeTeamIdAtom);
  const teams = useAtomValue(teamsAtom);
  const currentRole = useAtomValue(currentRoleAtom);
  const isSupervisor = useAtomValue(isSupervisorAtom);
  const selectTeam = useSetAtom(selectActiveTeamAtom);

  return {
    currentTeam,
    activeTeamId,
    teams,
    currentRole,
    isSupervisor,
    selectTeam,
  };
}
