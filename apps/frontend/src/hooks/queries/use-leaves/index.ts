import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/shared';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { inChargeKeys } from '../use-incharge/query-factory';
import { rosterKeys } from '../use-roster/query-factory';
import { leaveKeys } from './query-factory';
import { leaveQueries } from './query-service';
import type { LeaveStatusFilter, LeaveViewMode } from './types';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useLeavesQuery(teamId?: string, status?: LeaveStatusFilter, view?: LeaveViewMode) {
  return useQuery(leaveQueries.fetchLeavesListQueryOptions({ teamId, status, view }));
}

export function useCreateLeaveMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...leaveQueries.createLeaveMutationOptions(teamId),
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Leave request submitted to unit supervisors for review.');
        queryClient.invalidateQueries({ queryKey: leaveKeys.all });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to submit leave request'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error submitting leave request'));
    },
  });
}

export function useReviewLeaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    ...leaveQueries.reviewLeaveMutationOptions(),
    onSuccess: (data, variables) => {
      if (data?.success) {
        toast.success(`Leave request ${variables.status.toLowerCase()} successfully.`);
        queryClient.invalidateQueries({ queryKey: leaveKeys.all });
        queryClient.invalidateQueries({ queryKey: rosterKeys.all });
        queryClient.invalidateQueries({ queryKey: inChargeKeys.all });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to review leave request'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error reviewing leave request'));
    },
  });
}

export function useCancelLeaveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    ...leaveQueries.cancelLeaveMutationOptions(),
    onSuccess: () => {
      toast.success('Leave request cancelled');
      queryClient.invalidateQueries({ queryKey: leaveKeys.all });
      queryClient.invalidateQueries({ queryKey: rosterKeys.all });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error cancelling leave request'));
    },
  });
}
