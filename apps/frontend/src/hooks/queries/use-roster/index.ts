import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/shared';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { inChargeKeys } from '../use-incharge/query-factory';
import { rosterKeys } from './query-factory';
import { rosterQueries } from './query-service';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useRosterQuery(teamId?: string, date?: string) {
  return useQuery(rosterQueries.fetchRosterWeekQueryOptions(teamId, date));
}

export function usePublishRosterMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...rosterQueries.publishRosterMutationOptions(),
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Roster published! Shift notifications dispatched to ward staff.');
        queryClient.invalidateQueries({
          queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
        });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to publish roster'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error publishing roster'));
    },
  });
}

export function useSetAssignmentMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...rosterQueries.setAssignmentMutationOptions(),
    onSuccess: () => {
      toast.success('Shift assignment updated');
      queryClient.invalidateQueries({
        queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
      });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to update assignment'));
    },
  });
}

export function useRemoveAssignmentMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...rosterQueries.removeAssignmentMutationOptions(teamId),
    onSuccess: () => {
      toast.success('Shift assignment removed');
      queryClient.invalidateQueries({
        queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
      });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to remove assignment'));
    },
  });
}
