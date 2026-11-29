import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import type { Membership } from '@/types';
import { teamMemberKeys } from './query-factory';
import type {
  TeamMembersResponse,
  UpdateMemberStatusPayload,
  UpdateMemberStatusResponse,
  UpdateMemberStatusResult,
} from './types';

export const teamMemberQueries = {
  fetchTeamMembersListQueryOptions: (teamId?: string) => {
    return queryOptions({
      queryKey: teamMemberKeys.list({ teamId }),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<Membership[]> => {
        if (!teamId) return [];
        const response = await api.get<TeamMembersResponse>(`/api/teams/${teamId}/members`, {
          signal,
        });
        return response.data?.members || [];
      },
      enabled: !!teamId,
    });
  },

  updateMemberStatusMutationOptions: (teamId?: string) => {
    return mutationOptions({
      mutationFn: async ({
        memberId,
        status,
      }: UpdateMemberStatusPayload): Promise<UpdateMemberStatusResult> => {
        const response = await api.patch<UpdateMemberStatusResponse>(
          `/api/teams/${teamId}/members/${memberId}`,
          { status }
        );
        return { data: response.data, status };
      },
    });
  },
};
