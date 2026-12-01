import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/shared';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { inChargeKeys } from '../use-incharge/query-factory';
import { rosterKeys } from '../use-roster/query-factory';
import { swapKeys } from './query-factory';
import { swapQueries } from './query-service';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useSwapsQuery(teamId?: string) {
  return useQuery(swapQueries.fetchSwapsListQueryOptions(teamId));
}

export function useSwapDetailQuery(swapId?: string) {
  return useQuery(swapQueries.fetchSwapDetailQueryOptions(swapId));
}

export function useEligibleSwapShiftsQuery(teamId?: string) {
  return useQuery(swapQueries.fetchEligibleSwapShiftsQueryOptions(teamId));
}

export function useClaimSwapMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...swapQueries.claimSwapMutationOptions(),
    onSuccess: (data) => {
      if (data?.swap || data?.success) {
        toast.success('Shift swap accepted! Awaiting in-charge approval.');
        queryClient.invalidateQueries({ queryKey: swapKeys.all });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to claim shift'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error claiming shift'));
    },
  });
}

export function useDeclineSwapMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...swapQueries.declineSwapMutationOptions(),
    onSuccess: (data) => {
      if (data?.swap || data?.success) {
        toast.success('Shift swap offer declined.');
        queryClient.invalidateQueries({ queryKey: swapKeys.all });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to decline swap offer'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error declining swap offer'));
    },
  });
}

export function useReviewSwapMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...swapQueries.reviewSwapMutationOptions(),
    onSuccess: ({ data, action }) => {
      if (data?.swap || data?.success) {
        toast.success(
          action === 'APPROVE'
            ? 'Swap approved. Roster updated.'
            : 'Shift swap rejected.'
        );
        queryClient.invalidateQueries({ queryKey: swapKeys.all });
        queryClient.invalidateQueries({
          queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
        });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Review failed'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error reviewing swap'));
    },
  });
}

export function useCreateSwapMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...swapQueries.createSwapMutationOptions(),
    onSuccess: (data) => {
      if (data?.swap || data?.success) {
        toast.success('Swap request created! Team notifications dispatched.');
        queryClient.invalidateQueries({ queryKey: swapKeys.all });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to create swap request'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to create swap request'));
    },
  });
}

export function useCancelSwapMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...swapQueries.cancelSwapMutationOptions(),
    onSuccess: (data) => {
      if (data?.swap || data?.success) {
        toast.success('Shift swap request withdrawn');
        queryClient.invalidateQueries({ queryKey: swapKeys.all });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to withdraw swap request'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Failed to withdraw swap request'));
    },
  });
}
