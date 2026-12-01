import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/shared';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import { inChargeKeys } from '../use-incharge/query-factory';
import { rosterKeys } from '../use-roster/query-factory';
import { shiftTypeKeys } from './query-factory';
import { shiftTypeQueries } from './query-service';

export * from './query-factory';
export * from './query-service';
export type * from './types';

export function useShiftTypesQuery(teamId?: string) {
  return useQuery(shiftTypeQueries.fetchShiftTypesListQueryOptions(teamId));
}

export function useCreateShiftTypeMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...shiftTypeQueries.createShiftTypeMutationOptions(teamId),
    onSuccess: (data) => {
      if (data?.success || data?.shiftType) {
        toast.success(`Shift template "${data.shiftType?.name || 'New Shift'}" created!`);
        queryClient.invalidateQueries({ queryKey: shiftTypeKeys.list({ teamId }) });
        queryClient.invalidateQueries({
          queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
        });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to create shift template'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error creating shift template'));
    },
  });
}

export function useSeedDefaultShiftTypesMutation(teamId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    ...shiftTypeQueries.seedDefaultShiftTypesMutationOptions(teamId),
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('Standard clinical shifts (Morning, Evening, Night) loaded!');
        queryClient.invalidateQueries({ queryKey: shiftTypeKeys.list({ teamId }) });
        queryClient.invalidateQueries({
          queryKey: teamId ? rosterKeys.team(teamId) : rosterKeys.all,
        });
        queryClient.invalidateQueries({
          queryKey: teamId ? inChargeKeys.team(teamId) : inChargeKeys.all,
        });
      } else {
        toast.error(toSafeErrorMessage(data, 'Failed to load shift templates'));
      }
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Error loading default shifts'));
    },
  });
}
