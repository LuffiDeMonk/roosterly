import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import { rosterKeys } from './query-factory';
import type {
  PublishRosterPayload,
  RosterMutationResponse,
  RosterWeekData,
  SetAssignmentPayload,
} from './types';

export const rosterQueries = {
  fetchRosterWeekQueryOptions: (teamId?: string, date?: string) => {
    return queryOptions({
      queryKey: rosterKeys.week({ teamId, date }),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<RosterWeekData> => {
        if (!teamId || !date) {
          throw new Error('teamId and date are required');
        }
        const response = await api.get<RosterWeekData>(
          `/api/rosters/week?teamId=${teamId}&date=${date}`,
          { signal }
        );
        return response.data;
      },
      enabled: !!teamId && !!date,
    });
  },

  publishRosterMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (payload: PublishRosterPayload) => {
        const rosterId = typeof payload === 'string' ? payload : payload.rosterId;
        const body =
          typeof payload === 'object' && payload.overrideConflicts
            ? { overrideConflicts: true }
            : {};
        const response = await api.post<RosterMutationResponse>(
          `/api/rosters/${rosterId}/publish`,
          body
        );
        return response.data;
      },
    });
  },

  setAssignmentMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (payload: SetAssignmentPayload) => {
        const response = await api.post<RosterMutationResponse>(
          '/api/rosters/assignments',
          payload
        );
        return response.data;
      },
    });
  },

  removeAssignmentMutationOptions: (teamId?: string) => {
    return mutationOptions({
      mutationFn: async (assignmentId: string) => {
        const response = await api.delete<RosterMutationResponse>(
          `/api/rosters/assignments/${assignmentId}${teamId ? `?teamId=${teamId}` : ''}`
        );
        return response.data;
      },
    });
  },
};
