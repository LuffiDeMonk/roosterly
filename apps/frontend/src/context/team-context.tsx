import React, { createContext, useContext, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import api from '@/api/axios';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { useAuth } from './auth-context';
import type { Team, MembershipRole } from '@/types';
import {
  teamsAtom,
  currentTeamAtom,
  activeTeamIdAtom,
  teamLoadingAtom,
  ACTIVE_TEAM_STORAGE_KEY,
} from '@/store/team-atoms';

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

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export const TeamProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, memberships, isAuthenticated } = useAuth();
  const [teams, setTeams] = useAtom(teamsAtom);
  const [currentTeam, setCurrentTeam] = useAtom(currentTeamAtom);
  const [isLoading, setIsLoading] = useAtom(teamLoadingAtom);
  const setActiveTeamId = useSetAtom(activeTeamIdAtom);

  const refreshTeams = useCallback(async () => {
    if (!isAuthenticated) {
      setTeams([]);
      setCurrentTeam(null);
      setActiveTeamId(null);
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.get('/api/teams');
      const fetchedTeams: Team[] =
        (Array.isArray(res.data?.teams) && res.data.teams) ||
        (Array.isArray(res.data?.memberships) &&
          res.data.memberships
            .map((m: any) => m.teamId)
            .filter((t: any) => t && typeof t === 'object' && t._id)) ||
        [];

      setTeams(fetchedTeams);

      if (fetchedTeams.length > 0) {
        const storedId = typeof window !== 'undefined' ? localStorage.getItem(ACTIVE_TEAM_STORAGE_KEY) : null;
        const match = fetchedTeams.find((t) => t._id === storedId) || fetchedTeams[0];
        setCurrentTeam(match);
        setActiveTeamId(match._id);
        if (typeof window !== 'undefined') {
          localStorage.setItem(ACTIVE_TEAM_STORAGE_KEY, match._id);
        }
      } else {
        setCurrentTeam(null);
        setActiveTeamId(null);
      }
    } catch (err) {
      console.error('Failed to load teams:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, setTeams, setCurrentTeam, setActiveTeamId, setIsLoading]);

  useEffect(() => {
    refreshTeams();
  }, [refreshTeams, memberships]);

  const selectTeamById = (teamId: string) => {
    const found = teams.find((t) => t._id === teamId);
    if (found) {
      setCurrentTeam(found);
      setActiveTeamId(found._id);
      if (typeof window !== 'undefined') {
        localStorage.setItem(ACTIVE_TEAM_STORAGE_KEY, found._id);
      }
    }
  };

  const handleSetCurrentTeam = (team: Team | null) => {
    setCurrentTeam(team);
    setActiveTeamId(team?._id || null);
    if (typeof window !== 'undefined') {
      if (team) {
        localStorage.setItem(ACTIVE_TEAM_STORAGE_KEY, team._id);
      } else {
        localStorage.removeItem(ACTIVE_TEAM_STORAGE_KEY);
      }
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
  const getMembershipTeamId = (m: any): string | undefined => {
    if (!m || !m.teamId) return undefined;
    if (typeof m.teamId === 'object' && m.teamId._id) {
      return m.teamId._id.toString();
    }
    return m.teamId.toString();
  };

  // Determine current role in active team
  const activeMembership = useMemo(() => {
    return memberships.find((m) => {
      const tId = getMembershipTeamId(m);
      return Boolean(tId && currentTeam?._id && tId === currentTeam._id.toString());
    });
  }, [memberships, currentTeam]);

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
