import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/shared';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { inChargeKeys } from '../use-incharge/query-factory';
import { rosterKeys } from '../use-roster/query-factory';
import { teamMemberKeys } from './query-factory';
import { teamMemberQueries } from './query-service';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useTeamMembersQuery(teamId?: string) {
  return useQuery(teamMemberQueries.fetchTeamMembersListQueryOptions(teamId));
}

export function useUpdateMemberStatusMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...teamMemberQueries.updateMemberStatusMutationOptions(teamId),
    onSuccess: ({ data, status }) => {
      if (data?.success || data?.membership) {
        toast.success(
          status === 'ACTIVE'
            ? 'Member approved into ward team!'
            : 'Join request rejected.'
        );
        queryClient.invalidateQueries({ queryKey: teamMemberKeys.list({ teamId }) });
        queryClient.invalidateQueries({
          queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
        });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to update member status'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error updating member'));
    },
  });
}
