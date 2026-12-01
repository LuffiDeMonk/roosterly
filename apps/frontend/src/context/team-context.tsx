import React, {
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { createSingletonContext } from './create-singleton-context';
import { useAtom, useAtomValue, useSetAtom, getDefaultStore } from 'jotai';
import api from '@/api/axios';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { useAuth } from './auth-context';
import type { Team, Membership, MembershipRole } from '@/types';
import { isAuthenticatedAtom, membershipsAtom } from '@/store/auth-atoms';
import {
  teamsAtom,
  currentTeamAtom,
  activeTeamIdAtom,
  teamLoadingAtom,
  teamInitializedAtom,
  ACTIVE_TEAM_COOKIE_KEY,
} from '@/store/team-atoms';
import {
  getBrowserCookie,
  setBrowserCookie,
  removeBrowserCookie,
} from '@/store/storage-utils';

interface TeamContextType {
  teams: Team[];
  currentTeam: Team | null;
  currentRole: MembershipRole | null;
  isSupervisor: boolean;
  isLoading: boolean;
  setCurrentTeam: (team: Team | null) => void;
  selectTeamById: (teamId: string) => void;
  joinTeamByCode: (code: string) => Promise<{ success: boolean; message?: string }>;
  createTeam: (name: string, department?: string) => Promise<{ success: boolean; team?: Team; message?: string }>;
  refreshTeams: () => Promise<void>;
}

const TeamContext = createSingletonContext<TeamContextType>('roosterly.TeamContext');

export const TeamProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, memberships, isAuthenticated } = useAuth();
  const [teams, setTeams] = useAtom(teamsAtom);
  const [currentTeam, setCurrentTeam] = useAtom(currentTeamAtom);
  const activeTeamId = useAtomValue(activeTeamIdAtom);
  const [isLoading, setIsLoading] = useAtom(teamLoadingAtom);
  const setActiveTeamId = useSetAtom(activeTeamIdAtom);
  const setTeamInitialized = useSetAtom(teamInitializedAtom);
  const setMemberships = useSetAtom(membershipsAtom);
  const fetchSeqRef = useRef(0);

  const refreshTeams = useCallback(async () => {
    const fetchSeq = ++fetchSeqRef.current;

    if (!isAuthenticated) {
      setTeams([]);
      setCurrentTeam(null);
      setActiveTeamId(null);
      setTeamInitialized(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.get('/api/teams');
      const store = getDefaultStore();
      if (fetchSeqRef.current !== fetchSeq || !store.get(isAuthenticatedAtom)) {
        return;
      }

      const fetchedTeams: Team[] =
        (Array.isArray(res.data?.teams) && res.data.teams) ||
        (Array.isArray(res.data?.memberships) &&
          (res.data.memberships as Membership[])
            .map((m) => (typeof m.teamId === 'object' ? (m.teamId as unknown as Team) : null))
            .filter((t): t is Team => Boolean(t && t._id))) ||
        [];

      if (Array.isArray(res.data?.memberships)) {
        const nextMemberships = res.data.memberships as Membership[];
        setMemberships((prev) =>
          JSON.stringify(prev) === JSON.stringify(nextMemberships) ? prev : nextMemberships
        );
      }

      setTeams(fetchedTeams);

      if (fetchedTeams.length > 0) {
        const storedId = getBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
        const match = fetchedTeams.find((t) => t._id === storedId) || fetchedTeams[0];
        setCurrentTeam(match);
        setActiveTeamId(match._id);
        setBrowserCookie(ACTIVE_TEAM_COOKIE_KEY, match._id);
      } else {
        setCurrentTeam(null);
        setActiveTeamId(null);
      }
    } catch (err) {
      console.error('Failed to load teams:', err);
    } finally {
      if (fetchSeqRef.current === fetchSeq) {
        setIsLoading(false);
        if (getDefaultStore().get(isAuthenticatedAtom)) {
          setTeamInitialized(true);
        }
      }
    }
  }, [
    isAuthenticated,
    setTeams,
    setCurrentTeam,
    setActiveTeamId,
    setIsLoading,
    setTeamInitialized,
    setMemberships,
  ]);

  useEffect(() => {
    refreshTeams();
  }, [refreshTeams, memberships]);

  const selectTeamById = (teamId: string) => {
    const found = teams.find((t) => t._id === teamId);
    if (found) {
      setCurrentTeam(found);
      setActiveTeamId(found._id);
      setBrowserCookie(ACTIVE_TEAM_COOKIE_KEY, found._id);
    }
  };

  const handleSetCurrentTeam = (team: Team | null) => {
    setCurrentTeam(team);
    setActiveTeamId(team?._id || null);
    if (team) {
      setBrowserCookie(ACTIVE_TEAM_COOKIE_KEY, team._id);
    } else {
      removeBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
    }
  };

  const joinTeamByCode = async (code: string): Promise<{ success: boolean; message?: string }> => {
    try {
      const res = await api.post('/api/teams/join', { code: code.trim().toUpperCase() });
      if (res.data?.team || res.data?.membership || res.data?.success) {
        await refreshTeams();
        return { success: true, message: toSafeErrorMessage(res.data, 'Joined ward team successfully') };
      }
      return { success: false, message: toSafeErrorMessage(res.data, 'Failed to join ward team') };
    } catch (err: unknown) {
      return { success: false, message: getApiErrorMessage(err, 'Error joining ward team') };
    }
  };

  const createTeam = async (
    name: string,
    department?: string
  ): Promise<{ success: boolean; team?: Team; message?: string }> => {
    try {
      const res = await api.post('/api/teams', { name, department });
      const newTeam = res.data?.team;
      if (newTeam) {
        await refreshTeams();
        handleSetCurrentTeam(newTeam);
        return { success: true, team: newTeam, message: toSafeErrorMessage(res.data, 'Ward team created successfully') };
      }
      return { success: false, message: toSafeErrorMessage(res.data, 'Failed to create ward team') };
    } catch (err: unknown) {
      return { success: false, message: getApiErrorMessage(err, 'Error creating ward team') };
    }
  };

  // Helper to extract team ID whether populated object or string ID
  const getMembershipTeamId = (m: Membership): string | undefined => {
    if (!m || !m.teamId) return undefined;
    if (typeof m.teamId === 'object' && m.teamId._id) {
      return m.teamId._id.toString();
    }
    return m.teamId.toString();
  };

  // Determine current role immediately from active team, persisted cookie team ID, or first membership
  const activeMembership = useMemo(() => {
    if (!memberships.length) return undefined;
    const targetTeamId = currentTeam?._id?.toString() || activeTeamId;
    if (targetTeamId) {
      const matched = memberships.find((m) => getMembershipTeamId(m) === targetTeamId);
      if (matched) return matched;
    }
    return memberships[0];
  }, [memberships, currentTeam, activeTeamId]);

  const currentRole: MembershipRole | null = activeMembership?.role || null;

  // Check supervisor status from team membership or global user roles
  const isSupervisor = useMemo(() => {
    return (
      currentRole === 'SUPERVISOR' ||
      currentRole === 'ADMIN' ||
      Boolean(
        activeMembership?.roles?.some((r: string) =>
          ['SUPERVISOR', 'TEAM_ADMIN', 'ORG_ADMIN', 'FACILITY_ADMIN'].includes(r)
        )
      ) ||
      Boolean(
        user?.roles?.some((r: string) =>
          ['SUPERVISOR', 'ORG_ADMIN', 'PLATFORM_ADMIN'].includes(r)
        )
      )
    );
  }, [currentRole, activeMembership, user]);

  return (
    <TeamContext.Provider
      value={{
        teams,
        currentTeam,
        currentRole,
        isSupervisor,
        isLoading,
        setCurrentTeam: handleSetCurrentTeam,
        selectTeamById,
        joinTeamByCode,
        createTeam,
        refreshTeams,
      }}
    >
      {children}
    </TeamContext.Provider>
  );
};

export const useTeam = (): TeamContextType => {
  const context = useContext(TeamContext);
  if (!context) {
    throw new Error('useTeam must be used within a TeamProvider');
  }
  return context;
};
